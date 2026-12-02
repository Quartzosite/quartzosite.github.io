// Login com CPF e senha.
//
// O Supabase Auth só faz login por e-mail. Esta função recebe { cpf, password }, encontra o
// e-mail da conta pelo CPF (sem nunca devolvê-lo ao navegador), faz o login por e-mail e
// devolve só os tokens da sessão. O navegador chama supabase.auth.setSession(tokens).
//
// Proteções:
//   * mesma mensagem para "CPF não existe" e "senha errada" (não revela quem tem conta)
//   * após 5 erros seguidos, o CPF fica bloqueado por 15 minutos
//
// Publicar: npx supabase functions deploy login-cpf --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_FAILURES = 5
const LOCK_MINUTES = 15
const GENERIC_ERROR = 'CPF ou senha incorretos.'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const url = Deno.env.get('SUPABASE_URL')!
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function registerFailure(cpf: string, current: { failures: number } | null) {
  const failures = (current?.failures ?? 0) + 1
  const locked_until = failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null
  await admin.from('cpf_login_attempts').upsert({
    cpf,
    failures: failures >= MAX_FAILURES ? 0 : failures,
    locked_until,
    updated_at: new Date().toISOString(),
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  let body: { cpf?: string; password?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Requisição inválida.' }, 400)
  }
  const cpf = String(body.cpf ?? '').replace(/\D/g, '')
  const password = String(body.password ?? '')
  if (cpf.length !== 11 || !password) return json({ error: GENERIC_ERROR }, 401)

  const { data: attempt } = await admin
    .from('cpf_login_attempts')
    .select('failures, locked_until')
    .eq('cpf', cpf)
    .maybeSingle()
  if (attempt?.locked_until && new Date(attempt.locked_until) > new Date()) {
    const minutes = Math.ceil((new Date(attempt.locked_until).getTime() - Date.now()) / 60_000)
    return json({ error: `Muitas tentativas. Tente de novo em ${minutes} min ou entre com o e-mail.` }, 429)
  }

  const { data: profile } = await admin.from('profiles').select('email, status').eq('cpf', cpf).maybeSingle()
  if (!profile || profile.status !== 'active') {
    await registerFailure(cpf, attempt)
    return json({ error: GENERIC_ERROR }, 401)
  }

  // Login por e-mail com a chave pública (o mesmo que o navegador faria).
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await anon.auth.signInWithPassword({ email: profile.email, password })
  if (error || !data.session) {
    if (error?.code === 'email_not_confirmed') {
      return json({ error: 'Confirme seu e-mail antes de entrar (veja a caixa de entrada).' }, 403)
    }
    await registerFailure(cpf, attempt)
    return json({ error: GENERIC_ERROR }, 401)
  }

  await admin.from('cpf_login_attempts').delete().eq('cpf', cpf)
  return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
})
