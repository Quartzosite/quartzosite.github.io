// Painel do cliente (/conta/#/<seção>) — menu lateral fixo e páginas em formato de painel.
import { MODE, api } from './dados.js'
import { formatCpf, isStaff } from '../lib/auth.js'
import {
  CARTEIRA_ATIVA, ICON as I, ORDER_STATUS, PAYMENT_STATUS, STEPS, TICKET_CATEGORIES, TICKET_STATUS, avatar, badge, copyText,
  couponValue, date, dateTime, esc, firstName, greeting, isActive, isDark, itemCount, itemsTotal, MERCADO_LIVRE, money, price,
  orderHeadline, orderTotal, phone, setTheme, shortDate, toast,
} from '../lib/ui.js'
import { contarNaoLidas, marcarLidas, montarNotificacoes, montarSino, naoLidas } from '../lib/notificacoes.js'

const view = document.getElementById('view')
let me = null

// ---------- cache dos dados ----------
const cache = {}
const load = async (key) => (key in cache ? cache[key] : (cache[key] = await api[key]()))
const forget = (...keys) => keys.forEach((k) => delete cache[k])

// ---------- notificações ----------
async function notificacoes() {
  const [orders, coupons, tickets] = await Promise.all([load('orders'), load('coupons'), load('tickets')])
  return montarNotificacoes({ orders, coupons, tickets })
}
/** Abrir a página marca como lido o que ela mostra: a lista de pedidos, um pedido, um chamado ou os cupons. */
async function lerSecao(section, id) {
  const lista = (await notificacoes()).filter((n) => n.secao === section && (section === 'suporte' ? n.ref === id : !id || n.ref === id))
  if (lista.length) marcarLidas(me.email, lista.map((n) => n.id))
}

async function busy(button, label, task) {
  const original = button.innerHTML
  button.disabled = true
  button.textContent = label
  try { return await task() } finally { button.disabled = false; button.innerHTML = original }
}
const formError = (form, message) => {
  const el = form.querySelector('.form-error')
  el.textContent = message || ''
  el.hidden = !message
}

// =====================================================================
// Menu lateral e barra do topo
// =====================================================================
const NAV = [
  ['Geral', [['', 'Visão geral', I.home]]],
  ['Compras', [['pedidos', 'Meus pedidos', I.box], ['favoritos', 'Favoritos', I.heart]]],
  ['Benefícios', [['carteira', 'Carteira', I.wallet], ['cupons', 'Cupons', I.ticket]]],
  ['Ajuda', [['suporte', 'Suporte', I.help]]],
  ['Configurações', [['dados', 'Meus dados', I.user], ['enderecos', 'Endereços', I.pin]]],
]

let sino = null
let atualizarSino = null
const currentSection = () => location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]
async function renderSidebar(section) {
  const counts = contarNaoLidas(me.email, await notificacoes())
  document.getElementById('me').innerHTML = `${avatar(me, 'lg')}<div><b>${esc(me.name || 'Cliente')}</b><small>${esc(me.email)}</small></div>`
  document.getElementById('sideNav').innerHTML = NAV.map(([group, links]) =>
    `<div class="side-group">${group}</div>` + links.map(([key, label, icon]) =>
      `<a href="#/${key}" ${key === section ? 'aria-current="page"' : ''}>${icon}<span>${label}</span>${key === 'carteira' && !CARTEIRA_ATIVA ? '<span class="soon">Em breve</span>' : counts[key] ? `<span class="count" title="Não lidas">${counts[key]}</span>` : ''}</a>`).join('')).join('')
  document.getElementById('sideBottom').innerHTML = `
    <a href="/#inicio">${I.store}Ir para a loja</a>
    <a href="${MERCADO_LIVRE}" target="_blank" rel="noopener"><img class="ml-logo" width="18" height="18" src="/img/mercados/mercado-livre.webp" alt="">Loja no Mercado Livre</a>
    <button type="button" id="tema">${isDark() ? I.sun : I.moon}${isDark() ? 'Tema claro' : 'Tema escuro'}</button>
    <button type="button" id="sair">${I.logout}Sair</button>
    ${MODE === 'teste' ? '<p class="test-note"><b>Modo de teste.</b> Seus dados ficam só neste computador.</p>' : ''}`
  document.getElementById('tema').addEventListener('click', () => { setTheme(isDark() ? 'light' : 'dark'); renderSidebar(section) })
  document.getElementById('sair').addEventListener('click', async () => {
    await api.signOut()
    localStorage.removeItem('quartzo-account')
    location.href = '/'
  })
}

function renderBar({ title, crumbs = [], action = '' }, lista) {
  document.getElementById('pageTitle').textContent = title
  document.getElementById('crumbs').innerHTML = ['<a href="#/">Minha conta</a>', ...crumbs].join(' <span>›</span> ')
  document.getElementById('barActions').innerHTML = `
    ${action}
    `
  // O sino é um só: muda de página junto com a barra.
  if (!sino) {
    sino = document.createElement('div')
    atualizarSino = montarSino(sino, me.email, lista, () => renderSidebar(currentSection()))
  } else atualizarSino(lista)
  document.getElementById('barActions').append(sino)
  document.title = `${title} | Quartzo Gráfica & Studio`
}

// Menu no celular
const sidebar = document.getElementById('sidebar')
const veil = document.getElementById('veil')
function setMenu(open) {
  sidebar.classList.toggle('open', open)
  veil.hidden = !open
  document.getElementById('abrirMenu').setAttribute('aria-expanded', String(open))
}
document.getElementById('abrirMenu').innerHTML = I.menu
document.getElementById('fecharMenu').innerHTML = I.close
document.getElementById('abrirMenu').addEventListener('click', () => setMenu(true))
document.getElementById('fecharMenu').addEventListener('click', () => setMenu(false))
veil.addEventListener('click', () => setMenu(false))

