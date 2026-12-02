// Utilidades de interface compartilhadas pelo resumo da conta na loja (src/loja/minha-area.js) e pelo painel do cliente (/conta/).

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export const money = (cents = 0) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const date = (iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', opts).replace('.', '') : ''
export const shortDate = (iso) => date(iso, { day: '2-digit', month: 'short' })
export const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '') : ''

export const firstName = (n = '') => n.trim().split(/\s+/)[0] || ''
export const initials = (p) => (p.name || p.email || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()

export function phone(p = '') {
  const d = String(p).replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return p
}

export function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function avatar(p, size = '') {
  return `<span class="avatar ${size}">${p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" referrerpolicy="no-referrer">` : esc(initials(p))}</span>`
}

export function toast(message) {
  const el = document.getElementById('toast')
  if (!el) return
  el.textContent = message
  el.classList.add('show')
  clearTimeout(toast.t)
  toast.t = setTimeout(() => el.classList.remove('show'), 3200)
}

export async function copyText(text, message) {
  try { await navigator.clipboard.writeText(text) } catch { /* sem permissão: só mostra o aviso */ }
  toast(message || `${text} copiado!`)
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme
  localStorage.setItem('quartzo-theme', JSON.stringify(theme))
}
export const isDark = () => document.documentElement.dataset.theme === 'dark'

/** Loja da Quartzo no Mercado Livre (o mesmo endereço de LOJA.mercadolivre em public/js/loja.js). */
export const MERCADO_LIVRE = 'https://lista.mercadolivre.com.br/_CustId_3845828391'

/** PROVISÓRIO: trocar pelo link da loja na Shopee, aqui e em index.html (topo, card de destaques e banner). */
export const SHOPEE = 'https://shopee.com.br/'

/** Preço do produto, com o valor antigo riscado quando está em promoção. */
export const price = (p) =>
  p.price_cents ? `${p.old_price_cents ? `<s class="old-price">${money(p.old_price_cents)}</s> ` : ''}${money(p.price_cents)}` : 'Sob consulta'

/** Carteira ainda não lançada: o site mostra "Em breve". Mude para true quando ela estiver no ar. */
export const CARTEIRA_ATIVA = false

// ---------- Pedidos ----------
export const ORDER_STATUS = {
  new: ['Pedido recebido', 'blue'], waiting_art: ['Aguardando arte', 'yellow'], approved: ['Aprovado', 'blue'],
  production: ['Em produção', 'pink'], ready: ['Pronto', 'green'], delivered: ['Entregue', 'green'], cancelled: ['Cancelado', 'red'],
}
export const PAYMENT_STATUS = {
  pending: ['Pagamento pendente', 'yellow'], partial: ['Pago em parte', 'yellow'], paid: ['Pago', 'green'], refunded: ['Reembolsado', ''],
}
export const TICKET_STATUS = { open: ['Aberto', 'blue'], answered: ['Respondido', 'pink'], waiting_customer: ['Aguardando você', 'yellow'], closed: ['Encerrado', ''] }
export const TICKET_CATEGORIES = {
  pedido: 'Meu pedido', troca: 'Troca ou devolução', pagamento: 'Pagamento', personalizacao: 'Personalização', conta: 'Minha conta', outro: 'Outro assunto',
}
export const STEPS = [['new', 'Recebido'], ['waiting_art', 'Arte'], ['approved', 'Aprovado'], ['production', 'Produção'], ['ready', 'Pronto'], ['delivered', 'Entregue']]
export const isActive = (o) => !['delivered', 'cancelled'].includes(o.status)
export const itemsTotal = (o) => o.items.reduce((s, i) => s + i.qty * i.unit_price_cents, 0)
export const orderTotal = (o) => Math.max(0, itemsTotal(o) + (o.shipping_cents || 0) - (o.discount_cents || 0) - (o.wallet_cents || 0))
export const itemCount = (o) => o.items.reduce((s, i) => s + i.qty, 0)
export const badge = ([label, color]) => `<span class="badge ${color}">${esc(label)}</span>`

/** Frase do status para o cliente. */
export function orderHeadline(o) {
  return {
    new: 'Recebemos seu pedido',
    waiting_art: 'Estamos esperando sua aprovação da arte',
    approved: 'Seu pedido foi aprovado',
    production: 'Seu pedido está em produção',
    ready: o.delivery_type === 'delivery' ? 'Seu pedido está pronto para envio' : 'Seu pedido está pronto para retirada',
    delivered: 'Pedido entregue',
    cancelled: 'Pedido cancelado',
  }[o.status] || 'Seu pedido'
}

export function couponValue(c) {
  if (c.kind === 'percent') return { big: `${c.value}%`, small: 'OFF' }
  if (c.kind === 'fixed') return { big: money(c.value).replace(',00', ''), small: 'OFF' }
  return { big: 'FRETE', small: 'GRÁTIS' }
}

// ---------- Ícones (traço, 24×24) ----------
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`
export const ICON = {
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
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  chat: svg('<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  bag: svg('<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>'),
  store: svg('<path d="M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6"/>'),
  moon: svg('<path d="M20 15A8 8 0 1 1 9 4a6 6 0 0 0 11 11z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  repeat: svg('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'),
  spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'),
  printer: svg('<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/>'),
  cube: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  gift: svg('<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>'),
  book: svg('<path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h12"/>'),
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  truck: svg('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>'),
  arrowIn: svg('<path d="M12 5v14M5 12l7 7 7-7"/>'),
  arrowOut: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  insta: svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>'),
  whats: svg('<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>'),
  bell: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
}
