// Dados da área do cliente (/conta/).
// Duas fontes com a mesma interface:
//   * Supabase (site de verdade)
//   * modo de teste local (npm run dev sem .env): servidor local (dev/rotas-painel.js), o mesmo que o painel usa
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'
import { getMyProfile, signOut, updateMyProfile, updatePassword } from '../lib/auth.js'
import { TEST_MODE, local, testSession, testSignOut, testUpdateProfile } from '../lib/teste.js'

// =====================================================================
// Modo de teste
// =====================================================================
// Favoritos por conta: a mesma chave do coração da loja (public/js/loja.js).
const favoritesKey = () => `quartzo-favorites-${testSession()?.email}`
const lerFavoritos = () => { try { return JSON.parse(localStorage.getItem(favoritesKey())) || [] } catch { return [] } }

/** Uma vez: leva para o servidor os endereços e chamados que estavam salvos só neste navegador. */
let importacao = null
function importar() {
  return (importacao ??= (async () => {
    const id = testSession()?.id
    const chave = id?.startsWith('local-') ? `quartzo-conta-${id}` : 'quartzo-conta-teste'
    const feito = `quartzo-importado-${id}`
    if (!id || localStorage.getItem(feito)) return
    let antigo = {}
    try { antigo = JSON.parse(localStorage.getItem(chave)) || {} } catch { /* nada salvo */ }
    // Os chamados 101 e 104 eram os exemplos do protótipo.
    await local('importar-conta', { enderecos: antigo.addresses || [], chamados: (antigo.tickets || []).filter((t) => ![101, 104].includes(t.id)) })
    localStorage.setItem(feito, '1')
  })().catch(() => { importacao = null }))
}

/** Aplica o desconto (%) do produto: guarda o preço antigo para mostrar riscado. */
const comPromo = (p, pct) =>
  pct && p.price_cents ? { ...p, old_price_cents: p.price_cents, price_cents: Math.round((p.price_cents * (100 - pct)) / 100) } : p
const pctLocal = (id) => window.PROMOCOES?.[id] || 0

/** Os mesmos produtos da loja: publicados no painel ou os anúncios de catalogo-teste.js. */
async function catalogoLocal() {
  const { PRODUTOS_TESTE } = await import('./catalogo-teste.js')
  const foto = (id) => PRODUTOS_TESTE.find((p) => p.id === id)?.img
  return (window.PRODUTOS_PAINEL?.map((p) => ({
    id: p.id, name: p.name, price_cents: Math.round(p.price * 100), category: p.cat, stock: p.stock,
    img: p.image || foto(Number(p.img.replace('ml', ''))) || foto(p.id) || '/img/marca/simbolo.webp',
  })) || PRODUTOS_TESTE).map((p) => comPromo({ ...p, href: `/#/produto/${p.id}/${slug(p.name)}`, image: p.img }, pctLocal(p.id)))
}

const testSource = {
  async profile() { return testSession() },
  async signOut() { testSignOut() },
  async orders() { return (await local('meus-pedidos')).pedidos },
  async favorites() {
    const produtos = await catalogoLocal()
    const ids = lerFavoritos()
    return ids.map((id) => produtos.find((p) => p.id === id)).filter(Boolean)
  },
  async removeFavorite(id) {
    localStorage.setItem(favoritesKey(), JSON.stringify(lerFavoritos().filter((x) => x !== id)))
  },
  async wallet() { return { balance_cents: 0, transactions: [] } },
  async coupons() { return splitCoupons((await local('meus-cupons')).cupons) },
  async addCoupon(code) { await local('cupom-adicionar', { code }) },
  async tickets() { await importar(); return (await local('meus-chamados')).chamados },
  async openTicket(chamado) { return (await local('chamado-abrir', chamado)).id },
  async replyTicket(id, body) { await local('chamado-responder', { id, body }) },
  async closeTicket(id) { await local('chamado-encerrar', { id }) },
  async addresses() { await importar(); return (await local('meus-enderecos')).enderecos },
  async saveAddress(endereco) { await local('endereco-salvar', { endereco }) },
  async removeAddress(id) { await local('endereco-excluir', { id }) },
  async saveProfile(fields) { return testUpdateProfile(fields) },
  async changePassword(password) { await local('trocar-senha', { password }) },
  async catalog() { return catalogoLocal() },
}

// =====================================================================
// Supabase
// =====================================================================
const db = () => supabase

async function uid() {
  const { data } = await db().auth.getSession()
  if (!data.session) throw new Error('Entre na sua conta.')
  return data.session.user.id
}
function publicImage(path) {
  return path ? db().storage.from('product-images').getPublicUrl(path).data.publicUrl : ''
}
function check({ data, error }) {
  if (error) throw error
  return data
}

