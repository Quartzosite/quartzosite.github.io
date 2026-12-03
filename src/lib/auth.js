import { supabase } from './supabase.js'

/** Perfis da equipe (o mesmo enum user_role do banco). */
export const STAFF_ROLES = ['admin', 'atendimento', 'producao']

export const ROLE_LABELS = {
  admin: 'Administrador',
  atendimento: 'Atendimento',
  producao: 'Produção',
  cliente: 'Cliente',
}

const PROFILE_FIELDS = 'id, name, email, avatar_url, phone, cpf, role, status, terms_accepted_at, marketing_opt_in'

function requireClient() {
  if (!supabase) throw new Error('Supabase não configurado (veja docs/SETUP.md).')
  return supabase
}

// Mensagens do Supabase Auth em português.
const AUTH_MESSAGES = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar (veja a caixa de entrada).',
  user_already_exists: 'Já existe uma conta com este e-mail. Tente entrar.',
  email_exists: 'Já existe uma conta com este e-mail. Tente entrar.',
  weak_password: 'Senha fraca: use pelo menos 8 caracteres, com letras e números.',
  over_email_send_rate_limit: 'Muitos e-mails enviados. Aguarde alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
  same_password: 'A nova senha precisa ser diferente da anterior.',
}
function friendly(error) {
  if (!error) return error
  return new Error(AUTH_MESSAGES[error.code] || error.message)
}

// ---------- CPF ----------
export const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '')

/** Confere os dígitos verificadores (mesma regra de public.cpf_valido no banco). */
export function isValidCpf(value) {
  const cpf = onlyDigits(value)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  const digit = (length) => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10])
}

export function formatCpf(value) {
  const d = onlyDigits(value).slice(0, 11)
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
}

// ---------- Login ----------
/**
 * Login com Google. Depois do login o Google volta para `redirectTo`
 * (essa URL precisa estar em Supabase › Authentication › URL Configuration › Redirect URLs).
 */
export async function signInWithGoogle(redirectTo = window.location.href) {
  const { error } = await requireClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } },
  })
  if (error) throw friendly(error)
}

/** Mensagem que a janela do Google manda para a página que a abriu. */
export const GOOGLE_JANELA_MSG = 'quartzo-google'

/**
 * Login com Google numa janela pop-up: a página do site continua aberta.
 * Chame direto no clique (sem await antes), senão o navegador bloqueia a janela.
 * A janela volta para `retorno` (a própria /entrar/ com ?janela=google), avisa esta página e fecha.
 * O login em si chega por onAuthChange (o Supabase avisa as outras abas do site).
 * Se o navegador bloquear a janela, segue pelo caminho antigo: a página inteira vai para o Google.
 * Resolve com { ok } quando a janela avisa, { erro } se o Google recusou, { fechou } se a janela fechou
 * sem avisar, ou { trocouPagina } no caminho antigo.
 */
export async function signInWithGooglePopup({ retorno, abrindo, semJanela }) {
  const largura = 480
  const altura = 640
  const esquerda = Math.max(0, window.screenX + (window.outerWidth - largura) / 2)
  const topo = Math.max(0, window.screenY + (window.outerHeight - altura) / 2)
  const janela = window.open(abrindo, 'quartzo-google',
    `popup,width=${largura},height=${altura},left=${Math.round(esquerda)},top=${Math.round(topo)}`)
  if (!janela) {
    await signInWithGoogle(semJanela)
    return { trocouPagina: true }
  }

  const { data, error } = await requireClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: retorno, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  })
  if (error || !data?.url) {
    janela.close()
    throw friendly(error) || new Error('O Google não respondeu. Tente de novo.')
  }
  janela.location.href = data.url
  janela.focus()

  return new Promise((resolve) => {
    const terminar = (resultado) => {
      clearInterval(vigia)
      window.removeEventListener('message', ouvir)
      resolve(resultado)
    }
    const ouvir = (e) => {
      if (e.origin !== window.location.origin || e.source !== janela || e.data?.tipo !== GOOGLE_JANELA_MSG) return
      terminar(e.data.erro ? { erro: String(e.data.erro) } : { ok: true })
    }
    window.addEventListener('message', ouvir)
    const vigia = setInterval(() => { if (janela.closed) terminar({ fechou: true }) }, 500)
  })
}

export async function signInWithEmail(email, password) {
  const { error } = await requireClient().auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  if (error) throw friendly(error)
}

