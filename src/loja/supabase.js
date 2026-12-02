// O que a loja grava no Supabase: pedidos, orçamentos e favoritos da conta.
import { supabase } from '../lib/supabase.js'

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}
async function uid() {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Entre na sua conta.')
  return data.session.user.id
}

/** Registra o pedido do carrinho (preço e cupom são conferidos no banco). Devolve o código. */
export async function registrarPedido(pedido) {
  const items = pedido.itens.map(({ id, item }) => ({
    product_id: id, qty: item.qty, color: item.color, custom_text: item.name, font: item.font,
    notes: [item.note, item.name && item.textColor && 'Cor do texto: ' + item.textColor, item.file && 'Arquivo a anexar: ' + item.file].filter(Boolean).join('\n'),
  }))
  return check(await supabase.rpc('place_order', { items, coupon: pedido.cupomCodigo }))
}

export async function pedirOrcamento({ imagem, ...dados }) {
  let arquivo = null
  if (imagem) {
    arquivo = `${await uid()}/orcamentos/${crypto.randomUUID()}.jpg`
    check(await supabase.storage.from('customer-files').upload(arquivo, await (await fetch(imagem)).blob(), { contentType: 'image/jpeg' }))
  }
  return check(await supabase.rpc('orcamento_pedir', { d: { ...dados, arquivo } }))
}

export async function favoritosDaConta() {
  return check(await supabase.from('favorites').select('product_id').order('created_at')).map((f) => f.product_id)
}
export async function favoritar(product_id, salvo) {
  const user_id = await uid()
  check(salvo
    ? await supabase.from('favorites').upsert({ user_id, product_id })
    : await supabase.from('favorites').delete().eq('user_id', user_id).eq('product_id', product_id))
}
