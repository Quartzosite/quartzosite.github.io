// Modelos dos e-mails da Quartzo. Cada função devolve { assunto, html, texto }.
// Usados pelo servidor local de testes (dev/), pela Edge Function enviar-emails e para gerar os modelos do
// Supabase (npm run emails:supabase). Regras de HTML de e-mail: tabelas, CSS na própria tag, até 600 px.
// As imagens são PNG e vêm sempre do site publicado (o Outlook não abre WebP); `site` é só para os links.

export const SITE_PUBLICO = 'https://quartzosite.github.io'

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const firstName = (n = '') => n.trim().split(/\s+/)[0] || ''
const linhas = (t) => esc(t).replace(/\n/g, '<br>')
const ola = (nome) => `Olá${nome ? `, ${firstName(nome)}` : ''}!`

/** Foto do produto para e-mail: a do anúncio ('ml101' = public/img/email/ml101.png) ou a enviada no painel, se não for WebP. '' = sem foto. */
export function fotoEmail(caminho = '') {
  if (/^ml\d+$/.test(caminho)) return `${SITE_PUBLICO}/img/email/${caminho}.png`
  return /^https:\/\/[^\s"<>]+\.(png|jpe?g|gif)$/i.test(caminho) ? caminho : ''
}

// ---------- peças ----------
const FONT = "font-family:'Segoe UI',Arial,Helvetica,sans-serif"
const TINTA = '#15161b', SUAVE = '#5f5e5a', LINHA = '#ece8df'
const CORES = { ciano: ['#dff7ff', '#00617d'], rosa: ['#ffe3f0', '#a3004e'], amarelo: ['#fff3c4', '#5c4800'], verde: ['#dff3e4', '#1d6b3f'] }

const p = (html, style = '', classe = 'suave') => `<p class="${classe}" style="margin:0 0 18px;${FONT};font-size:16px;line-height:1.6;color:${classe === 'tinta' ? TINTA : '#4b4a46'};${style}">${html}</p>`
const miudo = (html) => p(html, `font-size:13px;color:${SUAVE}`)
const button = (href, label) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 26px"><tr>
    <td class="botao" align="center" bgcolor="${TINTA}" style="border-radius:12px;background:${TINTA}"><a class="botao-a" href="${esc(href)}" style="display:block;padding:18px 24px;${FONT};font-size:17px;line-height:1.2;font-weight:700;color:#ffffff;text-decoration:none">${label}</a></td>
  </tr></table>`
const linkFallback = (href) =>
  miudo(`Se o botão não abrir, copie este endereço no navegador:<br><a class="link" href="${esc(href)}" style="color:#0077a3;word-break:break-all">${esc(href)}</a>`)
const selo = (texto, cor) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr>
    <td bgcolor="${CORES[cor][0]}" style="padding:8px 14px;border-radius:99px;background:${CORES[cor][0]};${FONT};font-size:13px;font-weight:700;color:${CORES[cor][1]}">${texto}</td></tr></table>`
const aviso = (html) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr>
    <td bgcolor="#fff3c4" style="padding:14px 16px;border-radius:12px;background:#fff3c4;${FONT};font-size:14px;line-height:1.5;color:#5c4800">${html}</td></tr></table>`
const caixa = (html) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr>
    <td class="caixa tinta" bgcolor="#f4f1ea" style="padding:18px 20px;border-radius:12px;border-left:4px solid #00c8ff;background:#f4f1ea;${FONT};font-size:16px;line-height:1.6;color:${TINTA}">${html}</td></tr></table>`
const tabela = (conteudo, margem = '0 0 22px') => `<table class="borda" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:${margem};border-top:1px solid ${LINHA}">${conteudo}</table>`
const linha = (a, b, forte = false) => `<tr>
    <td class="${forte ? 'tinta' : 'suave'}" style="padding:7px 0;${FONT};font-size:${forte ? 18 : 15}px;color:${forte ? TINTA : SUAVE};font-weight:${forte ? 800 : 400}">${a}</td>
    <td class="tinta" align="right" style="padding:7px 0;${FONT};font-size:${forte ? 20 : 15}px;color:${TINTA};font-weight:${forte ? 800 : 600}${String(b).length < 24 ? ';white-space:nowrap' : ''}">${b}</td></tr>`
const AVISO_SIMULADA = '<b>Compra simulada para teste.</b> Nenhum valor foi cobrado e este e-mail não comprova pagamento.'
const TEXTO_SIMULADA = '\n\nCompra simulada para teste: nenhum valor foi cobrado.'

const faixa = (altura) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="34%" height="${altura}" bgcolor="#00c8ff" style="background:#00c8ff;font-size:0;line-height:0">&nbsp;</td><td width="33%" height="${altura}" bgcolor="#ff007a" style="background:#ff007a;font-size:0;line-height:0">&nbsp;</td><td width="33%" height="${altura}" bgcolor="#ffd600" style="background:#ffd600;font-size:0;line-height:0">&nbsp;</td></tr></table>`

function layout({ site, preheader, title, body, footer = '' }) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${title}</title>
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (max-width:480px){.miolo{padding-left:22px!important;padding-right:22px!important}.titulo{font-size:26px!important}}
@media (prefers-color-scheme:dark){.fundo{background:#101114!important}.cartao{background:#1b1c22!important}.tinta,.titulo{color:#ffffff!important}.suave{color:#c9c8c4!important}.caixa{background:#26272f!important}.borda,.borda td{border-color:#34353e!important}.link{color:#5fd9ff!important}.botao{background:#ffd600!important}.botao-a{color:#15161b!important}}
[data-ogsc] .tinta,[data-ogsc] .titulo{color:#ffffff!important}[data-ogsc] .suave{color:#c9c8c4!important}[data-ogsb] .botao{background:#ffd600!important}[data-ogsc] .botao-a{color:#15161b!important}
</style></head>
<body class="fundo" style="margin:0;padding:0;background:#f4f1ea;${FONT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${preheader}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table class="fundo" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f1ea" style="background:#f4f1ea"><tr><td align="center" style="padding:28px 12px">
  <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
  <table class="cartao" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">
    <tr><td>${faixa(8)}</td></tr>
    <tr><td class="miolo" style="padding:30px 40px 0"><a href="${site}/" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="padding-right:14px"><img src="${SITE_PUBLICO}/img/marca/logo-email.png" alt="Símbolo da Quartzo" width="66" height="47" style="display:block;border:0"></td>
      <td style="${FONT};line-height:1.15"><span class="tinta" style="font-size:24px;font-weight:800;letter-spacing:-.5px;color:${TINTA}">QUARTZO</span><br><span class="suave" style="font-size:10px;font-weight:700;letter-spacing:2.8px;color:${SUAVE}">GRÁFICA &amp; STUDIO</span></td>
    </tr></table></a></td></tr>
    <tr><td class="miolo" style="padding:30px 40px 12px">
      <h1 class="titulo" style="margin:0 0 16px;${FONT};font-size:30px;line-height:1.2;letter-spacing:-.6px;font-weight:800;color:${TINTA}">${title}</h1>
      ${body}
    </td></tr>
    <tr><td class="miolo" style="padding:0 40px 30px">
      <table class="borda" role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="suave" style="padding-top:20px;border-top:1px solid ${LINHA};${FONT};font-size:13px;line-height:1.7;color:${SUAVE}">
        ${footer}<b class="tinta" style="color:${TINTA}">Quartzo Gráfica &amp; Studio</b> · Ideias que ganham forma.<br><a class="link" href="${site}/" style="color:#0077a3">Visitar a loja</a> &nbsp;·&nbsp; <a class="link" href="https://www.instagram.com/quartzostudio_3d/" style="color:#0077a3">@quartzostudio_3d</a>
      </td></tr></table>
    </td></tr>
    <tr><td>${faixa(4)}</td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`
}