/** Login com CPF: a Edge Function login-cpf acha a conta e devolve a sessão. */
export async function signInWithCpf(cpf, password) {
  const client = requireClient()
  const { data, error } = await client.functions.invoke('login-cpf', {
    body: { cpf: onlyDigits(cpf), password },
  })
  if (error) {
    // Erros da função vêm com { error: 'mensagem' } no corpo.
    let message = 'Não foi possível entrar com CPF agora.'
    try {
      message = (await error.context.json()).error || message
    } catch { /* resposta sem corpo */ }
    throw new Error(message)
  }
  const { error: sessionError } = await client.auth.setSession(data)
  if (sessionError) throw friendly(sessionError)
}

/**
 * Cadastro com e-mail e senha. Os dados extras vão para o perfil (trigger handle_new_user).
 * Retorna { needsConfirmation } — true quando o Supabase exige confirmar o e-mail.
 */
export async function signUpWithEmail({ name, email, password, phone, cpf, marketingOptIn }, emailRedirectTo) {
  const { data, error } = await requireClient().auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      emailRedirectTo,
      data: {
        full_name: name,
        phone,
        cpf: onlyDigits(cpf),
        terms_accepted_at: new Date().toISOString(),
        marketing_opt_in: Boolean(marketingOptIn),
      },
    },
  })
  if (error) throw friendly(error)
  // Com confirmação ligada e e-mail já usado, o Supabase devolve um usuário sem identidades.
  if (data.user && data.user.identities?.length === 0) throw friendly({ code: 'user_already_exists' })
  return { needsConfirmation: !data.session }
}

/** Manda de novo o e-mail de confirmação do cadastro. */
export async function resendConfirmation(email, emailRedirectTo) {
  const { error } = await requireClient().auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo } })
  if (error) throw friendly(error)
}

export async function sendPasswordReset(email, redirectTo) {
  const { error } = await requireClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo })
  if (error) throw friendly(error)
}

export async function updatePassword(password) {
  const { error } = await requireClient().auth.updateUser({ password })
  if (error) throw friendly(error)
}

export async function signOut() {
  // A loja guarda a conta no navegador para desenhar o topo: ela sai junto com a sessão.
  localStorage.removeItem('quartzo-account')
  const { error } = await requireClient().auth.signOut()
  if (error) throw error
}

export async function getSession() {
  const { data, error } = await requireClient().auth.getSession()
  if (error) throw error
  return data.session
}

/**
 * Chama `callback(session, event)` agora e a cada login/logout.
 * `event` = 'PASSWORD_RECOVERY' quando a pessoa chega pelo link de redefinir senha.
 * Retorna a função para parar de ouvir.
 */
export function onAuthChange(callback) {
  // setTimeout: chamar o Supabase de dentro deste evento pode travar o cliente,
  // então o callback roda logo depois.
  const { data } = requireClient().auth.onAuthStateChange((event, session) => {
    setTimeout(() => callback(session, event), 0)
  })
  return () => data.subscription.unsubscribe()
}

// ---------- Perfil ----------
/** Perfil do usuário logado (tabela public.profiles), ou null se não estiver logado. */
export async function getMyProfile() {
  const session = await getSession()
  if (!session) return null
  const { data, error } = await requireClient()
    .from('profiles')
    .select(PROFILE_FIELDS)
    .eq('id', session.user.id)
    .single()
  if (error) throw error
  return data
}

/** Atualiza os dados que o próprio cliente pode mudar (nome, WhatsApp, CPF, aceites). */
export async function updateMyProfile(fields) {
  const session = await getSession()
  if (!session) throw new Error('Entre na sua conta primeiro.')
  const allowed = ['name', 'phone', 'cpf', 'terms_accepted_at', 'marketing_opt_in']
  const changes = Object.fromEntries(Object.entries(fields).filter(([key]) => allowed.includes(key)))
  const { data, error } = await requireClient()
    .from('profiles')
    .update(changes)
    .eq('id', session.user.id)
    .select(PROFILE_FIELDS)
    .single()
  if (error) {
    if (error.code === '23505') throw new Error('Este CPF já está cadastrado em outra conta.')
    throw error
  }
  return data
}

/** Cadastro completo = tem nome, WhatsApp, CPF e aceitou os termos. */
export function isProfileComplete(profile) {
  return Boolean(profile && profile.name && profile.phone && profile.cpf && profile.terms_accepted_at)
}

export function isStaff(profile) {
  return Boolean(profile && profile.status === 'active' && STAFF_ROLES.includes(profile.role))
}
