// Rotas do servidor local para o painel da equipe e a conta do cliente:
// usuários, compras, cupons, orçamentos, suporte, endereços, filtros, configurações e atividade.
// Usado por dev/servidor-local.js (só no `npm run dev` sem Supabase).
import { convite, orcamento as emailOrcamento, respostaSuporte } from '../src/emails/modelos.js'

/** Áreas do painel que um administrador pode liberar para cada funcionário. */
const AREAS = ['compras', 'vendas', 'orcamentos', 'suporte', 'clientes', 'produtos', 'filtros', 'cupons', 'configuracoes']
const PADRAO = { admin: AREAS, atendimento: ['compras', 'vendas', 'orcamentos', 'suporte', 'clientes'], producao: ['compras'] }
const CARGOS = { admin: 'Administrador', atendimento: 'Atendimento', producao: 'Produção' }
/** O que a conta pode fazer: administrador tudo; os outros, o padrão do cargo ou o que foi marcado para a pessoa. */
export const permissoesDe = (c) => (c.role === 'admin' ? AREAS : (c.permissoes || PADRAO[c.role] || []).filter((a) => AREAS.includes(a)))
const PRIORIDADES = ['urgent', 'high', 'normal', 'low']
const PAGAMENTOS = ['paid', 'partial', 'pending', 'refunded']
const NOMES_ETAPA = { new: 'Pedido recebido.', waiting_art: 'Aguardando aprovação da arte.', approved: 'Pedido aprovado.', production: 'Peças em produção.', ready: 'Pedido pronto.', delivered: 'Entregue.', cancelled: 'Pedido cancelado.' }
const FILTROS_PADRAO = [['categorias', 'Categorias'], ['kit', 'O que vem no kit'], ['disponibilidade', 'Disponibilidade'], ['preco', 'Preço máximo'], ['cores', 'Cor do produto']]
/** De onde veio uma compra cadastrada pela equipe (os mesmos nomes de order_source no banco). */
const ORIGENS = { whatsapp: 'pelo WhatsApp', instagram: 'pelo Instagram', manual: 'na loja' }
const DATA = /^\d{4}-\d{2}-\d{2}$/
export const filtrosPadrao = () => FILTROS_PADRAO.map(([id, name]) => ({ id, name, active: true }))

const dias = (n) => new Date(Date.now() + n * 86_400_000).toISOString()
const cupom = (code, description, kind, value, min, expires_at, extra) => ({ code, description, kind, value, min_order_cents: min, expires_at, max_uses: 0, publico: false, conta: null, adicionado: [], active: true, created_at: new Date().toISOString(), ...extra })
/** Os cupons que já existiam na loja de teste; agora são editados no painel. */
export const cuponsIniciais = () => [
  cupom('BEMVINDO10', '10% de desconto na primeira compra do mês', 'percent', 10, 3000, dias(60), { publico: true }),
  cupom('NATAL15', 'R$ 15 de desconto em pedidos de Natal', 'fixed', 1500, 8000, '2026-12-24T23:59:59-03:00', { publico: true }),
  cupom('MARIA20', 'Presente para você: 20% em qualquer pedido', 'percent', 20, 0, dias(30), { conta: 'teste-cliente' }),
  cupom('QUARTZO5', 'R$ 5 de desconto em qualquer pedido', 'fixed', 500, 2000, dias(15)),
]