// ---------- 1. Verifique seu e-mail ----------
/** Corpo em separado para o Supabase, que preenche {{ .ConfirmationURL }} sozinho. */
export function verificarEmail({ site, link, nome = '' }) {
  return {
    assunto: 'Confirme seu e-mail na Quartzo',
    html: layout({
      site,
      preheader: 'Falta só um clique para ativar sua conta.',
      title: 'Falta só um clique',
      body: p(`${esc(ola(nome))} Sua conta na Quartzo está quase pronta. Confirme que este e-mail é seu para ativá-la.`)
        + button(link, 'Confirmar meu e-mail') + linkFallback(link)
        + miudo('Se você não criou uma conta na Quartzo, ignore este e-mail.'),
    }),
    texto: `${ola(nome)} Confirme seu e-mail para ativar sua conta na Quartzo:\n${link}\n\nSe você não criou uma conta, ignore este e-mail.`,
  }
}

// ---------- 2. Esqueci minha senha ----------
export function redefinirSenha({ site, link, nome = '' }) {
  return {
    assunto: 'Crie uma senha nova na Quartzo',
    html: layout({
      site,
      preheader: 'Use o link para criar uma senha nova. Ele vale por 1 hora.',
      title: 'Esqueceu sua senha?',
      body: p(`${esc(ola(nome))} Recebemos um pedido para trocar a senha da sua conta. Toque no botão para criar uma nova.`)
        + button(link, 'Criar senha nova') + linkFallback(link)
        + miudo('O link vale por 1 hora e só funciona uma vez. Se não foi você, ignore este e-mail: sua senha continua a mesma.'),
    }),
    texto: `${ola(nome)} Para criar uma senha nova na Quartzo, abra:\n${link}\n\nO link vale por 1 hora. Se não foi você, ignore este e-mail.`,
  }
}

