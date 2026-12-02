// "Cancelar inscrição" do Gmail e do Outlook (List-Unsubscribe-Post, um clique). O endereço só tem um código.
// Abrir no navegador leva à página do site, que faz o mesmo.
import { createClient } from '@supabase/supabase-js'

const banco = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

Deno.serve(async (req: Request) => {
  const codigo = new URL(req.url).searchParams.get('t') ?? ''
  if (!/^[0-9a-f-]{36}$/.test(codigo)) return new Response('Link inválido.', { status: 400 })
  if (req.method !== 'POST') return new Response(null, { status: 302, headers: { Location: `https://quartzosite.github.io/entrar/?descadastrar=${codigo}` } })
  const { error } = await banco.rpc('descadastrar', { codigo })
  return error ? new Response('Tente de novo.', { status: 500 }) : new Response('Pronto.')
})
