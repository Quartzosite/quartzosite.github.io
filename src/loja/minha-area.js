// Resumo da conta no topo da loja, para o cliente logado: pedido em andamento, benefícios, suporte e atalhos.
// A loja continua logo abaixo. Os detalhes ficam no painel do cliente (/conta/).
import {
  CARTEIRA_ATIVA, ICON as I, STEPS, copyText, couponValue, esc, firstName, greeting, isActive, itemCount, money, orderHeadline, shortDate,
} from '../lib/ui.js'
import { montarNotificacoes, naoLidas } from '../lib/notificacoes.js'

const area = document.getElementById('minhaArea')
let data = null
let email = ''
let orderIndex = 0

/** Espaço reservado enquanto os dados chegam (a loja não "pula"). */
export function reservarArea() {
  area.hidden = false
  area.innerHTML = '<div class="espera ola"></div><div class="hero-grid"><div class="espera"></div><div class="espera"></div></div>'
}
export function esconderArea() {
  area.hidden = true
  area.innerHTML = ''
}

function orderCard() {
  const active = data.orders.filter(isActive)
  if (!active.length) {
    return `<section class="order sem-pedido">
      <div class="order-body">
        <span class="order-label">Nenhum pedido em andamento</span>
        <h2>Que tal criar algo novo hoje?</h2>
        <p>Presentes personalizados, peças em impressão 3D e impressos com a sua cara.</p>
        <div class="actions"><a class="btn white" href="/#catalogo">Explorar a loja ${I.arrow}</a><a class="btn glass" href="/conta/#/pedidos">Pedidos anteriores</a></div>
      </div></section>`
  }
  const o = active[Math.min(orderIndex, active.length - 1)]
  const now = STEPS.findIndex(([s]) => s === o.status)
  const tabs = active.length > 1
    ? `<div class="order-tabs" role="group" aria-label="Pedidos em andamento">${active.map((x, i) =>
      `<button type="button" data-i="${i}" aria-pressed="${x === o}">${esc(x.code)}</button>`).join('')}</div>`
    : '<span></span>'
  const detail = {
    waiting_art: 'Confira a arte que enviamos e aprove para começarmos a produzir.',
    production: 'Suas peças estão sendo produzidas com todo o cuidado.',
    ready: o.delivery_type === 'delivery' ? 'Seu pedido sai para entrega em breve.' : 'Combine a retirada pelo WhatsApp.',
  }[o.status] || 'Acompanhe cada etapa por aqui.'
  return `<section class="order">
    <div class="order-top">${tabs}<div class="thumbs">${o.items.slice(0, 3).map((i) => (i.image ? `<img src="${esc(i.image)}" alt="">` : '')).join('')}</div></div>
    <div class="order-body">
      <span class="order-label">Pedido ${esc(o.code)} · ${itemCount(o)} ${itemCount(o) === 1 ? 'item' : 'itens'} <span class="pill">${esc(orderHeadline(o).replace(/^Seu pedido (está )?/, '').replace(/^./, (c) => c.toUpperCase()))}</span></span>
      <h2>${esc(orderHeadline(o))}</h2>
      <p>${detail}${o.due_date ? ` Previsão: <b>${shortDate(o.due_date)}</b>.` : ''}</p>
      <div class="steps" role="list" aria-label="Andamento do pedido">${STEPS.map(([, label], i) =>
        `<span role="listitem" class="${i < now ? 'done' : i === now ? 'now' : ''}"><i>${i < now ? I.check : ''}</i>${label}</span>`).join('')}</div>
      <div class="actions">
        <a class="btn white" href="/conta/#/pedidos/${esc(o.code)}">Acompanhar pedido ${I.arrow}</a>
        ${o.status === 'waiting_art'
          ? `<a class="btn glass" href="/conta/#/suporte/novo?pedido=${esc(o.code)}">${I.chat}Falar sobre a arte</a>`
          : `<a class="btn glass" href="/conta/#/suporte/novo?pedido=${esc(o.code)}">${I.chat}Tirar dúvida</a>`}
      </div>
    </div>
  </section>`
}