// =====================================================================
// Peças reutilizadas
// =====================================================================
function stepper(o, light = false) {
  if (o.status === 'cancelled') return '<p class="cancel-note">Este pedido foi cancelado.</p>'
  const now = STEPS.findIndex(([s]) => s === o.status)
  return `<div class="stepper ${light ? 'light' : ''}" role="list" aria-label="Andamento do pedido">${STEPS.map(([, label], i) => {
    const cls = i < now || o.status === 'delivered' ? 'done' : i === now ? 'now' : ''
    return `<span role="listitem" class="${cls}"><i>${cls === 'done' ? I.check : ''}</i>${label}</span>`
  }).join('')}</div>`
}

function orderRows(list) {
  return `<table class="table"><thead><tr><th>Pedido</th><th>Data</th><th>Status</th><th class="hide-sm">Pagamento</th><th class="num">Total</th></tr></thead>
    <tbody>${list.map((o) => `<tr data-href="#/pedidos/${esc(o.code)}">
      <td><div class="cell-order"><span class="mini-thumbs">${o.items.slice(0, 3).map((i) => (i.image ? `<img src="${esc(i.image)}" alt="">` : '')).join('')}</span>
        <div><b>${esc(o.code)}</b><small>${esc(o.items.map((i) => i.product_name).join(', '))}</small></div></div></td>
      <td class="hide-sm">${date(o.created_at)}</td>
      <td>${badge(ORDER_STATUS[o.status])}</td>
      <td class="hide-sm">${badge(PAYMENT_STATUS[o.payment])}</td>
      <td class="num">${money(orderTotal(o))}</td></tr>`).join('')}</tbody></table>`
}
function wireRows() {
  view.querySelectorAll('tr[data-href]').forEach((tr) => tr.addEventListener('click', () => { location.hash = tr.dataset.href }))
}

function couponCard(c, state = 'available') {
  const v = couponValue(c)
  return `<div class="coupon k-${c.kind} ${state !== 'available' ? 'off' : ''}">
    <div class="value">${v.big}<small>${v.small}</small></div>
    <div class="info">${c.exclusive && state === 'available' ? '<span class="badge pink tag">Só para você</span>' : ''}
      <code>${esc(c.code)}</code><p>${esc(c.description)}</p>
      <small>${c.min_order_cents ? `Pedido mínimo ${money(c.min_order_cents)} · ` : ''}${state === 'used'
        ? `Usado em ${date(c.used_at)}${c.used_order ? ` (${esc(c.used_order)})` : ''}`
        : c.expires_at ? `${state === 'expired' ? 'Expirou em' : 'Válido até'} ${date(c.expires_at)}` : 'Sem validade'}</small>
      ${state === 'available' ? `<button class="btn sm mt" type="button" data-copy="${esc(c.code)}">${I.copy}Copiar código</button>` : ''}
    </div></div>`
}
function wireCopy() {
  view.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () =>
    copyText(b.dataset.copy, `Cupom ${b.dataset.copy} copiado! Use ao fazer o pedido.`)))
}

// =====================================================================
// Visão geral
// =====================================================================
async function pageHome() {
  const [orders, wallet, coupons, favorites, tickets] = await Promise.all([
    load('orders'), load('wallet'), load('coupons'), load('favorites'), load('tickets'),
  ])
  const active = orders.filter(isActive)
  const o = active[0]

  // Atividade recente: pedidos, carteira e suporte juntos, do mais novo para o mais antigo.
  const feed = [
    ...orders.flatMap((x) => (x.events || []).map((e) => ({ at: e.at, text: `${x.code}: ${e.text}`, icon: I.box, color: 'blue', href: `#/pedidos/${x.code}` }))),
    ...(CARTEIRA_ATIVA ? wallet.transactions : []).map((t) => ({ at: t.created_at, text: `${t.amount_cents > 0 ? '+' : '−'} ${money(Math.abs(t.amount_cents))} · ${t.description}`, icon: I.wallet, color: 'green', href: '#/carteira' })),
    ...tickets.flatMap((t) => t.messages.filter((m) => m.from_staff).map((m) => ({ at: m.created_at, text: `Suporte respondeu: ${t.subject}`, icon: I.chat, color: 'pink', href: `#/suporte/${t.id}` }))),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7)

  view.innerHTML = `
    <div class="grid cols-4">
      <a class="kpi" href="#/pedidos"><span class="top">Em andamento<span class="ic">${I.box}</span></span><b>${active.length}</b><small>${orders.length} pedidos no total</small></a>
      <a class="kpi" href="#/carteira"><span class="top">Carteira<span class="ic">${I.wallet}</span></span><b>${CARTEIRA_ATIVA ? money(wallet.balance_cents) : 'Em breve'}</b><small>${CARTEIRA_ATIVA ? 'Saldo para usar' : 'Créditos e cashback'}</small></a>
      <a class="kpi" href="#/favoritos"><span class="top">Favoritos<span class="ic">${I.heart}</span></span><b>${favorites.length}</b><small>Produtos salvos</small></a>
      <a class="kpi" href="#/cupons"><span class="top">Cupons<span class="ic">${I.ticket}</span></span><b>${coupons.available.length}</b><small>Disponíveis agora</small></a>
    </div>
    <div class="grid split mt">
      <div class="stack">
        ${o ? `<section class="spot">
          <div><small>Pedido ${esc(o.code)} · ${itemCount(o)} ${itemCount(o) === 1 ? 'item' : 'itens'}</small>
            <h2>${esc(orderHeadline(o))}</h2>
            <p>${o.due_date ? `Previsão: <b>${shortDate(o.due_date)}</b> · ` : ''}${o.delivery_type === 'delivery' ? 'Entrega no seu endereço' : 'Retirada combinada pelo WhatsApp'}</p></div>
          <div class="thumbs">${o.items.slice(0, 3).map((i) => (i.image ? `<img src="${esc(i.image)}" alt="">` : '')).join('')}</div>
          ${stepper(o)}
          <div class="actions"><a class="btn" href="#/pedidos/${esc(o.code)}">Ver detalhes ${I.arrow}</a>
            <a class="btn ghost" href="#/suporte/novo?pedido=${esc(o.code)}">${I.chat}Falar sobre o pedido</a></div>
        </section>` : `<section class="card"><div class="empty"><b>Nenhum pedido em andamento</b>Que tal criar algo novo?<br><a class="btn primary" href="/#catalogo">Ver produtos</a></div></section>`}
        <section class="card">
          <div class="card-head"><div><h2>Pedidos recentes</h2><p>Toque em um pedido para ver os detalhes.</p></div><a href="#/pedidos">Ver todos ${I.arrow}</a></div>
          ${orders.length ? orderRows(orders.slice(0, 4)) : '<p class="muted">Você ainda não fez pedidos.</p>'}
        </section>
      </div>
      <div class="stack">
        <section class="card">
          <div class="card-head"><h2>Atividade recente</h2></div>
          ${feed.length ? `<ul class="feed">${feed.map((f) => `<li><span class="ic ${f.color}">${f.icon}</span><a href="${f.href}"><b>${esc(f.text)}</b><small>${dateTime(f.at)}</small></a></li>`).join('')}</ul>` : '<p class="muted">Nada por aqui ainda.</p>'}
        </section>
        <section class="card">
          <div class="card-head"><h2>Cupons para usar</h2><a href="#/cupons">Todos ${I.arrow}</a></div>
          <div class="stack" style="gap:12px">${coupons.available.slice(0, 2).map((c) => couponCard(c)).join('') || '<p class="muted">Nenhum cupom disponível.</p>'}</div>
        </section>
      </div>
    </div>`
  wireRows()
  wireCopy()
  return { title: `${greeting()}, ${firstName(me.name) || 'cliente'}!`, crumbs: [], action: '<a class="btn primary" href="/#catalogo">Continuar comprando</a>' }
}

