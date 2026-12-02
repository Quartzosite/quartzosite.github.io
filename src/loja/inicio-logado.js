// Loja para quem está logado: menu da conta no topo e resumo da conta acima da loja (minha-area.js).
// Usa os mesmos dados da área do cliente (src/conta/dados.js).
import { api } from '../conta/dados.js'
import { isStaff } from '../lib/auth.js'
import { CARTEIRA_ATIVA } from '../lib/ui.js'
import { contarNaoLidas, montarNotificacoes, montarSino } from '../lib/notificacoes.js'
import { esconderArea, mostrarArea, reservarArea } from './minha-area.js'

const root = document.documentElement
const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const money = (c = 0) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const shortDate = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
const firstName = (n = '') => n.trim().split(/\s+/)[0] || ''
const initials = (p) => (p.name || p.email || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`
const I = {
  home: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  box: svg('<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>'),
  heart: svg('<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>'),
  wallet: svg('<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2M7 6V4h10v2"/>'),
  ticket: svg('<path d="M3 9a3 3 0 0 0 0 6v4h18v-4a3 3 0 0 1 0-6V5H3z"/><path d="M13 5v2M13 11v2M13 17v2"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  pin: svg('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  panel: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>'),
  logout: svg('<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  chat: svg('<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  repeat: svg('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'),
}

const STATUS = { new: 'Pedido recebido', waiting_art: 'Aguardando sua arte', approved: 'Aprovado', production: 'Em produção', ready: 'Pronto', delivered: 'Entregue', cancelled: 'Cancelado' }
const STEPS = ['new', 'waiting_art', 'approved', 'production', 'ready', 'delivered']
const STEP_LABELS = ['Recebido', 'Arte', 'Aprovado', 'Produção', 'Pronto', 'Entregue']

function toast(message) {
  if (typeof window.toast === 'function') window.toast(message)
}

// =====================================================================
// Menu da conta (topo)
// =====================================================================
function buildMenu(me, data) {
  const btn = document.querySelector('.head-btn')
  if (!btn) return
  const wrap = document.createElement('div')
  wrap.className = 'qz-account'
  btn.replaceWith(wrap)
  wrap.append(btn)
  btn.removeAttribute('onclick')
  btn.setAttribute('aria-haspopup', 'menu')
  btn.setAttribute('aria-expanded', 'false')
  btn.querySelector('[data-icon="user"], svg')?.replaceWith(Object.assign(document.createElement('span'), {
    className: 'qz-avatar', innerHTML: me.avatar_url ? `<img src="${esc(me.avatar_url)}" alt="" referrerpolicy="no-referrer">` : esc(initials(me)),
  }))

  const staff = isStaff(me)
  const count = (n, secao) => `<span class="qz-count" data-novas="${secao}" ${n ? '' : 'hidden'}>${n}</span>`
  const menu = document.createElement('div')
  menu.className = 'qz-menu'
  menu.setAttribute('role', 'menu')
  menu.hidden = true
  menu.innerHTML = `
    <div class="qz-menu-head">
      <span class="qz-avatar lg">${me.avatar_url ? `<img src="${esc(me.avatar_url)}" alt="" referrerpolicy="no-referrer">` : esc(initials(me))}</span>
      <div><b>${esc(me.name || 'Cliente')}</b><small>${esc(me.email)}</small></div>
    </div>
    ${staff ? `<nav>
      <a role="menuitem" href="/admin/">${I.panel}Painel da loja</a>
      <hr>` : `<a class="qz-balance" href="/conta/#/carteira" role="menuitem">${I.wallet}<span>${CARTEIRA_ATIVA ? 'Saldo na carteira' : 'Carteira'}</span><b>${CARTEIRA_ATIVA ? money(data.wallet.balance_cents) : 'Em breve'}</b></a>
    <nav>
      <a role="menuitem" href="/conta/#/">${I.user}Minha conta</a>
      <a role="menuitem" href="/conta/#/pedidos">${I.box}Meus pedidos${count(data.novas.pedidos, 'pedidos')}</a>
      <a role="menuitem" href="/conta/#/favoritos">${I.heart}Favoritos</a>
      <a role="menuitem" href="/conta/#/cupons">${I.ticket}Cupons${count(data.novas.cupons, 'cupons')}</a>
      <a role="menuitem" href="/conta/#/suporte">${I.help}Suporte${count(data.novas.suporte, 'suporte')}</a>
      <hr>
      <a role="menuitem" href="/conta/#/dados">${I.user}Meus dados</a>
      <a role="menuitem" href="/conta/#/enderecos">${I.pin}Endereços</a>
      <hr>`}
      <button type="button" role="menuitem" id="qzSair">${I.logout}Sair</button>
    </nav>`
  wrap.append(menu)

  const setOpen = (open) => {
    menu.hidden = !open
    btn.setAttribute('aria-expanded', String(open))
    if (open) menu.querySelector('a')?.focus()
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(menu.hidden) })
  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) setOpen(false) })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus() } })
  menu.querySelector('#qzSair').addEventListener('click', async () => {
    await api.signOut()
    localStorage.removeItem('quartzo-account')
    location.reload()
  })
  // Qualquer outro "Minha conta" da loja (rodapé) também abre a área do cliente (ou o painel, para a equipe).
  window.openAccount = () => { location.href = staff ? '/admin/' : '/conta/' }
}

// =====================================================================
// Sino de notificações (topo)
// =====================================================================
function mostrarSino(me, data, lista) {
  const lugar = document.getElementById('sino')
  lugar.hidden = false
  const contadores = () => {
    const novas = contarNaoLidas(me.email, lista)
    document.querySelectorAll('[data-novas]').forEach((el) => { const n = novas[el.dataset.novas]; el.hidden = !n; el.textContent = n })
    mostrarArea(me, data)
  }
  const atualizar = montarSino(lugar, me.email, lista, contadores)
  // Voltou para esta aba: busca novidades sem recarregar a página.
  let ultima = Date.now()
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || Date.now() - ultima < 5000) return
    ultima = Date.now()
    try {
      const [orders, coupons, tickets, favorites] = await Promise.all([api.orders(), api.coupons(), api.tickets(), api.favorites()])
      Object.assign(data, { orders, coupons, tickets, favorites })
      lista = montarNotificacoes(data)
      atualizar(lista)
      contadores()
    } catch { /* sem conexão: tenta na próxima vez */ }
  })
}

// =====================================================================
export async function iniciarLojaLogada() {
  let me = null
  try {
    const saved = JSON.parse(localStorage.getItem('quartzo-account'))
    if (saved && !saved.staff) reservarArea()
  } catch { /* sem conta salva */ }
  try { me = await api.profile() } catch { /* deslogado */ }
  if (!me) {
    root.classList.remove('logado')
    esconderArea()
    return
  }
  if (isStaff(me)) {
    esconderArea()
    root.classList.add('logado')
    buildMenu(me)
    return
  }
  try {
    const [orders, wallet, coupons, tickets, favorites] = await Promise.all([
      api.orders(), api.wallet(), api.coupons(), api.tickets(), api.favorites(),
    ])
    const data = {
      orders, wallet, coupons, favorites, tickets,
    }
    const lista = montarNotificacoes(data)
    data.novas = contarNaoLidas(me.email, lista)
    root.classList.add('logado')
    buildMenu(me, data)
    mostrarArea(me, data)
    mostrarSino(me, data, lista)
  } catch (err) {
    // Se os dados da conta falharem, a loja continua funcionando como visitante.
    console.warn('[Quartzo] Não foi possível carregar a área logada:', err)
    root.classList.remove('logado')
    esconderArea()
  }
}