function perksCard() {
  const coupon = [...data.coupons.available].sort((a, b) => Number(Boolean(b.exclusive)) - Number(Boolean(a.exclusive)))[0]
  const v = coupon && couponValue(coupon)
  return `<section class="perks">
    <small>Seus benefícios</small>
    <div class="balance">${CARTEIRA_ATIVA ? `<b>${money(data.wallet.balance_cents)}</b><a href="/conta/#/carteira">na carteira</a>` : `<b>${data.coupons.available.length} ${data.coupons.available.length === 1 ? 'cupom' : 'cupons'}</b><a href="/conta/#/carteira">carteira em breve</a>`}</div>
    ${coupon ? `<div class="ticket"><div class="off">${v.big}<small>${v.small}</small></div>
      <div class="txt"><b>${coupon.exclusive ? 'Cupom só para você' : 'Cupom disponível'}</b><span>${esc(coupon.description)}</span>
      <button class="copy" type="button" data-code="${esc(coupon.code)}">${esc(coupon.code)} ${I.copy}</button></div></div>` : ''}
    <a class="more" href="/conta/#/cupons">Ver ${data.coupons.available.length} ${data.coupons.available.length === 1 ? 'cupom' : 'cupons'} ${I.arrow.replace('<svg', '<svg style="width:14px;height:14px;vertical-align:-2px"')}</a>
  </section>`
}

function inboxCard() {
  const nova = naoLidas(email, montarNotificacoes(data)).find((n) => n.secao === 'suporte')
  const t = nova && data.tickets.find((x) => String(x.id) === nova.ref)
  if (t) {
    const last = [...t.messages].reverse().find((m) => m.from_staff) || t.messages.at(-1)
    return `<a class="inbox alert" href="/conta/#/suporte/${t.id}">
      <div class="inbox-head"><span class="ic">${I.chat}</span><div><small>A equipe respondeu</small><b>${esc(t.subject)}</b></div></div>
      <p class="bubble">${esc(last.body)}</p>
      <span class="link">Ver conversa ${I.arrow}</span></a>`
  }
  return `<a class="inbox" href="/conta/#/suporte/novo">
    <div class="inbox-head"><span class="ic">${I.help}</span><div><small>Suporte</small><b>Precisa de ajuda?</b></div></div>
    <p class="bubble">Fale com a gente sobre prazos, artes, trocas ou pagamentos. Respondemos pela sua conta.</p>
    <span class="link">Abrir chamado ${I.arrow}</span></a>`
}

export function mostrarArea(me, dados) {
  data = dados
  email = me.email
  const active = data.orders.filter(isActive)
  const coupons = data.coupons.available.length
  const summary = [
    active.length ? `${active.length} ${active.length === 1 ? 'pedido em andamento' : 'pedidos em andamento'}` : 'pedidos em andamento',
    coupons ? `${coupons} ${coupons === 1 ? 'cupom' : 'cupons'} para usar` : '',
  ].filter(Boolean).join(active.length ? ' e ' : ', mas tem ')

  area.hidden = false
  area.innerHTML = `
    <div class="hello">
      <div><small>${greeting()}, ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
        <h1>Olá, <em>${esc(firstName(me.name) || 'cliente')}</em>!</h1>
        <p>Você ${active.length ? '' : 'não '}tem ${summary}.</p></div>
      <div class="hello-cta"><a class="btn dark" href="/conta/">${I.panel}Meu painel ${I.arrow}</a></div>
    </div>

    <div class="hero-grid">
      <div id="orderSlot">${orderCard()}</div>
      <div class="side">${perksCard()}${inboxCard()}</div>
    </div>

    <nav class="atalhos" aria-label="Atalhos da conta">
      <a href="/conta/#/pedidos"><span class="ic">${I.box}</span><span><b>Pedidos</b><small>${data.orders.length} no total</small></span></a>
      <a href="/conta/#/favoritos"><span class="ic">${I.heart}</span><span><b>Favoritos</b><small>${data.favorites.length} salvos</small></span></a>
      <a href="/conta/#/carteira"><span class="ic">${I.wallet}</span><span><b>Carteira</b><small>${CARTEIRA_ATIVA ? money(data.wallet.balance_cents) : 'Em breve'}</small></span></a>
      <a href="/conta/#/cupons"><span class="ic">${I.ticket}</span><span><b>Cupons</b><small>${coupons} disponíveis</small></span></a>
      <a href="/conta/#/suporte"><span class="ic">${I.help}</span><span><b>Suporte</b><small>Chamados e dúvidas</small></span></a>
      <a href="/conta/#/enderecos"><span class="ic">${I.pin}</span><span><b>Endereços</b><small>Para entregas</small></span></a>
    </nav>`

  area.querySelectorAll('[data-code]').forEach((b) =>
    b.addEventListener('click', () => copyText(b.dataset.code, `Cupom ${b.dataset.code} copiado! Use ao fazer o pedido.`)))
  wireOrderTabs()
}

function wireOrderTabs() {
  area.querySelectorAll('.order-tabs [data-i]').forEach((b) => b.addEventListener('click', () => {
    orderIndex = Number(b.dataset.i)
    document.getElementById('orderSlot').innerHTML = orderCard()
    wireOrderTabs()
  }))
}