// =====================================================================
// Pedidos
// =====================================================================
let orderFilter = 'todos'
let orderSearch = ''
async function pageOrders() {
  const orders = await load('orders')
  const filters = { todos: ['Todos', () => true], andamento: ['Em andamento', isActive], entregues: ['Entregues', (o) => o.status === 'delivered'], cancelados: ['Cancelados', (o) => o.status === 'cancelled'] }
  const draw = () => {
    const q = orderSearch.trim().toLowerCase()
    const list = orders.filter(filters[orderFilter][1])
      .filter((o) => !q || o.code.toLowerCase().includes(q) || o.items.some((i) => i.product_name.toLowerCase().includes(q)))
    view.querySelector('#lista').innerHTML = list.length ? orderRows(list) : '<div class="empty"><b>Nenhum pedido encontrado</b>Troque o filtro ou a busca.</div>'
    wireRows()
  }
  view.innerHTML = `
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Filtrar pedidos">${Object.entries(filters).map(([k, [label, fn]]) =>
        `<button type="button" data-f="${k}" aria-pressed="${k === orderFilter}">${label} · ${orders.filter(fn).length}</button>`).join('')}</div>
      <label class="search">${I.search}<input id="busca" placeholder="Buscar por pedido ou produto" value="${esc(orderSearch)}" aria-label="Buscar pedidos"></label>
    </div>
    <section class="card" id="lista"></section>`
  draw()
  view.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
    orderFilter = b.dataset.f
    view.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    draw()
  }))
  view.querySelector('#busca').addEventListener('input', (e) => { orderSearch = e.target.value; draw() })
  return { title: 'Meus pedidos', crumbs: ['Meus pedidos'], action: '<a class="btn primary" href="/#catalogo">Novo pedido</a>' }
}

