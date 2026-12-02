// Servidor local de testes (só no `npm run dev` e sem Supabase): contas, e-mails, compras e produtos.
// As rotas do painel e da conta do cliente ficam em rotas-painel.js.
// Os e-mails ficam na caixa http://localhost:5173/emails/. Com EMAIL_REAL=1 no .env.local, também saem pelo Gmail,
// mas só para os endereços de EMAIL_PERMITIDOS (docs/SETUP.md, 3.2).
// Os dados ficam em .local-teste/dados.json (fora do git). Apague a pasta para recomeçar.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadEnv } from 'vite'
import { CONTAS_TESTE } from '../src/lib/contas-teste.js'
import { SITE_PUBLICO, compraVinculada, comprovante, etapaPedido, pedidoRecebido, promocoes, redefinirSenha, verificarEmail } from '../src/emails/modelos.js'
import { criarEnvio, explicarErro } from '../src/emails/envio.js'
import { cuponsIniciais, filtrosPadrao, rotasDoPainel } from './rotas-painel.js'

const HOUR = 3_600_000
const SO_LEITURA = new Set(['emails', 'painel', 'produtos-listar', 'promocoes-inscritos', 'conferir-senha', 'meus-pedidos', 'meus-cupons', 'meus-chamados', 'meus-enderecos'])
const novoToken = () => randomBytes(24).toString('hex')
const digits = (v) => String(v ?? '').replace(/\D/g, '')
const emailDe = (v) => String(v ?? '').trim().toLowerCase()
const emailOk = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)
const erro = (mensagem, status = 400) => Object.assign(new Error(mensagem), { status })