// ---------- Resumo de pedido (comprovante, pedido recebido e compra vinculada) ----------
/** pedido: { codigo, data, itens: [{ nome, qtd, preco, detalhe }], frete, desconto, cupom, metodo, simulado } */
function resumo(pedido, rotuloTotal) {
  const subtotal = pedido.itens.reduce((s, i) => s + i.qtd * i.preco, 0)
  const total = Math.max(0, subtotal + (pedido.frete || 0) - (pedido.desconto || 0))
  const data = new Date(pedido.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
  const itens = pedido.itens.map((i) => `<tr>
    <td class="tinta" style="padding:14px 0;border-bottom:1px solid ${LINHA};${FONT};font-size:15px;line-height:1.5;color:${TINTA}"><b>${esc(i.nome)}</b><br><span class="suave" style="color:${SUAVE};font-size:14px">${Number(i.qtd)} × ${money(i.preco)}${i.detalhe ? ` · ${esc(i.detalhe)}` : ''}</span></td>
    <td class="tinta" align="right" valign="top" style="padding:14px 0;border-bottom:1px solid ${LINHA};${FONT};font-size:15px;font-weight:700;color:${TINTA};white-space:nowrap">${money(i.qtd * i.preco)}</td></tr>`).join('')
  return {
    total,
    html: `<p class="suave" style="margin:0 0 10px;${FONT};font-size:14px;color:${SUAVE}">Pedido <b class="tinta" style="color:${TINTA}">${esc(pedido.codigo)}</b> · ${data}</p>`
      + tabela(itens, '0 0 10px')
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px">
          ${linha('Subtotal', money(subtotal))}
          ${pedido.frete ? linha('Frete', money(pedido.frete)) : ''}
          ${pedido.desconto ? linha(pedido.cupom ? `Cupom ${esc(pedido.cupom)}` : 'Desconto', `− ${money(pedido.desconto)}`) : pedido.cupom ? linha('Cupom', esc(pedido.cupom)) : ''}
          ${linha(rotuloTotal, money(total), true)}
        </table>`
      + (pedido.metodo ? p(`Forma de pagamento: <b class="tinta" style="color:${TINTA}">${esc(pedido.metodo)}</b>`, 'font-size:15px') : '')
      + (pedido.simulado ? aviso(AVISO_SIMULADA) : ''),
    texto: `Pedido ${pedido.codigo} (${data})\n\n`
      + pedido.itens.map((i) => `${i.qtd}x ${i.nome} - ${money(i.qtd * i.preco)}`).join('\n')
      + (pedido.cupom ? `\n\nCupom: ${pedido.cupom}${pedido.desconto ? ` (− ${money(pedido.desconto)})` : ''}` : '')
      + `\n\n${rotuloTotal}: ${money(total)}${pedido.simulado ? TEXTO_SIMULADA : ''}`,
  }
}
const meusPedidos = (site, codigo) => `${site}/conta/#/pedidos/${encodeURIComponent(codigo)}`

// ---------- 3. Comprovante de compra (pago) ----------
export function comprovante({ site, nome = '', pedido }) {
  const r = resumo(pedido, 'Total pago')
  return {
    assunto: `Comprovante de compra ${pedido.codigo}`,
    html: layout({
      site,
      preheader: `Pagamento confirmado: ${money(r.total)}.`,
      title: 'Pagamento confirmado',
      body: selo('Pago', 'verde')
        + p(`${esc(ola(nome))} Confirmamos o pagamento do seu pedido. Guarde este comprovante.`)
        + r.html + button(meusPedidos(site, pedido.codigo), 'Acompanhar meu pedido')
        + miudo('Este comprovante não substitui a nota fiscal.'),
    }),
    texto: `${ola(nome)} Pagamento confirmado.\n\n${r.texto}\n\nAcompanhe: ${meusPedidos(site, pedido.codigo)}\n\nEste comprovante não substitui a nota fiscal.`,
  }
}

// ---------- 4. Pedido recebido (pagamento pendente) ----------
export function pedidoRecebido({ site, nome = '', pedido }) {
  const r = resumo(pedido, 'Total estimado')
  return {
    assunto: `Recebemos seu pedido ${pedido.codigo}`,
    html: layout({
      site,
      preheader: 'Veja o resumo do seu pedido. O pagamento ainda está pendente.',
      title: 'Recebemos seu pedido',
      body: selo('Pagamento pendente', 'amarelo')
        + p(`${esc(ola(nome))} Este é o resumo do que você pediu. A equipe confirma valor final, frete, prazo e pagamento com você.`)
        + r.html + button(meusPedidos(site, pedido.codigo), 'Ver meu pedido'),
    }),
    texto: `${ola(nome)} Recebemos seu pedido. O pagamento está pendente.\n\n${r.texto}\n\nA equipe confirma valor final, frete, prazo e pagamento com você.\nVer o pedido: ${meusPedidos(site, pedido.codigo)}`,
  }
}

// ---------- 5. Mudança de etapa do pedido ----------
const ETAPAS = {
  production: { titulo: 'Seu pedido está em produção', frase: 'Começamos a produzir as suas peças. Avisamos quando ficarem prontas.', selo: 'Em produção', cor: 'ciano', passo: 2 },
  ready: { titulo: 'Seu pedido está pronto', frase: 'Suas peças ficaram prontas.', selo: 'Pronto', cor: 'rosa', passo: 3 },
  delivered: { titulo: 'Pedido entregue', frase: 'Seu pedido foi entregue. Esperamos que você goste!', selo: 'Entregue', cor: 'verde', passo: 4 },
}
const A_CAMINHO = { titulo: 'Seu pedido está a caminho', frase: 'Suas peças foram enviadas. Use o código de rastreio para acompanhar a entrega.', selo: 'A caminho', cor: 'rosa', passo: 3 }
/** pedido: { codigo, etapa: production | ready | delivered, rastreio, entrega: 'delivery' | 'pickup', itens: [{ nome, qtd }], simulado } */
export function etapaPedido({ site, nome = '', pedido }) {
  const e = pedido.etapa === 'ready' && pedido.rastreio ? A_CAMINHO : ETAPAS[pedido.etapa]
  if (!e) throw new Error(`Etapa sem e-mail: ${pedido.etapa}`)
  const frase = e.frase + (e === ETAPAS.ready ? (pedido.entrega === 'pickup' ? ' Já pode vir buscar: combine o horário com a equipe.' : ' O envio é a próxima etapa.') : '')
  const passos = ['Recebido', 'Produção', 'Pronto', 'Entregue'], cores = ['#00c8ff', '#00c8ff', '#ff007a', '#ffd600']
  const trilha = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr>${passos.map((t, n) => `
      <td class="${n < e.passo ? 'tinta' : 'suave'}" width="25%" style="padding-right:${n < 3 ? 6 : 0}px;${FONT};font-size:12px;font-weight:${n < e.passo ? 700 : 400};color:${n < e.passo ? TINTA : SUAVE}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="8" bgcolor="${n < e.passo ? cores[n] : '#dedad0'}" style="height:8px;border-radius:99px;background:${n < e.passo ? cores[n] : '#dedad0'};font-size:0;line-height:0">&nbsp;</td></tr></table><span style="display:block;padding-top:7px">${t}</span></td>`).join('')}</tr></table>`
  return {
    assunto: `${e.titulo} (${pedido.codigo})`,
    html: layout({
      site,
      preheader: frase,
      title: e.titulo,
      body: selo(e.selo, e.cor) + p(`${esc(ola(nome))} ${frase}`) + trilha
        + tabela(linha('Pedido', esc(pedido.codigo)) + (pedido.itens || []).map((i) => linha(esc(i.nome), `${Number(i.qtd)}×`)).join('') + (pedido.rastreio ? linha('Código de rastreio', esc(pedido.rastreio)) : ''))
        + (pedido.simulado ? aviso(AVISO_SIMULADA) : '')
        + button(meusPedidos(site, pedido.codigo), 'Acompanhar meu pedido'),
    }),
    texto: `${ola(nome)} ${frase}\n\nPedido ${pedido.codigo}\n${(pedido.itens || []).map((i) => `${i.qtd}x ${i.nome}`).join('\n')}${pedido.rastreio ? `\nCódigo de rastreio: ${pedido.rastreio}` : ''}${pedido.simulado ? TEXTO_SIMULADA : ''}\n\nAcompanhe: ${meusPedidos(site, pedido.codigo)}`,
  }
}

// ---------- 6. Compra vinculada à conta ----------
export function compraVinculada({ site, nome = '', pedido }) {
  const r = resumo(pedido, pedido.pago ? 'Total pago' : 'Total')
  return {
    assunto: `A compra ${pedido.codigo} agora está na sua conta`,
    html: layout({
      site,
      preheader: 'A equipe ligou esta compra à sua conta.',
      title: 'Sua compra está na conta',
      body: selo('Vinculada à sua conta', 'ciano')
        + p(`${esc(ola(nome))} A equipe ligou esta compra à sua conta. Agora você acompanha cada etapa pelo site.`)
        + r.html + button(meusPedidos(site, pedido.codigo), 'Ver na minha conta')
        + miudo('Não reconhece esta compra? Abra um chamado no Suporte da sua conta.'),
    }),
    texto: `${ola(nome)} A equipe ligou esta compra à sua conta.\n\n${r.texto}\n\nVer na conta: ${meusPedidos(site, pedido.codigo)}`,
  }
}

// ---------- 7. Promoções (só para quem aceitou receber) ----------
/** itens: [{ nome, imagem, preco, precoPromo, desconto, link }] */
export function promocoes({ site, nome = '', itens, lojaLink, descadastrarLink }) {
  const card = (i) => {
    const foto = fotoEmail(i.imagem)
    return `<tr><td class="borda" style="padding:16px 0;border-bottom:1px solid ${LINHA}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${foto ? `<td width="112" valign="top"><a href="${esc(i.link)}"><img src="${esc(foto)}" alt="${esc(i.nome)}" width="96" height="96" style="display:block;border-radius:12px;border:0"></a></td>` : ''}
      <td class="tinta" valign="middle" style="${FONT};font-size:15px;line-height:1.45;color:${TINTA}"><a class="tinta" href="${esc(i.link)}" style="color:${TINTA};text-decoration:none;font-weight:700">${esc(i.nome)}</a><br>
        <span class="suave" style="color:${SUAVE};text-decoration:line-through;font-size:14px">${money(i.preco)}</span> <b style="font-size:19px">${money(i.precoPromo)}</b></td>
      <td width="66" align="right" valign="middle"><span style="display:inline-block;padding:7px 10px;border-radius:99px;background:#ff007a;${FONT};color:#ffffff;font-size:15px;font-weight:800">-${Number(i.desconto)}%</span></td>
    </tr></table></td></tr>`
  }
  return {
    descadastrar: descadastrarLink,
    assunto: itens.length === 1 ? `${itens[0].nome} com ${itens[0].desconto}% de desconto` : `${itens.length} itens em promoção na Quartzo`,
    html: layout({
      site,
      preheader: itens.length === 1 ? `De ${money(itens[0].preco)} por ${money(itens[0].precoPromo)}.` : 'Veja os itens em promoção.',
      title: itens.length === 1 ? 'Um item em promoção' : 'Itens em promoção',
      body: selo('Promoções', 'rosa') + p(`${esc(ola(nome))} Separamos o que está com desconto na loja.`)
        + tabela(itens.map(card).join(''))
        + button(lojaLink, 'Ver a loja')
        + miudo('Preços da loja da Quartzo, sem frete. Os descontos podem mudar ou acabar a qualquer momento.'),
      footer: `Você recebe este e-mail porque aceitou receber promoções. <a class="link" href="${esc(descadastrarLink)}" style="color:#0077a3">Não quero mais receber</a>.<br><br>`,
    }),
    texto: `Itens em promoção na Quartzo:\n\n${itens.map((i) => `${i.nome}: de ${money(i.preco)} por ${money(i.precoPromo)} (-${i.desconto}%) ${i.link}`).join('\n')}\n\nNão quero mais receber: ${descadastrarLink}`,
  }
}

// ---------- 8. Resposta de orçamento ----------
/** orcamento: { codigo, servico, qtd, descricao, valor, prazo, mensagem } */
export function orcamento({ site, nome = '', orcamento: o }) {
  const responder = `${site}/conta/#/suporte/novo`
  return {
    assunto: `Seu orçamento ${o.codigo} na Quartzo`,
    html: layout({
      site,
      preheader: `${esc(o.servico)}: ${money(o.valor)}.`,
      title: 'Seu orçamento está pronto',
      body: p(`${esc(ola(nome))} Veja a resposta da equipe para o seu pedido de orçamento.`)
        + caixa(linhas(o.mensagem))
        + tabela(linha('Orçamento', esc(o.codigo)) + linha('Serviço', esc(o.servico)) + linha('Quantidade', Number(o.qtd)) + (o.prazo ? linha('Prazo', esc(o.prazo)) : '') + linha('Valor', money(o.valor), true))
        + miudo(`O que você pediu: ${linhas(o.descricao)}`)
        + button(responder, 'Responder à equipe'),
    }),
    texto: `${ola(nome)}\n\n${o.mensagem}\n\nOrçamento ${o.codigo} - ${o.servico}\nQuantidade: ${o.qtd}\nValor: ${money(o.valor)}${o.prazo ? `\nPrazo: ${o.prazo}` : ''}\n\nResponder: ${responder}`,
  }
}

// ---------- 9. Resposta do suporte ----------
/** chamado: { id, codigo, assunto, mensagem } */
export function respostaSuporte({ site, nome = '', chamado: c }) {
  const link = `${site}/conta/#/suporte/${encodeURIComponent(c.id)}`
  return {
    assunto: `Resposta do suporte: ${c.assunto}`,
    html: layout({
      site,
      preheader: 'A equipe respondeu o seu chamado.',
      title: 'A equipe respondeu',
      body: selo('Suporte', 'ciano') + p(`${esc(ola(nome))} Há uma resposta nova no seu chamado <b class="tinta" style="color:${TINTA}">${esc(c.codigo)}</b>: ${esc(c.assunto)}.`)
        + caixa(linhas(c.mensagem)) + button(link, 'Abrir a conversa')
        + miudo('Responda pela conversa no site: assim tudo fica no mesmo chamado.'),
    }),
    texto: `${ola(nome)} Há uma resposta no chamado ${c.codigo} (${c.assunto}):\n\n${c.mensagem}\n\nAbrir a conversa: ${link}`,
  }
}

// ---------- 10. Convite (conta criada pela equipe) ----------
/** cargo: preenchido quando a pessoa é da equipe. */
export function convite({ site, link, nome = '', cargo = '' }) {
  const motivo = cargo ? `Você foi adicionado(a) à equipe da Quartzo como ${cargo}.` : 'A equipe da Quartzo criou uma conta para você acompanhar suas compras no site.'
  return {
    assunto: cargo ? 'Seu acesso ao painel da Quartzo' : 'Sua conta na Quartzo está pronta',
    html: layout({
      site,
      preheader: 'Crie sua senha para entrar. O link vale por 72 horas.',
      title: cargo ? 'Boas-vindas à equipe' : 'Sua conta está pronta',
      body: p(esc(`${ola(nome)} ${motivo}`)) + p('Crie a sua senha para entrar:') + button(link, 'Criar minha senha') + linkFallback(link)
        + miudo('O link vale por 72 horas e só funciona uma vez. Se você não esperava este e-mail, ignore.'),
    }),
    texto: `${ola(nome)} ${motivo}\n\nCrie sua senha: ${link}\n\nO link vale por 72 horas.`,
  }
}