/** Compra cadastrada pela equipe e vinculada à conta. */
const ORIGEM = { whatsapp: 'Combinado pelo WhatsApp', instagram: 'Combinado pelo Instagram', manual: 'Combinado na loja' }
async function pageOrder(code) {
  const o = (await load('orders')).find((x) => x.code === code)
  if (!o) return notFound('Pedido não encontrado.')
  const a = o.delivery_address
  const due = orderTotal(o) - (o.paid_cents || 0)
  view.innerHTML = `
    <section class="card">
      <div class="card-head"><div><h2>${esc(orderHeadline(o))}</h2><p>Feito em ${date(o.created_at, { day: '2-digit', month: 'long', year: 'numeric' })}${ORIGEM[o.source] ? ` · ${ORIGEM[o.source]}` : ''}</p></div>
        <div class="actions">${badge(ORDER_STATUS[o.status])}${badge(PAYMENT_STATUS[o.payment])}</div></div>
      ${stepper(o, true)}
    </section>
    <div class="grid split mt">
      <div class="stack">
        <section class="card"><div class="card-head"><h2>Itens do pedido</h2><span class="muted">${itemCount(o)} ${itemCount(o) === 1 ? 'item' : 'itens'}</span></div>
          <div class="items">${o.items.map((i) => `<div class="item">${i.image ? `<img src="${esc(i.image)}" alt="">` : '<img alt="">'}
            <div><b>${esc(i.product_name)}</b>
              <small>${i.qty} × ${money(i.unit_price_cents)}${i.unit === 'lote' ? ' (lote)' : ''}${i.color ? ` · <span class="swatch" style="background:${esc(i.color)}"></span>cor` : ''}</small>
              ${i.custom_text ? `<small>Texto: “${esc(i.custom_text)}”${i.font ? ` · fonte ${esc(i.font)}` : ''}</small>` : ''}
              ${i.notes ? `<small>Obs.: ${esc(i.notes)}</small>` : ''}</div>
            <b>${money(i.qty * i.unit_price_cents)}</b></div>`).join('')}</div></section>
        <section class="card"><div class="card-head"><h2>Histórico</h2></div>
          <ol class="timeline">${(o.events || []).map((e) => `<li><div>${esc(e.text)}<small>${dateTime(e.at)}</small></div></li>`).join('')}</ol></section>
      </div>
      <div class="stack">
        <section class="card"><div class="card-head"><h2>Resumo</h2></div>
          <div class="sum">
            <div><span>Produtos</span><span>${money(itemsTotal(o))}</span></div>
            <div><span>Frete</span><span>${o.shipping_cents ? money(o.shipping_cents) : 'Grátis'}</span></div>
            ${o.discount_cents ? `<div><span>Desconto${o.coupon_code ? ` (${esc(o.coupon_code)})` : ''}</span><span>− ${money(o.discount_cents)}</span></div>` : ''}
            ${o.wallet_cents ? `<div><span>Saldo da carteira</span><span>− ${money(o.wallet_cents)}</span></div>` : ''}
            <div class="total"><span>Total</span><span>${money(orderTotal(o))}</span></div>
            ${o.simulado && o.payment === 'pending' && isActive(o) ? `<a class="btn primary" style="margin-top:12px;width:100%" href="/#/finalizar/${esc(o.code)}">Pagar agora (simulado)</a>` : ''}
            ${ORIGEM[o.source] && ['pending', 'partial'].includes(o.payment) && isActive(o) ? '<p class="muted" style="margin:12px 0 0">O pagamento é combinado direto com a equipe.</p>' : ''}
            ${o.payment === 'partial' ? `<div><span>Já pago</span><span>${money(o.paid_cents)}</span></div><div class="due"><b>Falta pagar</b><b>${money(due)}</b></div>` : ''}
          </div></section>
        <section class="card"><div class="card-head"><h2>${o.delivery_type === 'delivery' ? 'Entrega' : 'Retirada'}</h2></div>
          ${o.delivery_type === 'delivery' && a
            ? `<p style="margin:0">${esc(a.street)}, ${esc(a.number)}${a.complement ? ` – ${esc(a.complement)}` : ''}<br>${esc(a.district)} · ${esc(a.city)}/${esc(a.state)}${o.shipping_method ? `<br><span class="muted">Frete: ${esc(o.shipping_method)}</span>` : ''}</p>`
            : '<p class="muted" style="margin:0">Retirada combinada pelo WhatsApp quando o pedido ficar pronto.</p>'}
          ${o.tracking_code ? `<p style="margin:12px 0 0">Rastreio: <b>${esc(o.tracking_code)}</b> · <a class="link" target="_blank" rel="noopener" href="https://rastreamento.correios.com.br/app/index.php?objetos=${encodeURIComponent(o.tracking_code)}">rastrear</a></p>` : ''}
          ${isActive(o) && o.due_date ? `<p class="muted" style="margin:12px 0 0">Previsão: ${date(o.due_date, { day: '2-digit', month: 'long' })}</p>` : ''}
        </section>
        <section class="card"><div class="card-head"><h2>Precisa de algo?</h2></div>
          <p class="muted" style="margin:0 0 12px">Mudança de arte, prazo ou pagamento: fale com a equipe sobre este pedido.</p>
          <a class="btn" href="#/suporte/novo?pedido=${esc(o.code)}">${I.chat}Abrir chamado</a></section>
      </div>
    </div>`
  return { title: `Pedido ${o.code}`, crumbs: ['<a href="#/pedidos">Meus pedidos</a>', esc(o.code)], action: `<a class="btn" href="#/suporte/novo?pedido=${esc(o.code)}">${I.chat}Falar sobre este pedido</a>` }
}

// =====================================================================
// Favoritos
// =====================================================================
async function pageFavorites() {
  const list = await load('favorites')
  view.innerHTML = list.length ? `<div class="products">${list.map((p) => `
    <div class="product"><a href="${esc(p.href)}"><img src="${esc(p.image)}" alt=""></a>
      <button class="heart" type="button" data-id="${p.id}" aria-label="Remover ${esc(p.name)} dos favoritos">${I.heart}</button>
      <div class="body"><small>${esc(p.category)}${p.stock ? ` · ${esc(p.stock)}` : ''}</small><b>${esc(p.name)}</b>
        <div class="foot"><span class="price">${price(p)}</span><a class="btn sm" href="${esc(p.href)}">Ver</a></div></div></div>`).join('')}</div>`
    : '<div class="empty"><b>Nenhum favorito ainda</b>Toque no ♥ dos produtos da loja para salvar aqui.<br><a class="btn primary" href="/#catalogo">Explorar produtos</a></div>'
  view.querySelectorAll('.heart').forEach((b) => b.addEventListener('click', async () => {
    await api.removeFavorite(Number(b.dataset.id))
    forget('favorites')
    toast('Removido dos favoritos.')
    route()
  }))
  return { title: 'Favoritos', crumbs: ['Favoritos'], action: '<a class="btn" href="/#catalogo">Explorar a loja</a>' }
}