export function rotasDoPainel(ctx) {
  const { dados, erro, texto, digits, emailDe, emailOk, porEmail, contaDaSessao, soEquipe, novoToken, hashSenha, criarToken, enviar, enviarVerificacao, enviarPedido, enviarEtapa, totalPedido, redefinirSenha, salvarFoto } = ctx
  const agora = () => new Date().toISOString()
  const centavos = (v) => Math.max(0, Math.round((Number(v) || 0) * 100))
  const inteiro = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)))
  const proximo = (lista, base = 0) => Math.max(base, ...lista.map((i) => i.id)) + 1

  /** Deixa passar quem tem pelo menos uma das áreas ('admin' = só administrador). */
  function exige(sessao, ...areas) {
    soEquipe(sessao)
    const conta = contaDaSessao(sessao)
    if (!areas.some((a) => (a === 'admin' ? conta.role === 'admin' : permissoesDe(conta).includes(a)))) throw erro('Você não tem permissão para isso. Fale com um administrador.', 403)
    return conta
  }
  function cliente(sessao) {
    const conta = contaDaSessao(sessao)
    if (conta.role !== 'cliente') throw erro('Entre com uma conta de cliente.', 403)
    return conta
  }
  function achar(lista, campo, valor, nome) {
    const x = lista.find((i) => i[campo] === valor)
    if (!x) throw erro(`${nome} não encontrado.`, 404)
    return x
  }
  /** Linha da "Atividade recente". `quem` = nome de quem fez (vazio = sistema). */
  function registrar(descricao, kind = 'system', quem = '') {
    dados().atividade.unshift({ id: novoToken().slice(0, 10), at: agora(), text: texto(descricao, 200), kind, quem })
    dados().atividade = dados().atividade.slice(0, 200)
  }

  // ---------- cupons ----------
  const usosDe = (code) => dados().pedidos.filter((p) => p.coupon_code === code && p.status !== 'cancelled')
  const daConta = (c, conta) => (c.conta ? c.conta === conta.id : c.publico || c.adicionado.includes(conta.id))
  const vencido = (c) => Boolean(c.expires_at) && Date.parse(c.expires_at) < Date.now()
  const esgotado = (c) => c.max_uses > 0 && usosDe(c.code).length >= c.max_uses
  function cuponsDoCliente(conta) {
    return dados().cupons.flatMap((c) => {
      const uso = usosDe(c.code).find((p) => p.conta === conta.id)
      if (!uso && (!daConta(c, conta) || !c.active || esgotado(c))) return []
      return [{ code: c.code, description: c.description, kind: c.kind, value: c.value, min_order_cents: c.min_order_cents, expires_at: c.expires_at, created_at: c.created_at, exclusive: Boolean(c.conta), used_at: uso?.created_at, used_order: uso?.code }]
    })
  }
  /** Confere o cupom na hora da compra e devolve o desconto em centavos. */
  function aplicarCupom(conta, code, subtotal) {
    const c = cuponsDoCliente(conta).find((x) => x.code === code)
    if (!c || c.used_at || vencido(c)) throw erro('Este cupom não vale mais para a sua conta. Tire o cupom e tente de novo.')
    if (subtotal < c.min_order_cents) throw erro('O pedido não atinge o valor mínimo do cupom.')
    const desconto = c.kind === 'percent' ? Math.round((subtotal * c.value) / 100) : c.kind === 'fixed' ? Math.min(subtotal, c.value) : 0
    return { desconto, freteGratis: c.kind === 'free_shipping' }
  }

  // ---------- compras ----------
  /** O que é só da equipe não vai para o cliente. */
  const paraCliente = ({ priority, assignee, notes, log, contato, endereco_da_conta, ...p }) => p
  /** `conta` pode ser null: compra de quem ainda não tem perfil no site (campos.customer traz o contato). */
  function novoPedido(conta, campos, prefixo = 'SITE') {
    const code = `${prefixo}-${Math.max(1000, ...dados().pedidos.map((p) => Number(p.code.split('-')[1]) || 0)) + 1}`
    const pedido = {
      id: code, code, conta: conta?.id || null, customer: conta && contatoDe(conta), source: 'site', created_at: agora(), status: 'new', payment: 'pending',
      delivery_type: 'pickup', delivery_address: null, shipping_method: '', shipping_cents: 0, discount_cents: 0, wallet_cents: 0, coupon_code: '', method: '', installments: 1,
      due_date: null, tracking_code: '', items: [], events: [], paid_cents: 0, priority: 'normal', assignee: '', notes: '', log: [], ...campos,
    }
    dados().pedidos.push(pedido)
    return pedido
  }
  const contatoDe = (c) => ({ name: c.name, email: c.email, phone: c.phone || '' })
  const enderecoPadrao = (id) => { const l = dados().enderecos[id] || []; return l.find((a) => a.is_default) || l[0] || null }
  const itemPedido = (i) => ({
    product_id: Number(i.product_id) || 0, product_name: texto(i.product_name, 100), qty: inteiro(i.qty, 1, 10000), unit_price_cents: inteiro(i.unit_price_cents, 0, 99999999),
    color: texto(i.color, 9), custom_text: texto(i.custom_text, 45), font: texto(i.font, 30), notes: texto(i.notes, 1000), image: /^\/(img|fotos-produtos)\/[\w/.-]+$/.test(i.image || '') ? i.image : '',
  })

  // ---------- usuários ----------
  const cpfOculto = (cpf) => (cpf ? `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**` : '')
  const paraEquipe = (c) => ({
    id: c.id, name: c.name, email: c.email, phone: c.phone || '', cpf: cpfOculto(c.cpf), role: c.role, status: c.status, confirmado: Boolean(c.confirmado), marketing: Boolean(c.marketing_opt_in),
    createdAt: c.created_at || c.terms_accepted_at || null, lastLogin: c.last_login || null, enderecos: dados().enderecos[c.id] || [],
    ...(c.role === 'cliente' ? {} : { permissoes: permissoesDe(c), personalizada: c.role !== 'admin' && Boolean(c.permissoes) }),
  })
  const sairDeTudo = (id) => { for (const [s, conta] of Object.entries(dados().sessoes)) if (conta === id) delete dados().sessoes[s] }
  const outroAdmin = (id) => dados().contas.some((c) => c.id !== id && c.role === 'admin' && c.status === 'active')
  const enviarSenha = (conta, site, horas = 1) => enviar('senha', conta.email, redefinirSenha({ site, nome: conta.name.split(' ')[0], link: `${site}/entrar/?nova-senha=${criarToken('senha', conta, horas)}` }))
  function nomeFone(name, phone) {
    name = texto(name, 80)
    phone = digits(phone).slice(0, 13)
    if (name.length < 2) throw erro('Informe o nome.')
    if (phone && phone.length < 10) throw erro('Informe o telefone com DDD.')
    return { name, phone }
  }
  const enviarConvite = (conta, site) => enviar('convite', conta.email, convite({ site, nome: conta.name, cargo: CARGOS[conta.role], link: `${site}/entrar/?nova-senha=${criarToken('senha', conta, 72)}` }))
  /** Conta criada pela equipe: a pessoa define a própria senha pelo link do convite (que também confirma o e-mail). */
  function novaConta({ name, email, phone, role, permissoes = null }, site) {
    email = emailDe(email)
    if (!emailOk(email)) throw erro('Informe um e-mail válido.')
    if (porEmail(email)) throw erro('Já existe uma conta com este e-mail.')
    const conta = { id: `local-${novoToken().slice(0, 10)}`, email, name, avatar_url: '', phone, cpf: null, role, permissoes, status: 'active', terms_accepted_at: null, created_at: agora(), marketing_opt_in: false, login: [email], senha: hashSenha(novoToken()), confirmado: false, sair: novoToken() }
    dados().contas.push(conta)
    enviarConvite(conta, site)
    return conta
  }
  const enderecosDe = (id) => (dados().enderecos[id] ??= [])
  const limparEndereco = (a) => ({ ...Object.fromEntries(['label', 'recipient', 'zip', 'street', 'number', 'complement', 'district', 'city', 'state'].map((k) => [k, texto(a[k], 120)])), is_default: Boolean(a.is_default) })

  const rotas = {
    // ===================== Painel =====================
    painel({ sessao }) {
      soEquipe(sessao)
      const d = dados(), eu = contaDaSessao(sessao), pode = (...a) => a.some((x) => permissoesDe(eu).includes(x))
      const pedidos = pode('compras', 'vendas') ? d.pedidos : []
      const chamados = pode('suporte') ? d.chamados : [], orcamentos = pode('orcamentos') ? d.orcamentos : []
      // Sem a área de clientes, só vê as pessoas que aparecem no que pode abrir.
      const citados = new Set([...pedidos, ...chamados, ...orcamentos].map((x) => x.conta))
      return {
        eu: paraEquipe(eu),
        usuarios: d.contas.filter((c) => c.role !== 'cliente' || pode('clientes', 'vendas', 'cupons') || citados.has(c.id)).map(paraEquipe),
        pedidos, chamados, orcamentos,
        cupons: pode('cupons') ? d.cupons.map((c) => ({ ...c, adicionado: c.adicionado.length, usos: usosDe(c.code).map((p) => ({ code: p.code, conta: p.conta, at: p.created_at, discount_cents: p.discount_cents })) })) : [],
        atividade: d.atividade.slice(0, 60),
        config: d.config, filtros: d.filtros,
      }
    },
    atividade({ sessao, text, kind }) {
      soEquipe(sessao)
      registrar(text, texto(kind, 20), contaDaSessao(sessao).name)
      return {}
    },

    // ----- usuários -----
    'usuario-salvar'({ sessao, id, name, email, phone, status, marketing }, site) {
      const eu = exige(sessao, 'clientes')
      ;({ name, phone } = nomeFone(name, phone))
      if (!['active', 'blocked'].includes(status)) throw erro('Confira a situação.')
      if (id) {
        const conta = achar(dados().contas, 'id', id, 'Usuário')
        if (conta.role !== 'cliente') throw erro('Funcionários são editados na aba Equipe.')
        if (status !== conta.status && eu.role !== 'admin') throw erro('Só um administrador bloqueia contas.', 403)
        if (status !== conta.status) sairDeTudo(id)
        const mudou = status === conta.status ? 'Cadastro atualizado' : status === 'blocked' ? 'Conta bloqueada' : 'Conta reativada'
        Object.assign(conta, { name, phone, status, marketing_opt_in: Boolean(marketing) })
        registrar(`${mudou}: ${name}.`, 'user', eu.name)
        return { id }
      }
      const conta = novaConta({ name, email, phone, role: 'cliente' }, site)
      registrar(`Cliente cadastrado: ${name}.`, 'user', eu.name)
      return { id: conta.id }
    },
    /** Equipe: cadastro, cargo e permissões. Só administrador. permissoes = null usa o padrão do cargo. */
    'funcionario-salvar'({ sessao, id, name, email, phone, role, status, permissoes }, site) {
      const eu = exige(sessao, 'admin')
      ;({ name, phone } = nomeFone(name, phone))
      if (!CARGOS[role] || !['active', 'blocked'].includes(status)) throw erro('Confira o cargo e a situação.')
      const areas = role === 'admin' || !Array.isArray(permissoes) ? null : AREAS.filter((a) => permissoes.includes(a))
      if (areas && !areas.length) throw erro('Marque pelo menos uma permissão.')
      if (id) {
        const conta = achar(dados().contas, 'id', id, 'Funcionário')
        if (conta.role === 'cliente') throw erro('Esta é uma conta de cliente.')
        if (conta.id === eu.id && (role !== 'admin' || status !== 'active')) throw erro('Mantenha sua própria conta como administrador ativo.')
        if (conta.role === 'admin' && (role !== 'admin' || status !== 'active') && !outroAdmin(id)) throw erro('Mantenha pelo menos um administrador ativo.')
        if (status !== conta.status) sairDeTudo(id)
        Object.assign(conta, { name, phone, role, status, permissoes: areas })
        registrar(`Funcionário atualizado: ${name} (${CARGOS[role]}).`, 'user', eu.name)
        return { id }
      }
      const conta = novaConta({ name, email, phone, role, permissoes: areas }, site)
      registrar(`Funcionário adicionado: ${name} (${CARGOS[role]}).`, 'user', eu.name)
      return { id: conta.id }
    },
    'usuario-email'({ sessao, id, tipo }, site) {
      const eu = exige(sessao, 'clientes')
      const conta = achar(dados().contas, 'id', id, 'Usuário')
      if (eu.role !== 'admin' && conta.role !== 'cliente') throw erro('Só um administrador faz isso com a equipe.', 403)
      if (tipo === 'confirmar') {
        if (conta.confirmado) throw erro('Este e-mail já está confirmado.')
        if (conta.terms_accepted_at) enviarVerificacao(conta, site)
        else enviarConvite(conta, site)
      } else enviarSenha(conta, site)
      registrar(`${tipo === 'confirmar' ? 'Link de confirmação' : 'Link de senha nova'} enviado para ${conta.name}.`, 'user', eu.name)
      return { email: conta.email }
    },
    'usuario-excluir'({ sessao, id }) {
      const eu = exige(sessao, 'admin')
      const conta = achar(dados().contas, 'id', id, 'Usuário')
      if (conta.id === eu.id) throw erro('Você não pode excluir a própria conta.')
      if (conta.role === 'admin' && !outroAdmin(id)) throw erro('Mantenha pelo menos um administrador ativo.')
      if (dados().pedidos.some((p) => p.conta === id)) throw erro('Esta conta tem compras no histórico. Bloqueie em vez de excluir.')
      sairDeTudo(id)
      dados().contas = dados().contas.filter((c) => c.id !== id)
      dados().chamados = dados().chamados.filter((t) => t.conta !== id)
      dados().cupons = dados().cupons.filter((c) => c.conta !== id)
      delete dados().enderecos[id]
      dados().pedidos.forEach((p) => { if (p.assignee === id) p.assignee = '' })
      dados().chamados.forEach((t) => { if (t.assignee === id) t.assignee = '' })
      registrar(`Conta excluída: ${conta.name}.`, 'user', eu.name)
      return {}
    },

    // ----- compras -----
    'pedido-criar'({ sessao, conta: id, cliente: pessoa = {}, origem, items = [], payment, due_date, delivery_type, shipping_cents, discount_cents, priority, assignee, notes, avisar }, site) {
      const eu = exige(sessao, 'vendas')
      const conta = id ? achar(dados().contas, 'id', id, 'Cliente') : null
      const contato = conta ? contatoDe(conta) : { name: texto(pessoa.name, 80), email: emailDe(pessoa.email), phone: digits(pessoa.phone).slice(0, 13) }
      if (contato.name.length < 2) throw erro('Informe o nome do cliente.')
      if (contato.email && !emailOk(contato.email)) throw erro('Informe um e-mail válido ou deixe vazio.')
      if ((conta && conta.role !== 'cliente') || !items.length || items.length > 100 || !PAGAMENTOS.includes(payment) || !ORIGENS[origem]) throw erro('Confira o pedido.')
      const itens = items.map(itemPedido)
      if (itens.some((i) => !i.product_name)) throw erro('Dê um nome a cada item.')
      const subtotal = itens.reduce((s, i) => s + i.qty * i.unit_price_cents, 0), frete = inteiro(shipping_cents, 0, 9999999)
      if (inteiro(discount_cents, 0, 99999999) > subtotal + frete) throw erro('O desconto não pode superar o total.')
      const entrega = delivery_type === 'delivery'
      const pedido = novoPedido(conta, {
        customer: contato, source: origem, items: itens, delivery_type: entrega ? 'delivery' : 'pickup', delivery_address: entrega && conta ? enderecoPadrao(conta.id) : null, endereco_da_conta: Boolean(entrega && conta), contato: conta ? null : contato, shipping_cents: frete, discount_cents: inteiro(discount_cents, 0, 99999999), payment,
        due_date: DATA.test(due_date || '') ? due_date : null, priority: PRIORIDADES.includes(priority) ? priority : 'normal', assignee: texto(assignee, 60), notes: texto(notes, 2000),
        events: [{ at: agora(), text: `Pedido combinado ${ORIGENS[origem]}.` }],
      }, 'PED')
      pedido.paid_cents = payment === 'paid' ? totalPedido(pedido) : payment === 'partial' ? Math.round(totalPedido(pedido) / 2) : 0
      registrar(`Compra ${pedido.code} cadastrada para ${contato.name}.`, 'order', eu.name)
      return { code: pedido.code, email: avisar && enviarPedido(pedido, site) ? contato.email : '' }
    },
    /** Liga uma compra do atendimento ao perfil de um cliente (ele passa a ver em Minha conta) ou desfaz (conta vazia). */
    'pedido-vincular'({ sessao, code, conta: id, avisar }, site) {
      const eu = exige(sessao, 'vendas')
      const pedido = achar(dados().pedidos, 'code', code, 'Pedido')
      if (pedido.simulado || pedido.source === 'site') throw erro('Esta compra foi feita na conta do próprio cliente e não pode mudar de pessoa.')
      pedido.log ??= []
      pedido.events = pedido.events.filter((e) => !e.vinculo)
      // O endereço e o contato da pessoa anterior não ficam na compra.
      if (pedido.endereco_da_conta) Object.assign(pedido, { delivery_address: null, endereco_da_conta: false })
      if (!id) {
        Object.assign(pedido, { conta: null, customer: pedido.contato || pedido.customer })
        pedido.log.push({ at: agora(), text: 'Compra desvinculada da conta.', por: eu.name })
        registrar(`Compra ${code} desvinculada da conta.`, 'order', eu.name)
        return { email: '' }
      }
      const conta = achar(dados().contas, 'id', id, 'Cliente')
      if (conta.role !== 'cliente' || conta.status !== 'active') throw erro('Escolha uma conta de cliente ativa.')
      Object.assign(pedido, { conta: conta.id, customer: contatoDe(conta) })
      if (pedido.delivery_type === 'delivery' && !pedido.delivery_address) Object.assign(pedido, { delivery_address: enderecoPadrao(conta.id), endereco_da_conta: true })
      pedido.events.push({ at: agora(), text: 'Compra adicionada à sua conta pela equipe.', equipe: true, vinculo: true })
      pedido.log.push({ at: agora(), text: `Compra vinculada à conta de ${conta.name}.`, por: eu.name })
      registrar(`Compra ${code} vinculada a ${conta.name}.`, 'order', eu.name)
      return { email: avisar && enviarPedido(pedido, site, 'vinculada') ? conta.email : '' }
    },
    'pedido-atualizar'({ sessao, code, log = [], ...m }, site) {
      const eu = exige(sessao, 'compras')
      const pedido = achar(dados().pedidos, 'code', code, 'Pedido')
      if (!NOMES_ETAPA[m.status] || !PAGAMENTOS.includes(m.payment) || !PRIORIDADES.includes(m.priority)) throw erro('Confira o pedido.')
      const itens = Array.isArray(m.items) && m.items.length && m.items.length <= 100 ? m.items.map(itemPedido) : pedido.items
      const valores = (p, lista) => JSON.stringify([p.payment, p.shipping_cents, p.discount_cents, lista])
      if (!permissoesDe(eu).includes('vendas') && valores(m, itens) !== valores(pedido, pedido.items.map(itemPedido))) throw erro('Você não tem permissão para mudar valores ou pagamento.', 403)
      if (m.status !== pedido.status) pedido.events.push({ at: agora(), text: NOMES_ETAPA[m.status], equipe: true })
      const rastreio = texto(m.tracking_code, 40)
      if (rastreio && rastreio !== pedido.tracking_code) pedido.events.push({ at: agora(), text: `Código de rastreio: ${rastreio}.`, equipe: true })
      const avisarEtapa = m.status !== pedido.status ? ['production', 'ready', 'delivered'].includes(m.status) : m.status === 'ready' && rastreio && rastreio !== pedido.tracking_code
      const antes = pedido.payment
      Object.assign(pedido, {
        status: m.status, payment: m.payment, priority: m.priority, items: itens, shipping_cents: inteiro(m.shipping_cents, 0, 9999999), discount_cents: inteiro(m.discount_cents, 0, 9999999),
        due_date: DATA.test(m.due_date || '') ? m.due_date : null, tracking_code: rastreio, assignee: texto(m.assignee, 60), notes: texto(m.notes, 2000),
      })
      const total = totalPedido(pedido)
      if (m.payment !== antes) {
        pedido.paid_cents = m.payment === 'paid' ? total : m.payment === 'partial' ? Math.round(total / 2) : 0
        if (['paid', 'refunded'].includes(m.payment)) pedido.events.push({ at: agora(), text: m.payment === 'paid' ? 'Pagamento confirmado.' : 'Pagamento estornado.', equipe: true })
      } else if (m.payment === 'paid') pedido.paid_cents = total
      pedido.log ??= []
      for (const t of log.slice(0, 20)) {
        pedido.log.push({ at: agora(), text: texto(t, 200), por: eu.name })
        registrar(`${code}: ${t}`, 'order', eu.name)
      }
      if (avisarEtapa) enviarEtapa(pedido, site)
      if (m.payment === 'paid' && antes !== 'paid') enviarPedido(pedido, site)
      return {}
    },

    // ----- cupons -----
    'cupom-salvar'({ sessao, original, code, description, kind, value, min, expires, max_uses, alcance, conta, active }) {
      const eu = exige(sessao, 'cupons')
      code = texto(code, 30).toUpperCase()
      if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw erro('O código precisa ter de 3 a 30 letras ou números, sem espaços.')
      if (!['percent', 'fixed', 'free_shipping'].includes(kind)) throw erro('Escolha o tipo de desconto.')
      const v = kind === 'percent' ? Math.round(Number(value)) : kind === 'fixed' ? centavos(value) : 0
      if (kind === 'percent' && !(v >= 1 && v <= 90)) throw erro('Use de 1% a 90% de desconto.')
      if (kind === 'fixed' && v < 1) throw erro('Informe o valor do desconto.')
      if (expires && !DATA.test(expires)) throw erro('Confira a validade.')
      if (alcance === 'cliente') achar(dados().contas, 'id', conta, 'Cliente')
      const atual = original ? achar(dados().cupons, 'code', original, 'Cupom') : null
      if (code !== original && dados().cupons.some((c) => c.code === code)) throw erro('Já existe um cupom com este código.')
      if (atual && code !== original && dados().pedidos.some((p) => p.coupon_code === original)) throw erro('Este cupom já foi usado: o código não pode mudar.')
      const campos = {
        code, description: texto(description, 120), kind, value: v, min_order_cents: centavos(min), expires_at: expires ? `${expires}T23:59:59-03:00` : null,
        max_uses: inteiro(max_uses, 0, 100000), publico: alcance === 'todos', conta: alcance === 'cliente' ? conta : null, active: Boolean(active),
      }
      if (atual) Object.assign(atual, campos)
      else dados().cupons.unshift({ adicionado: [], created_at: agora(), ...campos })
      registrar(`Cupom ${code} ${atual ? 'atualizado' : 'criado'}.`, 'coupon', eu.name)
      return {}
    },
    'cupom-excluir'({ sessao, code }) {
      const eu = exige(sessao, 'cupons')
      achar(dados().cupons, 'code', code, 'Cupom')
      if (dados().pedidos.some((p) => p.coupon_code === code)) throw erro('Este cupom já foi usado em compras. Desative em vez de excluir.')
      dados().cupons = dados().cupons.filter((c) => c.code !== code)
      registrar(`Cupom ${code} excluído.`, 'coupon', eu.name)
      return {}
    },

    // ----- orçamentos -----
    'orcamento-atualizar'({ sessao, code, status, notes }) {
      const eu = exige(sessao, 'orcamentos')
      const q = achar(dados().orcamentos, 'code', code, 'Orçamento')
      const nome = { new: 'novo', answered: 'respondido', converted: 'virou pedido', discarded: 'encerrado' }[status]
      if (!nome) throw erro('Confira a situação.')
      if (status !== q.status) registrar(`Orçamento ${code}: ${nome}.`, 'quote', eu.name)
      Object.assign(q, { status, notes: texto(notes, 2000), updated_at: agora() })
      return {}
    },
    'orcamento-responder'({ sessao, code, valor, prazo, mensagem }, site) {
      const eu = exige(sessao, 'orcamentos')
      const q = achar(dados().orcamentos, 'code', code, 'Orçamento')
      const resposta = { at: agora(), por: eu.name, value_cents: centavos(valor), prazo: texto(prazo, 80), message: texto(mensagem, 2000) }
      if (!resposta.value_cents || !resposta.message) throw erro('Informe o valor e a mensagem.')
      q.respostas.push(resposta)
      Object.assign(q, { status: 'answered', updated_at: agora() })
      enviar('orcamento', q.email, emailOrcamento({ site, nome: q.name, orcamento: { codigo: code, servico: q.service, qtd: q.qty, descricao: q.description, valor: resposta.value_cents / 100, prazo: resposta.prazo, mensagem: resposta.message } }))
      registrar(`Orçamento ${code} respondido para ${q.name}.`, 'quote', eu.name)
      return { email: q.email }
    },

    // ----- suporte -----
    'chamado-responder-equipe'({ sessao, id, body }, site) {
      const eu = exige(sessao, 'suporte')
      const t = achar(dados().chamados, 'id', id, 'Chamado')
      body = texto(body, 4000)
      if (!body) throw erro('Escreva a resposta.')
      t.messages.push({ from_staff: true, autor: eu.name, body, created_at: agora() })
      Object.assign(t, { status: 'answered', updated_at: agora() })
      const conta = dados().contas.find((c) => c.id === t.conta)
      if (conta?.status === 'active') enviar('suporte', conta.email, respostaSuporte({ site, nome: conta.name, chamado: { id: t.id, codigo: t.code, assunto: t.subject, mensagem: body } }))
      registrar(`Chamado ${t.code} respondido.`, 'ticket', eu.name)
      return {}
    },
    'chamado-atribuir'({ sessao, id, assignee }) {
      const eu = exige(sessao, 'suporte')
      const t = achar(dados().chamados, 'id', id, 'Chamado')
      const pessoa = assignee ? achar(dados().contas, 'id', assignee, 'Funcionário') : null
      if (pessoa && (pessoa.role === 'cliente' || pessoa.status !== 'active' || !permissoesDe(pessoa).includes('suporte'))) throw erro('Esta pessoa não tem acesso ao suporte.')
      t.assignee = pessoa?.id || ''
      registrar(pessoa ? `Chamado ${t.code} atribuído a ${pessoa.name}.` : `Chamado ${t.code} ficou sem responsável.`, 'ticket', eu.name)
      return {}
    },
    'chamado-status'({ sessao, id, status }) {
      const eu = exige(sessao, 'suporte')
      const t = achar(dados().chamados, 'id', id, 'Chamado')
      if (!['open', 'answered', 'waiting_customer', 'closed'].includes(status)) throw erro('Confira a situação.')
      Object.assign(t, { status, updated_at: agora() })
      registrar(`Chamado ${t.code} ${status === 'closed' ? 'encerrado' : 'reaberto'}.`, 'ticket', eu.name)
      return {}
    },

    // ----- loja -----
    'config-salvar'({ sessao, config = {} }) {
      const eu = exige(sessao, 'configuracoes')
      const c = {}
      for (const k of ['storeName', 'tagline', 'description', 'email', 'whatsapp', 'whatsappMessage', 'instagram', 'street', 'number', 'complement', 'district', 'city', 'state', 'zip', 'mapUrl', 'pickupInstructions']) c[k] = texto(config[k], k === 'mapUrl' ? 1000 : 400)
      c.allowPurchases = config.allowPurchases !== false
      for (const k of ['showWhatsApp', 'showInstagram', 'showAddress', 'pickupEnabled']) c[k] = Boolean(config[k])
      if (c.storeName.length < 2) throw erro('Informe o nome da loja.')
      if (c.whatsapp && !/^\d{12,15}$/.test(c.whatsapp)) throw erro('Informe um WhatsApp válido com DDD.')
      if (c.instagram && !/^[\w.]{1,30}$/.test(c.instagram)) throw erro('Informe um perfil válido do Instagram.')
      if (c.mapUrl && !/^https:\/\//.test(c.mapUrl)) throw erro('Use um link HTTPS do Google Maps.')
      if (c.email && !emailOk(c.email)) throw erro('Informe um e-mail válido.')
      c.hours = (Array.isArray(config.hours) ? config.hours : []).slice(0, 7).map((h) => ({ day: texto(h.day, 20), enabled: Boolean(h.enabled), open: texto(h.open, 5), close: texto(h.close, 5) }))
      dados().config = c
      registrar('Configurações da loja atualizadas.', 'settings', eu.name)
      return {}
    },
    'filtros-salvar'({ sessao, filtros }) {
      const eu = exige(sessao, 'filtros')
      const ids = FILTROS_PADRAO.map(([id]) => id)
      if (!Array.isArray(filtros) || filtros.length !== ids.length || ids.some((id) => !filtros.some((f) => f.id === id))) throw erro('Lista de filtros inválida.')
      dados().filtros = filtros.map((f) => ({ id: f.id, name: texto(f.name, 40) || FILTROS_PADRAO.find(([id]) => id === f.id)[1], active: Boolean(f.active) }))
      registrar('Filtros do catálogo atualizados.', 'catalog', eu.name)
      return {}
    },

    // ===================== Conta do cliente =====================
    'meus-cupons': ({ sessao }) => ({ cupons: cuponsDoCliente(contaDaSessao(sessao)) }),
    'cupom-adicionar'({ sessao, code }) {
      const conta = cliente(sessao)
      code = texto(code, 30).toUpperCase()
      const c = dados().cupons.find((x) => x.code === code && x.active && (!x.conta || x.conta === conta.id))
      if (!c) throw erro('Cupom não encontrado.')
      if (usosDe(code).some((p) => p.conta === conta.id)) throw erro('Você já usou este cupom.')
      if (vencido(c)) throw erro('Este cupom já expirou.')
      if (esgotado(c)) throw erro('Este cupom já atingiu o limite de usos.')
      if (daConta(c, conta)) throw erro('Este cupom já está na sua conta.')
      c.adicionado.push(conta.id)
      return {}
    },
    'meus-chamados'({ sessao }) {
      const conta = contaDaSessao(sessao)
      return { chamados: dados().chamados.filter((t) => t.conta === conta.id).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(({ assignee, ...t }) => t) }
    },
    'chamado-abrir'({ sessao, category, subject, order_code, body }) {
      const conta = cliente(sessao)
      subject = texto(subject, 120)
      body = texto(body, 4000)
      if (subject.length < 3 || !body) throw erro('Preencha o título e a mensagem.')
      const id = proximo(dados().chamados, 100)
      const pedido = dados().pedidos.some((p) => p.code === order_code && p.conta === conta.id) ? order_code : ''
      dados().chamados.push({ id, code: `SUP-${id}`, conta: conta.id, category: texto(category, 20), subject, status: 'open', order_code: pedido, created_at: agora(), updated_at: agora(), messages: [{ from_staff: false, body, created_at: agora() }] })
      registrar(`Chamado SUP-${id} aberto por ${conta.name}: ${subject}`, 'ticket')
      return { id }
    },
    'chamado-responder'({ sessao, id, body }) {
      const conta = cliente(sessao)
      const t = dados().chamados.find((x) => x.id === id && x.conta === conta.id)
      body = texto(body, 4000)
      if (!t || t.status === 'closed' || !body) throw erro('Este chamado não aceita mensagens.')
      t.messages.push({ from_staff: false, body, created_at: agora() })
      Object.assign(t, { status: 'open', updated_at: agora() })
      registrar(`${conta.name} respondeu o chamado ${t.code}.`, 'ticket')
      return {}
    },
    'chamado-encerrar'({ sessao, id }) {
      const conta = cliente(sessao)
      const t = dados().chamados.find((x) => x.id === id && x.conta === conta.id)
      if (!t) throw erro('Chamado não encontrado.', 404)
      Object.assign(t, { status: 'closed', updated_at: agora() })
      return {}
    },
    'meus-enderecos': ({ sessao }) => ({ enderecos: enderecosDe(contaDaSessao(sessao).id) }),
    'endereco-salvar'({ sessao, endereco = {} }) {
      const lista = enderecosDe(cliente(sessao).id)
      const novo = limparEndereco(endereco)
      if (!novo.street || digits(novo.zip).length !== 8) throw erro('Confira o endereço.')
      if (novo.is_default) lista.forEach((a) => { a.is_default = false })
      const atual = lista.find((a) => a.id === endereco.id)
      if (atual) Object.assign(atual, novo, { is_default: novo.is_default || atual.is_default })
      else lista.push({ ...novo, id: proximo(lista), is_default: novo.is_default || !lista.length })
      return {}
    },
    'endereco-excluir'({ sessao, id }) {
      const conta = cliente(sessao)
      const lista = enderecosDe(conta.id).filter((a) => a.id !== id)
      if (lista.length && !lista.some((a) => a.is_default)) lista[0].is_default = true
      dados().enderecos[conta.id] = lista
      return {}
    },
    /** Uma vez por conta: o que o cliente tinha salvo só no navegador (endereços e chamados). */
    'importar-conta'({ sessao, enderecos = [], chamados = [] }) {
      const conta = cliente(sessao)
      if (dados().importadas.includes(conta.id)) return {}
      dados().importadas.push(conta.id)
      const lista = enderecosDe(conta.id)
      for (const a of enderecos.slice(0, 20)) {
        const limpo = limparEndereco(a)
        if (limpo.street && !lista.some((x) => x.zip === limpo.zip && x.number === limpo.number)) lista.push({ ...limpo, id: proximo(lista), is_default: limpo.is_default && !lista.some((x) => x.is_default) })
      }
      if (lista.length && !lista.some((x) => x.is_default)) lista[0].is_default = true
      for (const t of chamados.slice(0, 50)) {
        const id = proximo(dados().chamados, 100)
        const messages = (t.messages || []).slice(0, 100).map((m) => ({ from_staff: false, body: texto(m.body, 4000), created_at: texto(m.created_at, 30) || agora() }))
        if (messages.length) dados().chamados.push({ id, code: `SUP-${id}`, conta: conta.id, category: texto(t.category, 20), subject: texto(t.subject, 120), status: t.status === 'closed' ? 'closed' : 'open', order_code: '', created_at: messages[0].created_at, updated_at: texto(t.updated_at, 30) || agora(), messages })
      }
      return {}
    },
    'orcamento-pedir'({ sessao, servico, qtd, descricao, email, telefone, link, imagem }) {
      const conta = cliente(sessao)
      email = emailDe(email)
      descricao = texto(descricao, 2000)
      if (!descricao || !emailOk(email)) throw erro('Confira a descrição e o e-mail.')
      const n = Math.max(1000, ...dados().orcamentos.map((q) => Number(q.code.split('-')[1]))) + 1
      const code = `ORC-${n}`
      dados().orcamentos.push({
        code, conta: conta.id, name: conta.name, email, phone: digits(telefone).slice(0, 13), service: texto(servico, 40), qty: inteiro(qtd, 1, 99999), description: descricao,
        link: /^https?:\/\//.test(link || '') ? texto(link, 500) : '', image: imagem ? salvarFoto(n, imagem) : '', status: 'new', notes: '', respostas: [], created_at: agora(), updated_at: agora(),
      })
      registrar(`Orçamento ${code} pedido por ${conta.name}: ${texto(servico, 40)}.`, 'quote')
      return { code }
    },
  }
  return { rotas, registrar, exige, aplicarCupom, novoPedido, paraCliente }
}
