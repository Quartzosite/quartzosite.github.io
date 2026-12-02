// Notificações do cliente: sino na loja e no painel do cliente (/conta/).
// Saem dos pedidos, chamados e cupons da conta. O que já foi lido fica salvo neste navegador, por conta.
import { ICON as I, esc, money } from './ui.js'

const DIA = 86_400_000
const chave = (email) => `quartzo-lidas-${email}`

/** Lista de notificações, da mais nova para a mais antiga. */
export function montarNotificacoes({ orders, tickets, coupons }) {
  const lista = []
  for (const o of orders) {
    const ultimo = [...(o.events || [])].sort((a, b) => a.at.localeCompare(b.at)).at(-1)
    if (!ultimo || Date.now() - Date.parse(ultimo.at) > 30 * DIA) continue
    lista.push({ id: `p-${o.code}-${ultimo.at}`, secao: 'pedidos', ref: o.code, icone: I.box, titulo: `Pedido ${o.code}`, texto: ultimo.text, at: ultimo.at, href: `/conta/#/pedidos/${o.code}` })
  }
  for (const t of tickets) {
    const ultimo = t.messages.at(-1)
    if (!ultimo?.from_staff || t.status === 'closed') continue
    lista.push({ id: `s-${t.id}-${ultimo.created_at}`, secao: 'suporte', ref: String(t.id), icone: I.chat, titulo: 'A equipe respondeu', texto: `${t.subject}: ${ultimo.body}`, at: ultimo.created_at, href: `/conta/#/suporte/${t.id}` })
  }
  for (const c of coupons.available) {
    const valor = c.kind === 'percent' ? `${c.value}% OFF` : c.kind === 'fixed' ? `${money(c.value)} OFF` : 'Frete grátis'
    lista.push({ id: `c-${c.code}`, secao: 'cupons', ref: c.code, icone: I.ticket, titulo: `Cupom ${c.code}`, texto: `${valor} · ${c.description}`, at: c.created_at || '', href: '/conta/#/cupons' })
  }
  return lista.sort((a, b) => b.at.localeCompare(a.at))
}

export function lidas(email) {
  try { return new Set(JSON.parse(localStorage.getItem(chave(email))) || []) } catch { return new Set() }
}
export function marcarLidas(email, ids) {
  const set = lidas(email)
  ids.forEach((id) => set.add(id))
  localStorage.setItem(chave(email), JSON.stringify([...set].slice(-400)))
}
export function naoLidas(email, lista) {
  const set = lidas(email)
  return lista.filter((n) => !set.has(n.id))
}
/** Quantas não lidas por seção: { pedidos, suporte, cupons }. */
export function contarNaoLidas(email, lista) {
  const n = { pedidos: 0, suporte: 0, cupons: 0 }
  naoLidas(email, lista).forEach((x) => { n[x.secao]++ })
  return n
}

function quando(iso) {
  if (!iso) return ''
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  if (min < 1440) return `há ${Math.round(min / 60)} h`
  const dias = Math.round(min / 1440)
  return dias === 1 ? 'ontem' : `há ${dias} dias`
}

/**
 * Sino com a lista suspensa dentro de `lugar`. Devolve atualizar(lista) para redesenhar.
 * `aoLer` roda depois de marcar como lida (para atualizar os contadores da página).
 */
export function montarSino(lugar, email, lista, aoLer = () => {}) {
  lugar.className = 'sino'
  lugar.innerHTML = `<button type="button" class="icon-btn sino-btn" aria-haspopup="true" aria-expanded="false">${I.bell}<span class="sino-n" hidden></span></button><div class="sino-painel" hidden></div>`
  const btn = lugar.querySelector('.sino-btn'), painel = lugar.querySelector('.sino-painel'), numero = lugar.querySelector('.sino-n')

  function desenhar() {
    const novas = naoLidas(email, lista), ids = new Set(novas.map((n) => n.id))
    numero.hidden = !novas.length
    numero.textContent = novas.length > 9 ? '9+' : novas.length
    btn.title = 'Notificações'
    btn.setAttribute('aria-label', novas.length ? `Notificações: ${novas.length} não ${novas.length === 1 ? 'lida' : 'lidas'}` : 'Notificações')
    painel.innerHTML = `<header><b>Notificações</b>${novas.length ? '<button type="button" class="sino-todas">Marcar todas como lidas</button>' : ''}</header>
      <div class="sino-lista">${lista.length ? lista.slice(0, 20).map((n) => `<a href="${esc(n.href)}" data-id="${esc(n.id)}" class="${ids.has(n.id) ? 'nova' : ''}">
        <span class="sino-ic ${n.secao}">${n.icone}</span><span class="sino-txt"><b>${esc(n.titulo)}</b><small>${esc(n.texto)}</small>${n.at ? `<em>${quando(n.at)}</em>` : ''}</span>${ids.has(n.id) ? '<i aria-label="Não lida"></i>' : ''}</a>`).join('')
        : '<p>Nenhuma notificação por enquanto.</p>'}</div>`
  }
  const abrir = (aberto) => { painel.hidden = !aberto; btn.setAttribute('aria-expanded', String(aberto)) }
  btn.addEventListener('click', () => abrir(painel.hidden))
  painel.addEventListener('click', (e) => {
    e.stopPropagation() // a lista é redesenhada no clique; não deixa o "clique fora" fechar por engano
    const item = e.target.closest('[data-id]')
    if (e.target.closest('.sino-todas')) marcarLidas(email, lista.map((n) => n.id))
    else if (item) { marcarLidas(email, [item.dataset.id]); abrir(false) }
    else return
    setTimeout(() => { desenhar(); aoLer() }) // depois do clique seguir o link
  })
  document.addEventListener('click', (e) => { if (!lugar.contains(e.target)) abrir(false) })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden) { abrir(false); btn.focus() } })
  window.addEventListener('storage', (e) => { if (e.key === chave(email)) { desenhar(); aoLer() } })
  desenhar()
  return (nova) => { if (nova) lista = nova; desenhar() }
}