// =====================================================================
// Carteira
// =====================================================================
async function pageWallet() {
  if (!CARTEIRA_ATIVA) {
    view.innerHTML = `
      <div class="grid split">
        <section class="wallet-hero"><div><small>Carteira Quartzo</small><b>Disponível em breve</b></div>
          <p>Aqui você vai juntar créditos de trocas, devoluções e cashback para usar nos seus pedidos.</p></section>
        <section class="card"><div class="card-head"><h2>Como vai funcionar</h2></div>
          <ol class="how">
            <li><div><b>Receba créditos</b><small>De trocas, devoluções e cashback.</small></div></li>
            <li><div><b>Acompanhe o saldo</b><small>Com todas as entradas e usos nesta página.</small></div></li>
            <li><div><b>Use no próximo pedido</b><small>O valor é descontado do total.</small></div></li>
          </ol></section>
      </div>
      <div class="empty mt"><b>Enquanto isso, aproveite seus cupons</b>Eles já valem nos seus pedidos.<br><a class="btn primary" href="#/cupons">Ver meus cupons</a></div>`
    return { title: 'Carteira', crumbs: ['Carteira'] }
  }
  const w = await load('wallet')
  const labels = { credito: 'Crédito', cashback: 'Cashback', estorno: 'Devolução', uso: 'Usado em pedido', ajuste: 'Ajuste' }
  view.innerHTML = `
    <div class="grid split">
      <section class="wallet-hero"><div><small>Saldo disponível</small><b>${money(w.balance_cents)}</b></div>
        <p>Créditos de trocas, devoluções e cashback. Use em qualquer pedido.</p></section>
      <section class="card"><div class="card-head"><h2>Como usar</h2></div>
        <ol class="how">
          <li><div><b>Escolha seus produtos</b><small>Monte o pedido na loja normalmente.</small></div></li>
          <li><div><b>Avise que quer usar o saldo</b><small>Na confirmação pelo WhatsApp ou no chamado.</small></div></li>
          <li><div><b>Pronto!</b><small>O valor é descontado do total do pedido.</small></div></li>
        </ol></section>
    </div>
    <section class="card mt"><div class="card-head"><div><h2>Movimentações</h2><p>Entradas e usos do seu saldo.</p></div></div>
      ${w.transactions.length ? `<table class="table"><thead><tr><th>Descrição</th><th class="hide-sm">Tipo</th><th class="hide-sm">Data</th><th class="num">Valor</th></tr></thead><tbody>
        ${w.transactions.map((t) => `<tr style="cursor:default"><td><div class="cell-order"><span class="tx-ic ${t.amount_cents < 0 ? 'out' : ''}">${t.amount_cents < 0 ? I.arrowOut : I.arrowIn}</span><div><b>${esc(t.description)}</b><small>${date(t.created_at)}</small></div></div></td>
          <td class="hide-sm">${labels[t.kind] || t.kind}</td><td class="hide-sm">${date(t.created_at)}</td>
          <td class="num ${t.amount_cents < 0 ? 'amount-out' : 'amount-in'}">${t.amount_cents < 0 ? '− ' : '+ '}${money(Math.abs(t.amount_cents))}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">Nenhuma movimentação ainda.</p>'}
    </section>`
  return { title: 'Carteira', crumbs: ['Carteira'] }
}

// =====================================================================
// Cupons
// =====================================================================
let couponTab = 'available'
async function pageCoupons() {
  const c = await load('coupons')
  const tabs = { available: 'Disponíveis', used: 'Usados', expired: 'Expirados' }
  view.innerHTML = `
    <section class="card"><div class="card-head"><div><h2>Tem um código?</h2><p>Adicione cupons que você recebeu por WhatsApp, Instagram ou e-mail.</p></div></div>
      <form class="redeem" id="redeem"><input name="code" maxlength="30" placeholder="DIGITE O CÓDIGO" aria-label="Código do cupom" autocomplete="off"><button class="btn primary">Adicionar cupom</button></form></section>
    <div class="toolbar mt"><div class="seg" role="group" aria-label="Filtrar cupons">${Object.entries(tabs).map(([k, l]) =>
      `<button type="button" data-t="${k}" aria-pressed="${k === couponTab}">${l} · ${c[k].length}</button>`).join('')}</div></div>
    ${c[couponTab].length ? `<div class="coupons">${c[couponTab].map((x) => couponCard(x, couponTab)).join('')}</div>`
      : `<div class="empty"><b>Nenhum cupom ${tabs[couponTab].toLowerCase()}</b>Cupons novos aparecem aqui.</div>`}`
  wireCopy()
  view.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { couponTab = b.dataset.t; route() }))
  const form = view.querySelector('#redeem')
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!form.code.value.trim()) return form.code.focus()
    try {
      await busy(e.submitter, 'Adicionando…', () => api.addCoupon(form.code.value))
      forget('coupons')
      couponTab = 'available'
      toast('Cupom adicionado!')
      route()
    } catch (err) { toast(err.message) }
  })
  return { title: 'Cupons', crumbs: ['Cupons'] }
}

// =====================================================================
// Suporte (caixa de entrada)
// =====================================================================
// Painel › Configurações › Contato.
const INSTA = window.LOJA_PAINEL?.instagram || 'quartzostudio_3d'
const FAQ = [
  ['Qual o prazo de produção?', 'Itens de pronta entrega saem em até 2 dias úteis. Itens sob encomenda têm o prazo informado na confirmação, contado a partir da aprovação da arte e do pagamento.'],
  ['Posso mudar a personalização depois de pedir?', 'Pode, enquanto o pedido estiver em “Aguardando arte” ou “Aprovado”. Abra um chamado sobre o pedido.'],
  ['Como funciona a troca?', 'Se o produto chegar com defeito ou diferente do aprovado, refazemos, trocamos ou devolvemos o valor. Veja os Termos de uso.'],
  ...(CARTEIRA_ATIVA ? [['Como uso o saldo da carteira?', 'Avise ao confirmar o pedido que quer usar o saldo: ele é descontado do total.']] : []),
]

