// Envia a fila de e-mails da loja pela conta Google (SMTP do Gmail). Chamada a cada minuto pelo banco
// (supabase/ligar-emails.sql), com um segredo que só o banco conhece. Não recebe destinatário nem conteúdo.
//
// Segredos (supabase secrets set): GMAIL_USUARIO, GMAIL_SENHA_APP e EMAIL_PERMITIDOS.
// EMAIL_PERMITIDOS = endereços separados por vírgula, ou * para todos. Vazio = nada sai.
import { createClient } from '@supabase/supabase-js'
import { criarEnvio, explicarErro } from '../../../src/emails/envio.js'
import { SITE_PUBLICO, comprovante, compraVinculada, etapaPedido, orcamento, pedidoRecebido, promocoes, respostaSuporte } from '../../../src/emails/modelos.js'

const url = Deno.env.get('SUPABASE_URL')!
const banco = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
const TEMPO_MAXIMO = 100_000 // a função pode durar 150 s

// deno-lint-ignore no-explicit-any
const MODELOS: Record<string, (d: any) => any> = { recebido: pedidoRecebido, comprovante, etapa: etapaPedido, vinculada: compraVinculada, orcamento, suporte: respostaSuporte }

// deno-lint-ignore no-explicit-any
function montar(e: any) {
  const site = SITE_PUBLICO
  if (e.tipo !== 'promocoes') return MODELOS[e.tipo]({ site, ...e })
  return {
    ...promocoes({
      site, nome: e.nome, lojaLink: `${site}/#catalogo`, descadastrarLink: `${site}/entrar/?descadastrar=${e.descadastro}`,
      itens: e.itens.map((i: { id: number }) => ({ ...i, link: `${site}/#/produto/${i.id}` })),
    }),
    umClique: `${url}/functions/v1/descadastrar?t=${e.descadastro}`,
  }
}

Deno.serve(async (req: Request) => {
  const segredo = req.headers.get('x-segredo')
  if (req.method !== 'POST' || !segredo) return new Response('Recusado.', { status: 403 })
  const permitidos = (Deno.env.get('EMAIL_PERMITIDOS') ?? '').split(',').map((p) => p.trim().toLowerCase()).filter(Boolean)
  if (!permitidos.length) return new Response('Envio desligado.')

  const inicio = Date.now()
  let enviados = 0
  const gmail = criarEnvio({ usuario: Deno.env.get('GMAIL_USUARIO'), senha: Deno.env.get('GMAIL_SENHA_APP') })
  const gravar = async (numero: number, resultado: string, mensagem = '', minutos = 0) => {
    const { error } = await banco.rpc('email_resultado', { numero, resultado, mensagem, minutos })
    if (error) throw new Error(error.message)
  }
  try {
    while (Date.now() - inicio < TEMPO_MAXIMO) {
      const { data: e, error } = await banco.rpc('email_pegar', { segredo })
      if (error) return new Response('Recusado.', { status: 403 })
      if (!e) break
      if (!permitidos.includes('*') && !permitidos.includes(e.para.toLowerCase())) {
        await gravar(e.id, 'cancelado', 'O endereço não está em EMAIL_PERMITIDOS.')
        continue
      }
      let falha = null
      try {
        await gmail.enviar({ ...montar(e), para: e.para })
      } catch (x) {
        falha = explicarErro(x)
      }
      if (!falha) { await gravar(e.id, 'enviado'); enviados++ }
      else if (falha.pausar) { await gravar(e.id, 'pausar', falha.mensagem, falha.minutos); break }
      else if (falha.permanente) await gravar(e.id, 'permanente', falha.mensagem)
      else { await gravar(e.id, 'tentar', falha.mensagem); if (falha.semConexao) break }
      await new Promise((ok) => setTimeout(ok, e.tipo === 'promocoes' ? 3500 : 300))
    }
  } finally {
    gmail.fechar()
  }
  return new Response(JSON.stringify({ enviados }), { headers: { 'Content-Type': 'application/json' } })
})
