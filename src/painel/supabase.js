// Painel ligado ao Supabase: a mesma interface do servidor local (window.QuartzoLocal(rota, dados)).
// Cada rota é uma função do banco (painel_*), que confere a permissão de quem está logado.
import { supabase } from '../lib/supabase.js'
import { resendConfirmation, sendPasswordReset } from '../lib/auth.js'

async function rpc(rota, dados) {
  const nome = rota === 'painel' ? 'painel' : 'painel_' + rota.replaceAll('-', '_')
  const { data, error } = await supabase.rpc(nome, dados && { d: dados })
  if (error) throw new Error(error.message)
  return data
}

/** Põe na fila o e-mail de um pedido. O aviso não pode desfazer o que já foi gravado. */
const avisar = async (code, tipo) => { try { return await rpc('email-pedido', { code, tipo }) } catch { return { email: '' } } }

// Produtos como estão no banco: só os alterados são gravados.
let gravados = new Map()
const guardar = (lista) => { gravados = new Map(lista.map((p) => [p.id, JSON.stringify(p)])) }

// Links temporários das imagens enviadas nos orçamentos.
const links = new Map()
async function comLinks(orcamentos) {
  const novos = orcamentos.map((q) => q.image).filter((caminho) => caminho && !(links.get(caminho)?.ate > Date.now()))
  if (novos.length) {
    const { data } = await supabase.storage.from('customer-files').createSignedUrls(novos, 7200)
    data?.forEach((l) => l.signedUrl && links.set(l.path, { url: l.signedUrl, ate: Date.now() + 3600_000 }))
  }
  return orcamentos.map((q) => ({ ...q, image: links.get(q.image)?.url || '' }))
}

const rotas = {
  async painel() {
    const d = await rpc('painel')
    return { ...d, orcamentos: await comLinks(d.orcamentos) }
  },
  async 'produtos-listar'() {
    const d = await rpc('produtos-listar', {})
    guardar(d.produtos || [])
    return d
  },
  async 'produtos-salvar'({ produtos }) {
    const alterados = produtos.filter((p) => JSON.stringify(p) !== gravados.get(p.id))
    if (alterados.length) await rpc('produtos-salvar', { produtos: alterados })
    guardar(produtos)
    return { total: produtos.length }
  },
  async 'produto-foto'({ id, imagem }) {
    const blob = await (await fetch(imagem)).blob()
    const caminho = `${id}/${crypto.randomUUID()}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`
    const fotos = supabase.storage.from('product-images')
    const { error } = await fotos.upload(caminho, blob, { contentType: blob.type })
    if (error) throw new Error(error.message)
    return { url: fotos.getPublicUrl(caminho).data.publicUrl }
  },
  async 'usuario-email'({ id, tipo }) {
    const { email } = await rpc('usuario-email', { id })
    if (tipo === 'confirmar') await resendConfirmation(email, `${location.origin}/entrar/`)
    else await sendPasswordReset(email, `${location.origin}/entrar/`)
    return { email }
  },
  async 'pedido-criar'(dados) {
    const r = await rpc('pedido-criar', dados)
    return dados.avisar ? { ...r, ...(await avisar(r.code, 'resumo')) } : r
  },
  async 'pedido-vincular'(dados) {
    const r = await rpc('pedido-vincular', dados)
    return dados.conta && dados.avisar ? avisar(dados.code, 'vinculada') : r
  },
  comprovante: ({ code }) => rpc('email-pedido', { code, tipo: 'comprovante' }),
}

export const painelSupabase = (rota, dados = {}) => (rotas[rota] ? rotas[rota](dados) : rpc(rota, dados))