async function pageSupport(id, params) {
  const [tickets, orders] = await Promise.all([load('tickets'), load('orders')])
  const novos = new Set(naoLidas(me.email, await notificacoes()).filter((n) => n.secao === 'suporte').map((n) => n.ref))
  const current = id && id !== 'novo' ? tickets.find((t) => String(t.id) === id) : null
  const novo = id === 'novo'
  const pre = params.get('pedido') || ''

  const list = `<div class="inbox-list">
    <header><b>Chamados</b><a class="btn sm primary" href="#/suporte/novo">${I.plus}Novo</a></header>
    <div class="threads">${tickets.length ? tickets.map((t) => {
      const last = t.messages.at(-1)
      return `<a class="thread-row ${novos.has(String(t.id)) ? 'nova' : ''}" href="#/suporte/${t.id}" ${current && current.id === t.id ? 'aria-current="page"' : ''}>
        <b>${esc(t.subject)}</b><span class="when">${shortDate(t.updated_at)}</span>
        <small>${badge(TICKET_STATUS[t.status])} ${esc(last ? (last.from_staff ? 'Equipe: ' : 'Você: ') + last.body : '')}</small></a>`
    }).join('') : '<p class="muted" style="padding:18px">Nenhum chamado ainda.</p>'}</div>
    <div class="channels">
      <small>Prefere conversar por aqui?</small>
      <a class="canal insta" href="https://ig.me/m/${esc(INSTA)}" target="_blank" rel="noopener"><span>${I.insta}</span><span><b>Instagram</b><small>@${esc(INSTA)}</small></span>${I.arrow}</a>
      <a class="canal whats" href="/?whatsapp=1#inicio"><span>${I.whats}</span><span><b>WhatsApp</b><small>Fale com a equipe</small></span>${I.arrow}</a>
    </div></div>`

  let conv
  if (novo) {
    conv = `<div class="conv"><header><div><h2>Novo chamado</h2><small>Respondemos por aqui, normalmente no mesmo dia útil.</small></div></header>
      <div class="messages"><form class="form card" id="ticketForm" novalidate>
        <div class="row">
          <label class="field">Assunto<select name="category">${Object.entries(TICKET_CATEGORIES).map(([k, l]) =>
            `<option value="${k}" ${pre && k === 'pedido' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field">Pedido (opcional)<select name="order"><option value="">Nenhum</option>${orders.map((o) =>
            `<option value="${esc(o.code)}" data-id="${o.id}" ${o.code === pre ? 'selected' : ''}>${esc(o.code)} · ${date(o.created_at)}</option>`).join('')}</select></label>
        </div>
        <label class="field">Título<input name="subject" maxlength="120" placeholder="Ex.: Quero mudar a cor do produto"></label>
        <label class="field">Mensagem<textarea name="body" maxlength="4000" placeholder="Conte os detalhes"></textarea></label>
        <p class="form-error" hidden></p>
        <div class="actions"><button class="btn primary">${I.chat}Enviar chamado</button><a class="btn" href="#/suporte">Cancelar</a></div>
      </form></div></div>`
  } else if (current) {
    conv = `<div class="conv">
      <header><div><h2>${esc(current.subject)}</h2><small>${esc(current.code)} · ${TICKET_CATEGORIES[current.category] || ''}${current.order_code ? ` · <a class="link" href="#/pedidos/${esc(current.order_code)}">${esc(current.order_code)}</a>` : ''}</small></div>
        <div class="actions">${badge(TICKET_STATUS[current.status])}${current.status !== 'closed' ? '<button class="btn sm" type="button" id="fechar">Encerrar</button>' : ''}</div></header>
      <div class="messages" id="msgs">${current.messages.map((m) => `<div class="msg ${m.from_staff ? 'staff' : 'me'}">${m.from_staff ? '<span class="who">Equipe Quartzo</span>' : ''}${esc(m.body).replace(/\n/g, '<br>')}<small>${dateTime(m.created_at)}</small></div>`).join('')}</div>
      ${current.status !== 'closed'
        ? `<form class="composer" id="reply"><textarea name="body" maxlength="4000" placeholder="Escreva sua mensagem" aria-label="Mensagem"></textarea><button class="btn primary">Enviar</button></form>`
        : '<p class="muted" style="padding:14px 22px;margin:0;border-top:1px solid var(--line)">Chamado encerrado. Se precisar, abra um novo.</p>'}
    </div>`
  } else {
    conv = `<div class="conv"><div class="conv-empty">
      <span class="big">${I.chat}</span><b style="color:var(--ink);font-size:17px">Como podemos ajudar?</b>
      <span>Escolha um chamado ao lado ou abra um novo.</span>
      <div><a class="btn primary" href="#/suporte/novo">${I.plus}Abrir chamado</a></div>
      <div class="card faq" style="text-align:left;margin-top:18px;max-width:560px">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
    </div></div>`
  }
  view.innerHTML = `<div class="inbox ${current || novo ? 'has-thread' : ''}">${list}${conv}</div>`

  const msgs = view.querySelector('#msgs')
  if (msgs) msgs.scrollTop = msgs.scrollHeight
  view.querySelector('#reply')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const body = e.target.body.value.trim()
    if (!body) return e.target.body.focus()
    await busy(e.submitter, 'Enviando…', () => api.replyTicket(current.id, body))
    forget('tickets')
    route()
  })
  view.querySelector('#fechar')?.addEventListener('click', async () => {
    await api.closeTicket(current.id)
    forget('tickets')
    toast('Chamado encerrado.')
    route()
  })
  const form = view.querySelector('#ticketForm')
  form?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const subject = form.subject.value.trim()
    const body = form.body.value.trim()
    if (subject.length < 3 || !body) return formError(form, 'Preencha o título e a mensagem.')
    const option = form.order.selectedOptions[0]
    try {
      const newId = await busy(e.submitter, 'Enviando…', () => api.openTicket({
        category: form.category.value, subject, body, order_code: form.order.value, order_id: option?.dataset.id ? Number(option.dataset.id) : null,
      }))
      forget('tickets')
      toast('Chamado aberto! Avisaremos quando a equipe responder.')
      location.hash = `#/suporte/${newId}`
    } catch (err) { formError(form, err.message) }
  })
  const back = current || novo ? '<a class="btn only-mobile" href="#/suporte" style="width:auto;padding:0 12px">Chamados</a>' : ''
  return { title: novo ? 'Novo chamado' : current ? current.subject : 'Suporte', crumbs: current || novo ? ['<a href="#/suporte">Suporte</a>', novo ? 'Novo' : esc(current.code)] : ['Suporte'], action: `${back}<a class="btn primary ${back ? 'hide-mobile' : ''}" href="#/suporte/novo">${I.plus}Novo chamado</a>` }
}