const supabaseSource = {
  async profile() { try { return await getMyProfile() } catch { return null } },
  async signOut() { await signOut() },
  async orders() {
    const rows = check(await db().from('orders')
      .select('*, items:order_items(*, product:products(image_path, price_unit)), events:order_events(at, text)')
      .order('created_at', { ascending: false }))
    return rows.map((o) => ({
      ...o,
      items: o.items.map((i) => ({ ...i, image: publicImage(i.product?.image_path), unit: i.product?.price_unit })),
      events: [...o.events].sort((a, b) => a.at.localeCompare(b.at)),
    }))
  },
  async favorites() {
    const rows = check(await db().from('favorites')
      .select('product:products(id, slug, name, price_cents, discount_percent, image_path, availability, category:categories(name))')
      .order('created_at', { ascending: false }))
    return rows.map(({ product: p }) => p && comPromo({
      id: p.id, name: p.name, price_cents: p.price_cents, category: p.category?.name || '',
      stock: p.availability === 'ready' ? 'Pronta entrega' : 'Sob encomenda',
      image: publicImage(p.image_path), href: `/#/produto/${p.id}/${p.slug}`,
    }, p.discount_percent)).filter(Boolean)
  },
  async removeFavorite(id) {
    check(await db().from('favorites').delete().eq('product_id', id).eq('user_id', await uid()))
  },
  async wallet() {
    const transactions = check(await db().from('wallet_transactions').select('*').order('created_at', { ascending: false }))
    const balance = check(await db().from('wallet_balances').select('balance_cents').maybeSingle())
    return { balance_cents: balance?.balance_cents || 0, transactions }
  },
  async coupons() {
    const me = await uid()
    const list = check(await db().from('coupons').select('*').order('expires_at', { ascending: true, nullsFirst: false }))
    const used = check(await db().from('coupon_redemptions').select('coupon_id, redeemed_at, order:orders(code)'))
    return splitCoupons(list.map((c) => {
      const u = used.find((r) => r.coupon_id === c.id)
      return { ...c, exclusive: c.customer_id === me, used_at: u?.redeemed_at, used_order: u?.order?.code }
    }))
  },
  async addCoupon(code) {
    check(await db().rpc('adicionar_cupom', { codigo: code }))
  },
  async tickets() {
    const rows = check(await db().from('support_tickets')
      .select('*, order:orders(code), messages:support_messages(from_staff, body, created_at)')
      .order('updated_at', { ascending: false }))
    return rows.map((t) => ({ ...t, order_code: t.order?.code || '', messages: [...t.messages].sort((a, b) => a.created_at.localeCompare(b.created_at)) }))
  },
  async openTicket({ category, subject, order_id, body }) {
    const me = await uid()
    const ticket = check(await db().from('support_tickets')
      .insert({ customer_id: me, category, subject, order_id: order_id || null }).select('id').single())
    check(await db().from('support_messages').insert({ ticket_id: ticket.id, author_id: me, body }))
    return ticket.id
  },
  async replyTicket(id, body) {
    check(await db().from('support_messages').insert({ ticket_id: id, author_id: await uid(), body }))
  },
  async closeTicket(id) {
    check(await db().from('support_tickets').update({ status: 'closed' }).eq('id', id))
  },
  async addresses() {
    return check(await db().from('addresses').select('*').order('is_default', { ascending: false }).order('created_at'))
  },
  async saveAddress(address) {
    const me = await uid()
    if (address.is_default) check(await db().from('addresses').update({ is_default: false }).eq('user_id', me).eq('is_default', true))
    const row = { ...address, user_id: me }
    if (address.id) check(await db().from('addresses').update(row).eq('id', address.id))
    else { delete row.id; check(await db().from('addresses').insert(row)) }
  },
  async removeAddress(id) {
    check(await db().from('addresses').delete().eq('id', id))
  },
  async saveProfile(fields) { return updateMyProfile(fields) },
  async changePassword(pw) { await updatePassword(pw) },
  async catalog() {
    const rows = check(await db().from('products')
      .select('id, slug, name, price_cents, discount_percent, image_path, availability, featured, category:categories(name)')
      .eq('status', 'active').order('featured', { ascending: false }).order('position'))
    return rows.map((p) => comPromo({
      id: p.id, name: p.name, price_cents: p.price_cents, category: p.category?.name || '',
      stock: p.availability === 'ready' ? 'Pronta entrega' : 'Sob encomenda',
      image: publicImage(p.image_path), href: `/#/produto/${p.id}/${p.slug}`,
    }, p.discount_percent))
  },
}

// =====================================================================
function splitCoupons(list) {
  const now = Date.now()
  const out = { available: [], used: [], expired: [] }
  for (const c of list) {
    if (c.used_at) out.used.push(c)
    else if (c.expires_at && new Date(c.expires_at).getTime() < now) out.expired.push(c)
    else out.available.push(c)
  }
  return out
}

export function slug(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export const MODE = TEST_MODE ? 'teste' : isSupabaseConfigured ? 'supabase' : 'off'
export const api = TEST_MODE ? testSource : supabaseSource