function hashSenha(senha) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(String(senha), salt, 32).toString('hex')}`
}
function senhaConfere(senha, guardada) {
  const [salt, hash] = guardada.split(':')
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(String(senha), salt, 32))
}
const senhaForte = (s) => typeof s === 'string' && s.length >= 8 && s.length <= 72 && /[a-zA-Z]/.test(s) && /\d/.test(s)

export function servidorLocal() {
  let root, pasta, arquivo, dados, ligado = false
  let gmail = null, permitidos = new Set(), parado = '', filaReal = Promise.resolve()

  const padrao = () => ({
    contas: CONTAS_TESTE.map((c) => ({ ...c.profile, login: c.login, senha: hashSenha(c.password), confirmado: true, sair: novoToken() })),
    sessoes: {}, tokens: {}, emails: [], promos: { mapa: {}, itens: [] },
  })
  function abrir() {
    try { dados = JSON.parse(readFileSync(arquivo, 'utf8')) } catch { dados = padrao() }
    dados = { pedidos: [], cupons: cuponsIniciais(), chamados: [], orcamentos: [], enderecos: {}, importadas: [], atividade: [], config: null, filtros: filtrosPadrao(), ...dados }
  }
  function salvar() {
    mkdirSync(pasta, { recursive: true })
    writeFileSync(`${arquivo}.tmp`, JSON.stringify(dados, null, 1))
    renameSync(`${arquivo}.tmp`, arquivo)
  }

  // ---------- produtos do painel ----------
  const FOTO = /^\/fotos-produtos\/(\d+-[a-f0-9]{16}\.(png|jpg|webp|gif))$/
  const texto = (v, max) => String(v ?? '').trim().slice(0, max)
  function limparProduto(p) {
    const id = Number(p.id), price = Number(p.price)
    if (!Number.isInteger(id) || id < 1 || !texto(p.name, 100) || !(price >= 0 && price <= 999999)) throw erro('Confira o nome e o preço dos produtos.')
    return {
      id, name: texto(p.name, 100), category: texto(p.category, 60), description: texto(p.description, 1500), price, sku: texto(p.sku, 30),
      status: ['active', 'draft', 'archived'].includes(p.status) ? p.status : 'draft', availability: p.availability === 'ready' ? 'ready' : 'made_to_order',
      stock: Number(p.stock) || 0, img: /^\w{0,30}$/.test(p.img || '') ? p.img || '' : '', image: FOTO.test(p.image || '') ? p.image : '',
      colors: (Array.isArray(p.colors) ? p.colors : []).filter((c) => /^#[a-f0-9]{6}$/i.test(c)).slice(0, 12), tag: texto(p.tag, 40),
      featured: Boolean(p.featured), customizable: Boolean(p.customizable), leadDays: Number(p.leadDays) || 0, createdAt: texto(p.createdAt, 40),
    }
  }
  // Só o que a loja mostra (publicados, destaques primeiro).
  const paraLoja = () => dados.produtos && dados.produtos.filter((p) => p.status === 'active').sort((a, b) => b.featured - a.featured).map((p) => ({
    id: p.id, name: p.name, cat: p.category, desc: p.description, price: p.price, tag: p.tag, colors: p.colors, img: p.img, image: p.image,
    stock: p.availability === 'ready' ? 'Pronta entrega' : 'Sob encomenda', customizable: p.customizable,
  }))

  // ---------- contas ----------
  const publico = ({ senha, login, confirmado, sair, ...perfil }) => perfil
  const porEmail = (email) => dados.contas.find((c) => c.email === emailDe(email))
  function iniciarSessao(conta) {
    conta.last_login = new Date().toISOString()
    const sessao = novoToken()
    dados.sessoes[sessao] = conta.id
    return { ...publico(conta), sessao }
  }
  function contaDaSessao(sessao) {
    const conta = dados.contas.find((c) => c.id === dados.sessoes[sessao])
    if (!conta) throw erro('Sua sessão de teste expirou. Saia e entre de novo.', 401)
    if (conta.status !== 'active') throw erro('Esta conta está bloqueada. Fale com a Quartzo.', 403)
    return conta
  }
  function soEquipe(sessao) {
    if (!['admin', 'atendimento', 'producao'].includes(contaDaSessao(sessao).role)) throw erro('Só a equipe da Quartzo pode fazer isso.', 403)
  }
  function criarToken(tipo, conta, horas) {
    // Um link novo cancela o anterior do mesmo tipo.
    for (const [t, v] of Object.entries(dados.tokens)) if (v.tipo === tipo && v.conta === conta.id) delete dados.tokens[t]
    const token = novoToken()
    dados.tokens[token] = { tipo, conta: conta.id, ate: Date.now() + horas * HOUR }
    return token
  }
  function lerToken(tipo, token) {
    const t = Object.hasOwn(dados.tokens, String(token)) ? dados.tokens[token] : null
    if (!t || t.tipo !== tipo || t.ate < Date.now()) throw erro('Este link é inválido ou já foi usado. Peça um novo.')
    return dados.contas.find((c) => c.id === t.conta)
  }

  // ---------- e-mails ----------
  function enviar(tipo, para, { assunto, html, texto, descadastrar }) {
    const email = { id: novoToken().slice(0, 12), tipo, para, assunto, html, texto, em: new Date().toISOString(), envio: { estado: 'teste' } }
    dados.emails.unshift(email)
    dados.emails = dados.emails.slice(0, 200)
    if (!gmail) return
    if (!permitidos.has(emailDe(para))) { email.envio = { estado: 'teste', mensagem: 'O endereço não está em EMAIL_PERMITIDOS.' }; return }
    email.envio = { estado: 'enviando' }
    filaReal = filaReal.then(() => enviarReal(email, descadastrar))
  }
  // Um por vez e com pausa. Senha recusada ou limite do Gmail param o envio até o .env.local mudar ou o servidor reiniciar.
  async function enviarReal(email, descadastrar) {
    const publico = (t = '') => t.replace(/https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/g, SITE_PUBLICO)
    try {
      if (parado) throw Object.assign(new Error(`Envio parado: ${parado}`), { parado: true })
      await gmail.enviar({ para: email.para, assunto: email.assunto, html: publico(email.html), texto: publico(email.texto), descadastrar: descadastrar && publico(descadastrar) })
      email.envio = { estado: 'enviado', em: new Date().toISOString() }
    } catch (e) {
      const r = e.parado ? { mensagem: e.message } : explicarErro(e)
      if (r.pausar) parado = r.mensagem
      email.envio = { estado: 'erro', mensagem: r.mensagem }
    }
    salvar()
    await new Promise((ok) => setTimeout(ok, email.tipo === 'promocoes' ? 2000 : 300))
  }
  function enviarVerificacao(conta, site, voltar) {
    const link = `${site}/entrar/?confirmar=${criarToken('confirmar', conta, 24)}${voltar ? `&voltar=${encodeURIComponent(voltar)}` : ''}`
    enviar('verificar', conta.email, verificarEmail({ site, nome: conta.name.split(' ')[0], link }))
  }
  function enviarPromocoes(conta, site) {
    const { itens } = dados.promos
    if (!itens.length || conta.role !== 'cliente' || !conta.marketing_opt_in || !conta.confirmado || conta.status !== 'active') return false
    enviar('promocoes', conta.email, promocoes({
      site,
      nome: conta.name,
      itens: itens.map((i) => ({ ...i, link: `${site}/#/produto/${i.id}` })),
      lojaLink: `${site}/#catalogo`,
      descadastrarLink: `${site}/entrar/?descadastrar=${conta.sair}`,
    }))
    return true
  }

  // ---------- pedidos do site (compra simulada) ----------
  const totalPedido = (p) => Math.max(0, p.items.reduce((s, i) => s + i.qty * i.unit_price_cents, 0) + p.shipping_cents - p.discount_cents)
  function enviarPedido(p, site, modelo = '') {
    if (!emailOk(p.customer.email || '')) return false
    const tipo = modelo === 'vinculada' ? modelo : p.payment === 'paid' ? 'comprovante' : 'recebido'
    const montar = { vinculada: compraVinculada, comprovante, recebido: pedidoRecebido }[tipo]
    enviar(tipo, p.customer.email, montar({ site, nome: p.customer.name, pedido: {
      codigo: p.code, data: p.created_at, pago: p.payment === 'paid', simulado: Boolean(p.simulado), metodo: { pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto' }[p.method],
      frete: p.shipping_cents / 100, desconto: p.discount_cents / 100, cupom: p.coupon_code,
      itens: p.items.map((i) => ({ nome: i.product_name, qtd: i.qty, preco: i.unit_price_cents / 100, detalhe: i.custom_text })),
    } }))
    return true
  }
  function enviarEtapa(p, site) {
    if (!emailOk(p.customer.email || '')) return
    enviar('etapa', p.customer.email, etapaPedido({ site, nome: p.customer.name, pedido: {
      codigo: p.code, etapa: p.status, rastreio: p.tracking_code, entrega: p.delivery_type, simulado: Boolean(p.simulado), itens: p.items.map((i) => ({ nome: i.product_name, qtd: i.qty })),
    } }))
  }

  function salvarFoto(id, imagem) {
    const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(imagem || '')
    if (!m || !Number.isInteger(id)) throw erro('Imagem inválida.')
    const bytes = Buffer.from(m[2], 'base64')
    const nome = `${id}-${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`
    mkdirSync(resolve(pasta, 'fotos'), { recursive: true })
    writeFileSync(resolve(pasta, 'fotos', nome), bytes)
    return `/fotos-produtos/${nome}`
  }
  const painel = rotasDoPainel({
    dados: () => dados, erro, texto, digits, emailDe, emailOk, porEmail, contaDaSessao, soEquipe, novoToken, hashSenha, criarToken, enviar, enviarVerificacao, enviarPedido, enviarEtapa, totalPedido, redefinirSenha, salvarFoto,
  })
  const { registrar, exige } = painel

  // ---------- rotas: POST /__local/<rota> ----------
  const rotas = {
    ...painel.rotas,
    cadastro({ name, email, password, phone, cpf, marketingOptIn, voltar }, site) {
      email = emailDe(email)
      cpf = digits(cpf)
      if (!emailOk(email) || !String(name || '').trim()) throw erro('Confira o nome e o e-mail.')
      if (!senhaForte(password)) throw erro('Senha fraca: use pelo menos 8 caracteres, com letras e números.')
      if (porEmail(email)) throw erro('Já existe uma conta com este e-mail. Tente entrar.')
      if (dados.contas.some((c) => c.cpf === cpf)) throw erro('Este CPF já tem conta. Use "Entrar" ou "Esqueci minha senha".')
      const conta = {
        id: `local-${novoToken().slice(0, 10)}`, email, name: String(name).trim(), avatar_url: '', phone: digits(phone), cpf,
        role: 'cliente', status: 'active', terms_accepted_at: new Date().toISOString(), created_at: new Date().toISOString(), marketing_opt_in: Boolean(marketingOptIn),
        login: [email, cpf], senha: hashSenha(password), confirmado: false, sair: novoToken(),
      }
      dados.contas.push(conta)
      enviarVerificacao(conta, site, voltar)
      registrar(`Nova conta de cliente: ${conta.name}.`, 'user')
      return { needsConfirmation: true }
    },
    reenviar({ email, voltar }, site) {
      const conta = porEmail(email)
      if (conta && !conta.confirmado) enviarVerificacao(conta, site, voltar)
      return {}
    },
    confirmar({ token }, site) {
      const conta = lerToken('confirmar', token)
      delete dados.tokens[token]
      conta.confirmado = true
      const promocao = enviarPromocoes(conta, site)
      return { perfil: iniciarSessao(conta), promocao }
    },
    entrar({ login, password }) {
      const raw = emailDe(login)
      const key = /^[\d.\-\s]+$/.test(raw) ? digits(raw) : raw
      const conta = dados.contas.find((c) => c.login.includes(key))
      if (!conta || !senhaConfere(password, conta.senha)) throw erro('Usuário, e-mail/CPF ou senha incorretos.')
      if (conta.status !== 'active') throw erro('Esta conta está bloqueada. Fale com a Quartzo.', 403)
      if (!conta.confirmado) throw erro('Confirme seu e-mail antes de entrar (veja a caixa de entrada).')
      return { perfil: iniciarSessao(conta) }
    },
    esqueci({ email, voltar }, site) {
      const conta = porEmail(email)
      if (conta) {
        const link = `${site}/entrar/?nova-senha=${criarToken('senha', conta, 1)}${voltar ? `&voltar=${encodeURIComponent(voltar)}` : ''}`
        enviar('senha', conta.email, redefinirSenha({ site, nome: conta.name.split(' ')[0], link }))
      }
      return {} // mesma resposta com ou sem conta
    },
    'conferir-senha': ({ token }) => { lerToken('senha', token); return {} },
    'nova-senha'({ token, password }) {
      const conta = lerToken('senha', token)
      if (!senhaForte(password)) throw erro('Use pelo menos 8 caracteres, com letras e números.')
      delete dados.tokens[token]
      conta.senha = hashSenha(password)
      conta.confirmado = true // recebeu o link no e-mail, então o e-mail é dela
      for (const [s, id] of Object.entries(dados.sessoes)) if (id === conta.id) delete dados.sessoes[s]
      return { perfil: iniciarSessao(conta) }
    },
    'trocar-senha'({ sessao, password }) {
      const conta = contaDaSessao(sessao)
      if (!senhaForte(password)) throw erro('Use pelo menos 8 caracteres, com letras e números.')
      conta.senha = hashSenha(password)
      return {}
    },
    perfil({ sessao, fields = {} }) {
      const conta = contaDaSessao(sessao)
      for (const k of ['name', 'phone', 'marketing_opt_in']) if (k in fields) conta[k] = fields[k]
      return { perfil: { ...publico(conta), sessao } }
    },
    descadastrar({ token }) {
      const conta = dados.contas.find((c) => token && c.sair === token)
      if (!conta) throw erro('Este link é inválido.')
      conta.marketing_opt_in = false
      return { email: conta.email }
    },
    // Compra simulada: pedidos feitos pelo site. Nenhum dado de pagamento passa por aqui.
    comprar({ sessao, metodo, parcelas, entrega, endereco, envio, frete, cupom, itens }, site) {
      const conta = contaDaSessao(sessao)
      if (conta.role !== 'cliente') throw erro('Entre com uma conta de cliente.', 403)
      if (dados.config?.allowPurchases === false) throw erro('As compras pelo site estão desligadas. Fale com a equipe pelo WhatsApp.')
      if (entrega === 'delivery' && !(endereco?.street && endereco?.zip)) throw erro('Escolha o endereço de entrega.')
      if (!['pix', 'cartao', 'boleto'].includes(metodo) || !Array.isArray(itens) || !itens.length || itens.length > 100) throw erro('Confira o pedido.')
      const centavos = (v) => Math.max(0, Math.round((Number(v) || 0) * 100))
      const items = itens.map((i) => ({
        product_id: Number(i.id), product_name: texto(i.nome, 100), qty: Math.min(99, Math.max(1, Math.round(Number(i.qtd) || 1))), unit_price_cents: centavos(i.preco),
        color: texto(i.cor, 9), custom_text: texto(i.texto, 45), font: texto(i.fonte, 30), notes: texto(i.obs, 1000), image: /^\/(img|fotos-produtos)\/[\w/.-]+$/.test(i.imagem || '') ? i.imagem : '',
      }))
      const subtotal = items.reduce((s, i) => s + i.qty * i.unit_price_cents, 0)
      const agora = new Date().toISOString()
      const pago = metodo === 'cartao'
      const e = entrega === 'delivery' && endereco ? Object.fromEntries(['recipient', 'street', 'number', 'complement', 'district', 'city', 'state', 'zip'].map((k) => [k, texto(endereco[k], 120)])) : null
      const c = cupom ? painel.aplicarCupom(conta, texto(cupom, 30), subtotal) : { desconto: 0, freteGratis: false }
      const pedido = painel.novoPedido(conta, {
        payment: pago ? 'paid' : 'pending',
        delivery_type: e ? 'delivery' : 'pickup', delivery_address: e, shipping_method: e ? texto(envio, 60) : '', shipping_cents: e && !c.freteGratis ? Math.min(100000, centavos(frete)) : 0, discount_cents: c.desconto,
        coupon_code: texto(cupom, 30), method: metodo, installments: Math.min(3, Math.max(1, Number(parcelas) || 1)), items, simulado: true,
        events: [{ at: agora, text: 'Pedido feito pelo site (compra simulada).' }, ...(pago ? [{ at: agora, text: 'Pagamento aprovado (simulado).' }] : [])],
      })
      pedido.paid_cents = pago ? totalPedido(pedido) : 0
      registrar(`Compra ${pedido.code} feita no site por ${conta.name}.`, 'order')
      enviarPedido(pedido, site)
      return { pedido: painel.paraCliente(pedido) }
    },
    'pagar-simulado'({ sessao, code }, site) {
      const conta = contaDaSessao(sessao)
      const pedido = dados.pedidos.find((p) => p.code === code && p.conta === conta.id)
      if (!pedido || pedido.payment !== 'pending' || pedido.status === 'cancelled') throw erro('Este pedido não está aguardando pagamento.')
      Object.assign(pedido, { payment: 'paid', paid_cents: totalPedido(pedido) })
      pedido.events.push({ at: new Date().toISOString(), text: 'Pagamento aprovado (simulado).' })
      registrar(`Pagamento da compra ${code} aprovado (simulado).`, 'order')
      enviarPedido(pedido, site)
      return { pedido: painel.paraCliente(pedido) }
    },
    'meus-pedidos'({ sessao }) {
      const conta = contaDaSessao(sessao)
      return { pedidos: dados.pedidos.filter((p) => p.conta === conta.id).reverse().map(painel.paraCliente) }
    },
    // Pedido da loja: vai para o e-mail da própria conta e nunca como "pago".
    pedido({ sessao, pedido }, site) {
      const conta = contaDaSessao(sessao)
      if (conta.role !== 'cliente') throw erro('Entre com uma conta de cliente.', 403)
      enviar('recebido', conta.email, pedidoRecebido({ site, nome: conta.name, pedido }))
      return { email: conta.email }
    },
    // Painel: comprovante de um pedido pago.
    comprovante({ sessao, code }, site) {
      exige(sessao, 'vendas')
      const pedido = dados.pedidos.find((p) => p.code === code)
      if (pedido?.payment !== 'paid') throw erro('O comprovante é só de pedidos pagos.')
      if (!enviarPedido(pedido, site)) throw erro('Este cliente não tem um e-mail válido.')
      return { email: pedido.customer.email }
    },
    'produtos-listar': ({ sessao }) => { soEquipe(sessao); return { produtos: dados.produtos || null } },
    'produtos-salvar'({ sessao, produtos }) {
      exige(sessao, 'produtos')
      if (!Array.isArray(produtos) || produtos.length > 2000) throw erro('Lista de produtos inválida.')
      const lista = produtos.map(limparProduto)
      if (new Set(lista.map((p) => p.id)).size !== lista.length) throw erro('Há produtos com o mesmo número.')
      dados.produtos = lista
      return { total: lista.length }
    },
    'produto-foto'({ sessao, id, imagem }) {
      exige(sessao, 'produtos')
      return { url: salvarFoto(id, imagem) }
    },
    'promocoes-salvar'({ sessao, mapa = {}, itens = [] }) {
      exige(sessao, 'configuracoes', 'produtos')
      const limpo = {}
      for (const [id, pct] of Object.entries(mapa)) {
        if (!/^\d+$/.test(id) || !Number.isInteger(pct) || pct < 1 || pct > 90) throw erro('Use de 1% a 90% de desconto, sem casas decimais.')
        limpo[id] = pct
      }
      dados.promos = { mapa: limpo, itens: itens.filter((i) => limpo[i.id]) }
      return { total: dados.promos.itens.length }
    },
    'promocoes-enviar'({ sessao }, site) {
      exige(sessao, 'configuracoes')
      if (!dados.promos.itens.length) throw erro('Nenhum item em promoção. Defina os descontos e salve.')
      return { enviados: dados.contas.filter((c) => enviarPromocoes(c, site)).length }
    },
    'promocoes-inscritos': ({ sessao }) => {
      soEquipe(sessao)
      return { total: dados.contas.filter((c) => c.role === 'cliente' && c.marketing_opt_in && c.confirmado && c.status === 'active').length }
    },
    emails: () => ({ emails: dados.emails, real: Boolean(gmail) }),
    'emails-limpar': () => { dados.emails = []; return {} },
  }

  const semCache = (res, tipo) => { res.setHeader('Content-Type', tipo); res.setHeader('Cache-Control', 'no-store') }
  async function corpo(req) {
    let texto = ''
    for await (const parte of req) { texto += parte; if (texto.length > 4e6) throw erro('Pedido grande demais.', 413) }
    return JSON.parse(texto || '{}')
  }

  return {
    name: 'quartzo-servidor-local',
    apply: 'serve',
    configResolved(config) {
      root = config.root
      pasta = resolve(root, '.local-teste')
      arquivo = resolve(pasta, 'dados.json')
      const url = config.env.VITE_SUPABASE_URL
      const env = loadEnv(config.mode, config.envDir || root, '')
      gmail = null
      if (config.command === 'serve' && env.EMAIL_REAL === '1') {
        permitidos = new Set(String(env.EMAIL_PERMITIDOS || '').split(',').map(emailDe).filter(emailOk))
        try { gmail = criarEnvio({ usuario: env.GMAIL_USUARIO, senha: env.GMAIL_SENHA_APP }) } catch (e) { console.error('  E-mail real desligado:', e.message) }
      }
      ligado = config.command === 'serve' && !(url && config.env.VITE_SUPABASE_ANON_KEY && !url.includes('SEU-PROJETO'))
    },
    configureServer(server) {
      if (!ligado) return
      abrir()
      for (const e of dados.emails) if (e.envio?.estado === 'enviando') e.envio = { estado: 'erro', mensagem: 'O servidor reiniciou antes do envio.' }
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0]
        if (path === '/emails') { res.writeHead(302, { Location: '/emails/' }); return res.end() }
        if (path === '/emails/') {
          semCache(res, 'text/html; charset=utf-8')
          return res.end(readFileSync(resolve(root, 'dev/caixa.html')))
        }
        if (path === '/js/promocoes.js') {
          semCache(res, 'text/javascript; charset=utf-8')
          const js = readFileSync(resolve(root, 'public/js/promocoes.js'), 'utf8')
          return res.end(js.replace('window.PROMOCOES = {}', () => `window.PROMOCOES = ${JSON.stringify(dados.promos.mapa)}`)
            .replace('window.PRODUTOS_PAINEL = null', () => `window.PRODUTOS_PAINEL = ${JSON.stringify(paraLoja() || null)}`)
            .replace('window.LOJA_PAINEL = null', () => `window.LOJA_PAINEL = ${JSON.stringify({ ...dados.config, filtros: dados.filtros })}`))
        }
        const foto = FOTO.exec(path)
        if (foto) {
          try {
            const bytes = readFileSync(resolve(pasta, 'fotos', foto[1]))
            res.setHeader('Content-Type', `image/${foto[2] === 'jpg' ? 'jpeg' : foto[2]}`)
            return res.end(bytes)
          } catch { res.statusCode = 404; return res.end() }
        }
        if (!path.startsWith('/__local/')) return next()

        semCache(res, 'application/json; charset=utf-8')
        try {
          const rota = path.slice('/__local/'.length)
          const origem = req.headers.origin
          // Só páginas deste mesmo endereço podem chamar (outros sites não).
          if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json')
            || !origem || new URL(origem).host !== req.headers.host) throw erro('Pedido recusado.', 403)
          if (!Object.hasOwn(rotas, rota)) throw erro('Rota não encontrada.', 404)
          const resposta = rotas[rota](await corpo(req), origem)
          if (!SO_LEITURA.has(rota)) salvar()
          res.end(JSON.stringify(resposta))
        } catch (e) {
          if (!e.status) console.error('[servidor local]', e)
          res.statusCode = e.status || 500
          res.end(JSON.stringify({ erro: e.status ? e.message : 'Erro no servidor local de testes.' }))
        }
      })
      server.httpServer?.once('listening', () => console.log('  Caixa de e-mails de teste: /emails/' + (gmail ? ` (envio real ligado para ${permitidos.size} endereço(s))` : '')))
    },
  }
}