// =====================================================================
// Meus dados
// =====================================================================
async function pageProfile() {
  view.innerHTML = `<section class="card settings">
    <div class="setting"><div><h2>Dados pessoais</h2><p>Como aparecem nos seus pedidos e na nota fiscal.</p></div>
      <form class="form" id="perfil" novalidate>
        <div class="row"><label class="field">Nome completo<input name="name" maxlength="80" value="${esc(me.name)}"></label>
          <label class="field">CPF<input value="${me.cpf ? esc(formatCpf(me.cpf)) : ''}" readonly><small>Para corrigir, abra um chamado.</small></label></div>
        <div class="row"><label class="field">E-mail<input value="${esc(me.email)}" readonly><small>Para trocar o e-mail, abra um chamado.</small></label>
          <label class="field">WhatsApp<input name="phone" inputmode="tel" value="${esc(phone(me.phone))}" placeholder="(31) 99999-9999"></label></div>
        <label class="check"><input type="checkbox" name="news" ${me.marketing_opt_in ? 'checked' : ''}>Quero receber promoções e novidades por e-mail</label>
        <p class="form-error" hidden></p>
        <div class="actions"><button class="btn primary">Salvar alterações</button></div>
      </form></div>
    <div class="setting"><div><h2>Senha</h2><p>Entrou com o Google? Crie uma senha para entrar também com e-mail ou CPF.</p></div>
      <form class="form" id="senha" novalidate>
        <div class="row"><label class="field">Nova senha<input name="pw" type="password" autocomplete="new-password"></label>
          <label class="field">Repita a nova senha<input name="pw2" type="password" autocomplete="new-password"></label></div>
        <p class="form-error" hidden></p>
        <div class="actions"><button class="btn">Alterar senha</button></div>
      </form></div>
    <div class="setting"><div><h2>Privacidade</h2><p>Seus dados, do seu jeito.</p></div>
      <div><p style="margin:0 0 12px">Veja como cuidamos dos seus dados na <a class="link" href="/privacidade/">Política de privacidade</a>.</p>
        <div class="actions"><a class="btn" href="#/suporte/novo">Baixar meus dados</a><a class="btn danger" href="#/suporte/novo">Excluir minha conta</a></div></div></div>
  </section>`

  const perfil = view.querySelector('#perfil')
  perfil.phone.addEventListener('input', (e) => { e.target.value = phone(e.target.value.replace(/\D/g, '').slice(0, 11)) })
  perfil.addEventListener('submit', async (e) => {
    e.preventDefault()
    const digits = perfil.phone.value.replace(/\D/g, '')
    if (perfil.name.value.trim().split(/\s+/).length < 2) return formError(perfil, 'Digite nome e sobrenome.')
    if (digits.length < 10) return formError(perfil, 'Digite o WhatsApp com DDD.')
    formError(perfil, '')
    try {
      me = await busy(e.submitter, 'Salvando…', () => api.saveProfile({
        name: perfil.name.value.trim().replace(/\s+/g, ' '), phone: `55${digits}`, marketing_opt_in: perfil.news.checked,
      }))
      toast('Dados salvos!')
      route()
    } catch (err) { formError(perfil, err.message) }
  })
  const senha = view.querySelector('#senha')
  senha.addEventListener('submit', async (e) => {
    e.preventDefault()
    const pw = senha.pw.value
    if (pw.length < 8 || !/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return formError(senha, 'Use pelo menos 8 caracteres, com letras e números.')
    if (pw !== senha.pw2.value) return formError(senha, 'As senhas não são iguais.')
    formError(senha, '')
    try {
      await busy(e.submitter, 'Salvando…', () => api.changePassword(pw))
      senha.reset()
      toast('Senha alterada!')
    } catch (err) { formError(senha, err.message) }
  })
  return { title: 'Meus dados', crumbs: ['Meus dados'] }
}

// =====================================================================
// Endereços
// =====================================================================
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
const cep = (z = '') => z.replace(/^(\d{5})(\d{3})$/, '$1-$2')

async function pageAddresses(editId) {
  const list = await load('addresses')
  const editing = editId === 'novo' ? { label: 'Casa', recipient: me.name, state: 'MG' } : list.find((a) => String(a.id) === editId)
  if (editing) {
    view.innerHTML = `<section class="card settings"><div class="setting">
      <div><h2>${editing.id ? 'Editar endereço' : 'Novo endereço'}</h2><p>Usado quando o pedido for enviado.</p></div>
      <form class="form" id="endereco" novalidate>
        <div class="row"><label class="field">Nome do endereço<input name="label" maxlength="30" value="${esc(editing.label || '')}" placeholder="Casa, Trabalho…"></label>
          <label class="field">Quem recebe<input name="recipient" maxlength="80" value="${esc(editing.recipient || '')}"></label></div>
        <div class="row r3"><label class="field">CEP<input name="zip" inputmode="numeric" maxlength="9" value="${esc(cep(editing.zip))}" placeholder="00000-000"></label>
          <label class="field">Rua<input name="street" maxlength="120" value="${esc(editing.street || '')}"></label>
          <label class="field">Número<input name="number" maxlength="10" value="${esc(editing.number || '')}"></label></div>
        <div class="row"><label class="field">Complemento<input name="complement" maxlength="60" value="${esc(editing.complement || '')}"></label>
          <label class="field">Bairro<input name="district" maxlength="60" value="${esc(editing.district || '')}"></label></div>
        <div class="row"><label class="field">Cidade<input name="city" maxlength="60" value="${esc(editing.city || '')}"></label>
          <label class="field">Estado<select name="state">${UFS.map((u) => `<option ${u === editing.state ? 'selected' : ''}>${u}</option>`).join('')}</select></label></div>
        <label class="check"><input type="checkbox" name="is_default" ${editing.is_default || !list.length ? 'checked' : ''}>Usar como endereço principal</label>
        <p class="form-error" hidden></p>
        <div class="actions"><button class="btn primary">Salvar endereço</button><a class="btn" href="#/enderecos">Cancelar</a></div>
      </form></div></section>`
    const form = view.querySelector('#endereco')
    form.zip.addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2') })
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const f = Object.fromEntries(new FormData(form))
      const zip = f.zip.replace(/\D/g, '')
      if (zip.length !== 8 || !f.street.trim() || !f.number.trim() || !f.city.trim()) return formError(form, 'Preencha CEP, rua, número e cidade.')
      try {
        await busy(e.submitter, 'Salvando…', () => api.saveAddress({
          ...(editing.id ? { id: editing.id } : {}),
          label: f.label.trim() || 'Endereço', recipient: f.recipient.trim(), zip, street: f.street.trim(), number: f.number.trim(),
          complement: f.complement.trim(), district: f.district.trim(), city: f.city.trim(), state: f.state, is_default: form.is_default.checked,
        }))
        forget('addresses')
        toast('Endereço salvo!')
        location.hash = '#/enderecos'
      } catch (err) { formError(form, err.message) }
    })
    return { title: editing.id ? 'Editar endereço' : 'Novo endereço', crumbs: ['<a href="#/enderecos">Endereços</a>', editing.id ? 'Editar' : 'Novo'] }
  }

  view.innerHTML = `<div class="grid cols-3">${list.map((a) => `
    <div class="address ${a.is_default ? 'main' : ''}">
      <header><span class="ic">${I.pin}</span><b>${esc(a.label)}</b>${a.is_default ? '<span class="badge green" style="margin-left:auto">Principal</span>' : ''}</header>
      <p>${esc(a.street)}, ${esc(a.number)}${a.complement ? ` – ${esc(a.complement)}` : ''}<br>${esc(a.district)} · ${esc(a.city)}/${esc(a.state)}<br>CEP ${esc(cep(a.zip))}${a.recipient ? `<br>Recebe: ${esc(a.recipient)}` : ''}</p>
      <div class="actions"><a class="btn sm" href="#/enderecos/${a.id}">Editar</a><button class="btn sm danger" type="button" data-del="${a.id}">Excluir</button></div>
    </div>`).join('')}
    <a class="add-card" href="#/enderecos/novo">${I.plus}Adicionar endereço</a></div>`
  view.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Excluir este endereço?')) return
    await api.removeAddress(Number(b.dataset.del))
    forget('addresses')
    toast('Endereço excluído.')
    route()
  }))
  return { title: 'Endereços', crumbs: ['Endereços'], action: `<a class="btn primary" href="#/enderecos/novo">${I.plus}Novo endereço</a>` }
}

function notFound(message) {
  view.innerHTML = `<div class="empty"><b>${esc(message)}</b><a class="btn" href="#/">Voltar para a visão geral</a></div>`
  return { title: 'Não encontrado' }
}

// =====================================================================
// Rotas
// =====================================================================
/** Desenha a seção do endereço atual. `silencioso`: redesenho por novidade (sem animação e sem voltar ao topo). */
async function route(_evento, { silencioso = false } = {}) {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?')
  const [section = '', id] = path.split('/')
  const params = new URLSearchParams(query)
  setMenu(false)
  await lerSecao(section, id)
  await renderSidebar(section)
  if (!silencioso) {
    view.style.animation = 'none'
    void view.offsetWidth
    view.style.animation = ''
  }
  let meta
  try {
    meta = section === '' ? await pageHome()
      : section === 'pedidos' ? await (id ? pageOrder(decodeURIComponent(id)) : pageOrders())
      : section === 'favoritos' ? await pageFavorites()
      : section === 'carteira' ? await pageWallet()
      : section === 'cupons' ? await pageCoupons()
      : section === 'suporte' ? await pageSupport(id, params)
      : section === 'dados' ? await pageProfile()
      : section === 'enderecos' ? await pageAddresses(id)
      : notFound('Página não encontrada.')
  } catch (err) {
    view.innerHTML = `<div class="empty"><b>Não foi possível carregar</b>${esc(err.message)}<br><button class="btn" onclick="location.reload()">Tentar de novo</button></div>`
    meta = { title: 'Erro' }
  }
  renderBar(meta, await notificacoes())
  if (!silencioso) window.scrollTo({ top: 0 })
}

async function start() {
  me = await api.profile()
  // A equipe não tem área de cliente.
  if (isStaff(me)) {
    location.replace('/admin/')
    return
  }
  if (!me) {
    location.replace(`/entrar/?voltar=${encodeURIComponent('/conta/' + location.hash)}`)
    return
  }
  window.addEventListener('hashchange', route)
  // Novidades (etapa do pedido, pagamento, rastreio, resposta da equipe) sem recarregar a página:
  // a cada 15 s com a aba aberta e ao voltar para a aba. A loja atualiza os pedidos pelo app a cada 15 s.
  let ultima = Date.now()
  const novidades = async () => {
    if (document.hidden || Date.now() - ultima < 5000) return
    ultima = Date.now()
    try { await buscarNovidades() } catch { /* sem internet agora: tenta na próxima */ }
  }
  setInterval(novidades, 15000)
  document.addEventListener('visibilitychange', novidades)
  route()
}

const assinaturaPedidos = (orders) => JSON.stringify((orders || []).map((o) =>
  [o.code, o.status, o.payment, o.tracking_code, o.due_date, (o.events || []).length]))
async function buscarNovidades() {
  const antes = assinaturaPedidos(cache.orders)
  forget('orders', 'tickets', 'coupons')
  const orders = await load('orders')
  atualizarSino?.(await notificacoes())
  if (assinaturaPedidos(orders) === antes) return
  const secao = currentSection()
  await renderSidebar(secao)
  // redesenha a visão geral e os pedidos, mas não enquanto a pessoa digita ou tem um menu aberto
  const foco = document.activeElement
  const ocupado = (foco && /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName)) || sidebar.classList.contains('open')
  if ((secao === '' || secao === 'pedidos') && !ocupado) await route(null, { silencioso: true })
}
start()
