// Página /entrar/: login e cadastro de clientes.
// Formas de entrar: Google, e-mail + senha, CPF + senha.
//
// Telas:
//   entrar / cadastro   abas com Google e formulário
//   esqueci             pede o e-mail para redefinir a senha
//   verificar           "confirme seu e-mail" depois do cadastro
//   nova-senha          volta do link de redefinição
//   completar           primeiro acesso pelo Google: nome, WhatsApp, CPF e termos
//   conectado           volta para a loja (?voltar=)
//   bloqueado           conta bloqueada pela equipe
import { isSupabaseConfigured, supabase } from '../lib/supabase.js'
import {
  GOOGLE_JANELA_MSG, formatCpf, getMyProfile, getSession, isProfileComplete, isStaff, isValidCpf, onAuthChange, onlyDigits,
  resendConfirmation, sendPasswordReset, signInWithCpf, signInWithEmail, signInWithGooglePopup, signOut, signUpWithEmail,
  updateMyProfile, updatePassword,
} from '../lib/auth.js'
import { TEST_MODE, local, setTestSession, testSession, testSignIn, testSignOut } from '../lib/teste.js'

const card = document.getElementById('auth')
const params = new URLSearchParams(location.search)
const voltar = safeReturnPath(params.get('voltar'))
const here = `${location.origin}/entrar/?voltar=${encodeURIComponent(voltar)}`
let tab = params.get('modo') === 'cadastro' ? 'cadastro' : 'entrar'

// "Voltar para a loja" só volta para páginas da loja (não para o painel ou a área do cliente).
const lojaHref = /^\/(admin|conta)\b/.test(voltar) ? '/' : voltar
document.getElementById('voltarLink').href = lojaHref

// =====================================================================
// Utilidades
// =====================================================================
function safeReturnPath(value) {
  // Só aceita caminhos do próprio site (evita redirecionar para outro domínio).
  if (!value) return '/'
  try {
    const url = new URL(value, location.origin)
    if (url.origin !== location.origin || url.pathname.startsWith('/entrar')) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`
const icon = {
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  id: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0M14 10h4M14 14h3"/>'),
  phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.3 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'),
  google: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>`,
}

function toast(message) {
  const el = document.getElementById('toast')
  el.textContent = message
  el.classList.add('show')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => el.classList.remove('show'), 3600)
}

const firstName = (name = '') => name.trim().split(/\s+/)[0] || ''
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

// WhatsApp: guarda só números com 55; mostra como (31) 99999-9999.
function phoneDigits(value) {
  let d = onlyDigits(value)
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2)
  return d.slice(0, 11)
}
function formatPhone(value) {
  const d = phoneDigits(value)
  if (d.length <= 2) return d ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

/** Força da senha: 0 a 3. */
function passwordScore(pw) {
  if (pw.length < 8) return pw ? 1 : 0
  let score = 1
  if (/[a-zA-Z]/.test(pw) && /\d/.test(pw)) score++
  if (pw.length >= 12 || /[^a-zA-Z0-9]/.test(pw)) score++
  return score
}

function avatar(profile) {
  return profile.avatar_url
    ? `<img src="${esc(profile.avatar_url)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="avatar">${esc((profile.name || profile.email || '?').trim()[0].toUpperCase())}</span>`
}

// ---------- pedaços de formulário ----------
function field({ name, label, type = 'text', icon: ic, value = '', placeholder = '', autocomplete = '', inputmode = '', hint = '', extra = '', max = 120 }) {
  const password = type === 'password'
  return `
    <div class="field" data-field="${name}">
      <div class="label-row"><label for="f-${name}">${label}</label>${extra}</div>
      <div class="control${password ? ' has-toggle' : ''}">
        ${ic || ''}
        <input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}"
          ${autocomplete ? `autocomplete="${autocomplete}"` : ''} ${inputmode ? `inputmode="${inputmode}"` : ''}
          maxlength="${max}" aria-describedby="m-${name}">
        ${password ? `<button type="button" class="pw-toggle" aria-label="Mostrar senha" data-toggle="${name}">${icon.eye}</button>` : ''}
      </div>
      <span class="msg" id="m-${name}" data-hint="${esc(hint)}">${esc(hint)}</span>
    </div>`
}

const googleButton = (label) => `<button type="button" class="btn google" id="google">${icon.google}<span>${label}</span></button>`
const divider = (text) => `<div class="divider"><span>${text}</span></div>`
const notConfiguredNote = () =>
  TEST_MODE && !actions.preview
    ? `<div class="note warn">${icon.info}<span><b>Modo de teste local.</b> Os e-mails chegam na <a href="/emails/" target="_blank">caixa de teste</a>. Contas prontas em <code>docs/CONTAS-DE-TESTE.md</code>.</span></div>`
    : isSupabaseConfigured || actions.preview
    ? ''
    : `<div class="note warn">${icon.info}<span>O login será ativado quando o site for conectado ao banco de dados (veja docs/SETUP.md).</span></div>`

/** Liga máscaras, mostrar/ocultar senha e limpeza de erros de um formulário. */
function wireForm(form) {
  form.querySelectorAll('[data-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = form.elements[button.dataset.toggle]
      const show = input.type === 'password'
      input.type = show ? 'text' : 'password'
      button.innerHTML = show ? icon.eyeOff : icon.eye
      button.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha')
    })
  })
  const masks = { phone: formatPhone, cpf: formatCpf }
  for (const [name, mask] of Object.entries(masks)) {
    form.elements[name]?.addEventListener('input', (e) => { e.target.value = mask(e.target.value) })
  }
  // "E-mail ou CPF": se a pessoa digita só números, formata como CPF.
  form.elements.login?.addEventListener('input', (e) => {
    if (/^[\d.\-\s]+$/.test(e.target.value)) e.target.value = formatCpf(e.target.value)
  })
  form.addEventListener('input', (e) => { if (e.target.name) setError(form, e.target.name, '') })
  form.addEventListener('change', (e) => { if (e.target.type === 'checkbox') setError(form, e.target.name, '') })
}

function setError(form, name, message) {
  const input = form.elements[name]
  const msg = form.querySelector(`#m-${name}`)
  if (input && input.type !== 'checkbox') input.setAttribute('aria-invalid', String(Boolean(message)))
  if (msg) {
    msg.textContent = message || msg.dataset.hint || ''
    msg.classList.toggle('error', Boolean(message))
  }
}

function formError(form, message) {
  const el = form.querySelector('.form-error')
  el.textContent = message || ''
  el.hidden = !message
}

/** Valida campos; regras = { campo: () => 'mensagem de erro' | '' }. Foca o primeiro erro. */
function validate(form, rules) {
  let first = null
  for (const [name, rule] of Object.entries(rules)) {
    const message = rule(form.elements[name])
    setError(form, name, message)
    if (message && !first) first = form.elements[name]
  }
  first?.focus()
  return !first
}

async function busy(button, label, task) {
  const original = button.innerHTML
  button.disabled = true
  button.innerHTML = `<span class="spinner" aria-hidden="true"></span>${label}`
  try {
    return await task()
  } finally {
    button.disabled = false
    button.innerHTML = original
  }
}

// =====================================================================
// Ações (trocadas por versões de mentira no modo de prévia)
// =====================================================================
let actions = {
  // Abre o Google numa janela; se o navegador bloquear, a página inteira vai para o Google (`here`).
  google: () => signInWithGooglePopup({
    retorno: `${location.origin}/entrar/?janela=google&voltar=${encodeURIComponent(voltar)}`,
    abrindo: `${location.origin}/entrar/?janela=abrindo`,
    semJanela: here,
  }),
  email: (email, pw) => signInWithEmail(email, pw),
  cpf: (cpf, pw) => signInWithCpf(cpf, pw),
  signUp: (data) => signUpWithEmail(data, here),
  reset: (email) => sendPasswordReset(email, `${location.origin}/entrar/?voltar=${encodeURIComponent(voltar)}`),
  resend: (email) => resendConfirmation(email, here),
  newPassword: (pw) => updatePassword(pw),
  save: (fields) => updateMyProfile(fields),
  signOut: () => signOut(),
}

if (TEST_MODE) {
  const onlyTestAccounts = async () => { throw new Error('o Google só funciona com o Supabase. Use e-mail e senha no modo de teste.') }
  actions = {
    ...actions,
    google: onlyTestAccounts,
    email: (login, pw) => testSignIn(login, pw).then(finish),
    cpf: (login, pw) => testSignIn(login, pw).then(finish),
    signUp: (data) => local('cadastro', { ...data, voltar: params.get('voltar') }),
    reset: (email) => local('esqueci', { email, voltar: params.get('voltar') }),
    resend: (email) => local('reenviar', { email, voltar: params.get('voltar') }),
    signOut: async () => { testSignOut(); tab = 'entrar'; renderTabs() },
  }
}

function blockedWithoutSupabase() {
  if (isSupabaseConfigured || actions.preview || TEST_MODE) return false
  toast('O login ainda não está ativado neste site.')
  return true
}

// =====================================================================
// Telas
// =====================================================================
function renderTabs() {
  const cadastro = tab === 'cadastro'
  card.innerHTML = `
    <div class="tabs" role="tablist" aria-label="Entrar ou criar conta">
      <button role="tab" id="tab-entrar" aria-controls="painel" aria-selected="${!cadastro}" data-tab="entrar">Entrar</button>
      <button role="tab" id="tab-cadastro" aria-controls="painel" aria-selected="${cadastro}" data-tab="cadastro">Criar conta</button>
    </div>
    <div id="painel" role="tabpanel" aria-labelledby="tab-${tab}"></div>`
  card.querySelectorAll('[data-tab]').forEach((el) => el.addEventListener('click', () => switchTab(el.dataset.tab)))
  card.querySelector('[role=tablist]').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') switchTab(tab === 'entrar' ? 'cadastro' : 'entrar')
  })
  const panel = card.querySelector('#painel')
  cadastro ? renderSignUp(panel) : renderSignIn(panel)
}

function switchTab(next) {
  tab = next
  const url = new URL(location.href)
  next === 'cadastro' ? url.searchParams.set('modo', 'cadastro') : url.searchParams.delete('modo')
  history.replaceState(null, '', url)
  renderTabs()
  document.getElementById(`tab-${tab}`).focus()
}

function wireGoogle(root) {
  root.querySelector('#google').addEventListener('click', async (e) => {
    if (blockedWithoutSupabase()) return
    try {
      const resultado = await busy(e.currentTarget, 'Entrando com o Google…', () => actions.google())
      if (resultado?.erro) toast(`O Google não concluiu o login: ${resultado.erro}`)
      else if (resultado?.ok || resultado?.fechou) conferirLoginGoogle()
    } catch (err) {
      toast(`Não foi possível entrar com Google: ${err.message}`)
    }
  })
}

// A janela do Google fechou. O login costuma chegar sozinho por onAuthChange;
// se ainda não chegou, confere a sessão salva (a janela grava no mesmo navegador).
function conferirLoginGoogle() {
  setTimeout(async () => {
    if (comSessao) return
    const session = await getSession().catch(() => null)
    if (session && !comSessao) route(session, 'SIGNED_IN')
  }, 400)
}

// ---------- Entrar ----------
function renderSignIn(panel) {
  panel.innerHTML = `
    <h1>Entre na sua conta</h1>
    <p class="lead">Acesse seus favoritos, pedidos e orçamentos.</p>
    ${googleButton('Continuar com Google')}
    ${divider('ou entre com e-mail ou CPF')}
    <form id="form" novalidate>
      ${field({ name: 'login', label: 'E-mail ou CPF', icon: icon.user, autocomplete: 'username', placeholder: 'voce@email.com ou 000.000.000-00', value: params.get('email') || '' })}
      ${field({ name: 'password', label: 'Senha', type: 'password', icon: icon.lock, autocomplete: 'current-password',
        extra: '<button type="button" class="text-link" id="esqueci">Esqueci minha senha</button>' })}
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Entrar</button>
    </form>
    ${notConfiguredNote()}
    <div class="new-here">
      <div><b>Novo por aqui?</b>
        <ul>
          <li>${icon.check}Favoritos salvos em qualquer aparelho</li>
          <li>${icon.check}Acompanhe pedidos e orçamentos</li>
          <li>${icon.check}Compre sem digitar seus dados de novo</li>
        </ul>
      </div>
      <button type="button" class="btn small" data-go="cadastro">Criar conta</button>
    </div>`

  wireGoogle(panel)
  panel.querySelector('[data-go]').addEventListener('click', () => switchTab('cadastro'))
  panel.querySelector('#esqueci').addEventListener('click', () => renderForgot(panel.querySelector('[name=login]').value))

  const form = panel.querySelector('#form')
  wireForm(form)
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    formError(form, '')
    const login = form.elements.login.value.trim()
    const ok = validate(form, {
      login: () => {
        if (!login) return 'Digite seu e-mail ou CPF.'
        if (login.includes('@')) return isEmail(login) ? '' : 'Confira o e-mail digitado.'
        if (TEST_MODE && /^[a-z][a-z0-9._-]*$/i.test(login)) return ''
        return isValidCpf(login) ? '' : 'CPF inválido. Confira os números.'
      },
      password: (i) => (i.value ? '' : 'Digite sua senha.'),
    })
    if (!ok || blockedWithoutSupabase()) return
    try {
      await busy(e.submitter, 'Entrando…', () =>
        login.includes('@') || /[a-z]/i.test(login) ? actions.email(login, form.elements.password.value) : actions.cpf(login, form.elements.password.value))
      if (actions.preview) startPreview('conectado')
    } catch (err) {
      formError(form, err.message)
      form.elements.password.select()
    }
  })
}

// ---------- Criar conta ----------
function renderSignUp(panel) {
  panel.innerHTML = `
    <h1>Crie sua conta</h1>
    <p class="lead">Leva menos de 1 minuto.</p>
    ${googleButton('Criar conta com Google')}
    ${divider('ou cadastre com e-mail')}
    <form id="form" novalidate>
      <div class="grid-2">
        ${field({ name: 'name', label: 'Nome completo', icon: icon.user, autocomplete: 'name', placeholder: 'Nome e sobrenome', max: 80 })}
        ${field({ name: 'email', label: 'E-mail', type: 'email', icon: icon.mail, autocomplete: 'email', placeholder: 'voce@email.com' })}
      </div>
      <div class="grid-2">
        ${field({ name: 'cpf', label: 'CPF', icon: icon.id, inputmode: 'numeric', placeholder: '000.000.000-00', max: 14 })}
        ${field({ name: 'phone', label: 'WhatsApp', type: 'tel', icon: icon.phone, inputmode: 'tel', autocomplete: 'tel-national', placeholder: '(31) 99999-9999', max: 16 })}
      </div>
      ${field({ name: 'password', label: 'Crie uma senha', type: 'password', icon: icon.lock, autocomplete: 'new-password', hint: 'Mínimo de 8 caracteres, com letras e números.', max: 72 })}
      <div class="meter" aria-hidden="true"><i></i><i></i><i></i></div>
      <label class="check"><input type="checkbox" name="terms">
        <span>Li e aceito os <a href="/termos/" target="_blank" rel="noopener">Termos de uso</a> e a <a href="/privacidade/" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>
      <span class="msg" id="m-terms"></span>
      <label class="check"><input type="checkbox" name="news"><span>Quero receber promoções e novidades por e-mail.</span></label>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Criar conta</button>
    </form>
    ${notConfiguredNote()}
    <p class="switch">Já tem conta? <button type="button" class="text-link strong" data-go="entrar">Entrar</button></p>`

  wireGoogle(panel)
  panel.querySelector('[data-go]').addEventListener('click', () => switchTab('entrar'))
  const form = panel.querySelector('#form')
  wireForm(form)
  const meter = panel.querySelector('.meter')
  form.elements.password.addEventListener('input', (e) => { meter.dataset.score = passwordScore(e.target.value) })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    formError(form, '')
    const f = form.elements
    const ok = validate(form, {
      name: (i) => (i.value.trim().split(/\s+/).length >= 2 ? '' : 'Digite nome e sobrenome.'),
      email: (i) => (isEmail(i.value) ? '' : 'Digite um e-mail válido.'),
      cpf: (i) => (isValidCpf(i.value) ? '' : 'CPF inválido. Confira os números.'),
      phone: (i) => (phoneDigits(i.value).length >= 10 ? '' : 'Digite o WhatsApp com DDD.'),
      password: (i) => (passwordScore(i.value) >= 2 ? '' : 'Use pelo menos 8 caracteres, com letras e números.'),
      terms: (i) => (i.checked ? '' : 'Aceite os termos para criar a conta.'),
    })
    if (!ok || blockedWithoutSupabase()) return
    try {
      await busy(e.submitter, 'Criando conta…', async () => {
        const email = f.email.value.trim().toLowerCase()
        const { needsConfirmation } = await actions.signUp({
          name: f.name.value.trim().replace(/\s+/g, ' '),
          email,
          password: f.password.value,
          phone: `55${phoneDigits(f.phone.value)}`,
          cpf: f.cpf.value,
          marketingOptIn: f.news.checked,
        })
        if (needsConfirmation) renderVerify(email)
        else if (actions.preview) startPreview('conectado')
      })
    } catch (err) {
      formError(form, err.message)
    }
  })
}

// ---------- Esqueci a senha ----------
function renderForgot(prefill = '') {
  card.innerHTML = `
    <button type="button" class="back-link" id="voltar">${icon.back}Voltar</button>
    <h1>Esqueceu a senha?</h1>
    <p class="lead">Digite o e-mail da sua conta e enviaremos um link para criar uma senha nova.</p>
    <form id="form" novalidate>
      ${field({ name: 'email', label: 'E-mail', type: 'email', icon: icon.mail, autocomplete: 'email', placeholder: 'voce@email.com', value: prefill.includes('@') ? prefill : '' })}
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Enviar link</button>
    </form>
    <p class="switch">Entra com CPF e não lembra o e-mail? <a class="text-link strong" href="https://ig.me/m/quartzostudio_3d" target="_blank" rel="noopener">Fale com a Quartzo</a></p>`
  card.querySelector('#voltar').addEventListener('click', () => { tab = 'entrar'; renderTabs() })
  const form = card.querySelector('#form')
  wireForm(form)
  form.elements.email.focus()
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = form.elements.email.value.trim()
    if (!validate(form, { email: () => (isEmail(email) ? '' : 'Digite um e-mail válido.') }) || blockedWithoutSupabase()) return
    try {
      await busy(e.submitter, 'Enviando…', () => actions.reset(email))
      renderMessage({
        icon: icon.send, title: 'Confira seu e-mail',
        text: `Se existir uma conta com <b>${esc(email)}</b>, você vai receber um link para criar uma senha nova. Veja também a pasta de spam.`,
      })
    } catch (err) {
      formError(form, err.message)
    }
  })
}

function renderVerify(email) {
  renderMessage({
    icon: icon.mail, title: 'Confirme seu e-mail',
    text: `Enviamos um link de confirmação para <b>${esc(email)}</b>. Abra o e-mail e clique no link para ativar sua conta. Veja também a pasta de spam.`,
  })
  const again = document.createElement('button')
  again.type = 'button'
  again.className = 'text-link center'
  again.textContent = 'Não chegou? Enviar de novo'
  again.addEventListener('click', async () => {
    again.disabled = true
    try {
      await actions.resend(email)
      toast('E-mail enviado de novo.')
    } catch (err) {
      toast(err.message)
    }
    setTimeout(() => { again.disabled = false }, 30_000)
  })
  card.append(again)
}

function renderMessage({ icon: ic, title, text, label = 'Voltar para o login', onOk, inbox = TEST_MODE && !actions.preview }) {
  card.innerHTML = `
    <div class="big-icon">${ic}</div>
    <h1>${title}</h1>
    <p class="lead">${text}</p>
    ${inbox ? '<a class="btn primary" href="/emails/" target="_blank">Abrir caixa de e-mails de teste</a>' : ''}
    <button type="button" class="btn" id="ok">${label}</button>`
  card.querySelector('#ok').addEventListener('click', onOk || (() => { tab = 'entrar'; renderTabs() }))
}

// ---------- Nova senha (link do e-mail) ----------
function renderNewPassword() {
  card.innerHTML = `
    <h1>Crie uma senha nova</h1>
    <p class="lead">Escolha uma senha que você não usa em outros sites.</p>
    <form id="form" novalidate>
      ${field({ name: 'password', label: 'Nova senha', type: 'password', icon: icon.lock, autocomplete: 'new-password', hint: 'Mínimo de 8 caracteres, com letras e números.', max: 72 })}
      <div class="meter" aria-hidden="true"><i></i><i></i><i></i></div>
      ${field({ name: 'confirm', label: 'Repita a nova senha', type: 'password', icon: icon.lock, autocomplete: 'new-password', max: 72 })}
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Salvar nova senha</button>
    </form>`
  const form = card.querySelector('#form')
  wireForm(form)
  const meter = card.querySelector('.meter')
  form.elements.password.addEventListener('input', (e) => { meter.dataset.score = passwordScore(e.target.value) })
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const pw = form.elements.password.value
    const ok = validate(form, {
      password: () => (passwordScore(pw) >= 2 ? '' : 'Use pelo menos 8 caracteres, com letras e números.'),
      confirm: (i) => (i.value === pw ? '' : 'As senhas não são iguais.'),
    })
    if (!ok) return
    try {
      await busy(e.submitter, 'Salvando…', () => actions.newPassword(pw))
      toast('Senha alterada!')
      history.replaceState(null, '', location.pathname + location.search)
      recovering = false
      actions.preview ? startPreview('conectado') : TEST_MODE ? finish(testSession()) : route(true)
    } catch (err) {
      formError(form, err.message)
    }
  })
}

// ---------- Completar cadastro (primeiro acesso pelo Google) ----------
function renderComplete(profile) {
  card.innerHTML = `
    <span class="eyebrow">Último passo</span>
    <h1>Complete seu cadastro</h1>
    <p class="lead">Com esses dados emitimos a nota e combinamos a entrega pelo WhatsApp.</p>
    <div class="who">${avatar(profile)}<div><b>${esc(profile.email)}</b><small>Conta conectada</small></div></div>
    <form id="form" novalidate>
      ${field({ name: 'name', label: 'Nome completo', icon: icon.user, autocomplete: 'name', value: profile.name, max: 80 })}
      <div class="grid-2">
        ${field({ name: 'cpf', label: 'CPF', icon: icon.id, inputmode: 'numeric', placeholder: '000.000.000-00', value: formatCpf(profile.cpf || ''), max: 14 })}
        ${field({ name: 'phone', label: 'WhatsApp', type: 'tel', icon: icon.phone, inputmode: 'tel', autocomplete: 'tel-national', placeholder: '(31) 99999-9999', value: formatPhone(profile.phone), max: 16 })}
      </div>
      <label class="check"><input type="checkbox" name="terms" ${profile.terms_accepted_at ? 'checked' : ''}>
        <span>Li e aceito os <a href="/termos/" target="_blank" rel="noopener">Termos de uso</a> e a <a href="/privacidade/" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>
      <span class="msg" id="m-terms"></span>
      <label class="check"><input type="checkbox" name="news" ${profile.marketing_opt_in ? 'checked' : ''}><span>Quero receber promoções e novidades por e-mail.</span></label>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Concluir cadastro</button>
    </form>
    <button type="button" class="text-link center" id="outra">Usar outra conta</button>`

  const form = card.querySelector('#form')
  wireForm(form)
  if (profile.cpf) form.elements.cpf.readOnly = true
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    formError(form, '')
    const f = form.elements
    const ok = validate(form, {
      name: (i) => (i.value.trim().split(/\s+/).length >= 2 ? '' : 'Digite nome e sobrenome.'),
      cpf: (i) => (isValidCpf(i.value) ? '' : 'CPF inválido. Confira os números.'),
      phone: (i) => (phoneDigits(i.value).length >= 10 ? '' : 'Digite o WhatsApp com DDD.'),
      terms: (i) => (i.checked ? '' : 'Aceite os termos para continuar.'),
    })
    if (!ok) return
    try {
      const saved = await busy(e.submitter, 'Salvando…', () => actions.save({
        name: f.name.value.trim().replace(/\s+/g, ' '),
        cpf: onlyDigits(f.cpf.value),
        phone: `55${phoneDigits(f.phone.value)}`,
        terms_accepted_at: profile.terms_accepted_at || new Date().toISOString(),
        marketing_opt_in: f.news.checked,
      }))
      toast('Cadastro concluído!')
      finish(saved)
    } catch (err) {
      formError(form, err.message)
    }
  })
  card.querySelector('#outra').addEventListener('click', () => actions.signOut())
}

function renderDone(profile) {
  card.innerHTML = `
    <div class="big-icon ok">${icon.check}</div>
    <h1>Olá, ${esc(firstName(profile.name) || 'tudo certo')}!</h1>
    <p class="lead">Você está conectado como <b>${esc(profile.email)}</b>.</p>
    <a class="btn primary" href="/conta/">Ir para minha conta</a>
    <a class="btn" href="${esc(lojaHref)}">Continuar na loja</a>
    <button type="button" class="text-link center" id="sair">Sair da conta</button>`
  card.querySelector('#sair').addEventListener('click', () => actions.signOut())
}

function renderBlocked() {
  card.innerHTML = `
    <div class="big-icon warn">${icon.info}</div>
    <h1>Esta conta está bloqueada</h1>
    <p class="lead">Fale com a Quartzo pelo Instagram para entender o que aconteceu.</p>
    <a class="btn" href="https://ig.me/m/quartzostudio_3d" target="_blank" rel="noopener">Falar com a Quartzo</a>
    <button type="button" class="text-link center" id="sair">Usar outra conta</button>`
  card.querySelector('#sair').addEventListener('click', () => actions.signOut())
}

// Equipe vai para o painel (não tem área de cliente). Cliente volta para a loja (?voltar=).
function finish(profile) {
  if (isStaff(profile) && !actions.preview) {
    card.innerHTML = '<p class="loading">Abrindo o painel…</p>'
    location.replace(voltar.startsWith('/admin') ? voltar : '/admin/')
    return
  }
  // O painel recusa quem não é da equipe: voltar para lá criaria um vai e vem sem fim.
  const refused = voltar.startsWith('/admin')
  if (!actions.preview && !refused) {
    card.innerHTML = '<p class="loading">Entrando…</p>'
    location.replace(voltar === '/' ? '/#inicio' : voltar)
    return
  }
  renderDone(profile)
  if (refused) toast('O painel é só para a equipe da Quartzo.')
}

// =====================================================================
// Fluxo real (Supabase)
// =====================================================================
let recovering = false
let comSessao = false

async function route(sessionOrTrue, event) {
  comSessao = Boolean(sessionOrTrue)
  if (event === 'PASSWORD_RECOVERY') {
    recovering = true
    return renderNewPassword()
  }
  if (recovering && event !== 'SIGNED_OUT') return
  recovering = false
  if (!sessionOrTrue) return renderTabs()
  card.innerHTML = '<p class="loading">Carregando sua conta…</p>'
  try {
    const profile = await getMyProfile()
    if (!profile) return renderTabs()
    if (profile.status === 'blocked') return renderBlocked()
    if (!isStaff(profile) && !isProfileComplete(profile)) return renderComplete(profile)
    finish(profile)
  } catch (err) {
    renderTabs()
    toast(`Não foi possível carregar sua conta: ${err.message}`)
  }
}

const saiuDaLista = (text) => renderMessage({
  icon: icon.check, title: 'Pronto, você saiu da lista', label: 'Ir para a loja', inbox: false, text, onOk: () => { location.href = '/#inicio' },
})

/** Link "não quero mais receber" dos e-mails de promoção. */
async function descadastrar(codigo) {
  const url = new URL(location.href)
  url.searchParams.delete('descadastrar')
  history.replaceState(null, '', url)
  card.innerHTML = '<p class="loading">Abrindo o link…</p>'
  const { data, error } = await supabase.rpc('descadastrar', { codigo })
  if (data) saiuDaLista('Não vamos mais enviar promoções para o seu e-mail.')
  else renderMessage({ icon: icon.info, title: 'Não deu para abrir o link', text: error && error.code !== '22P02' ? 'Tente de novo em alguns minutos.' : 'Este link é inválido.', inbox: false })
}

// =====================================================================
// Janela do login com Google (?janela=abrindo, depois ?janela=google na volta)
// =====================================================================
async function modoJanela(estado) {
  document.documentElement.classList.add('janela')
  if (estado !== 'google') {
    card.innerHTML = '<p class="loading">Abrindo o Google…</p>'
    return
  }
  card.innerHTML = '<p class="loading">Entrando…</p>'
  // O Google ou o Supabase podem voltar com erro (ex.: a pessoa clicou em "Cancelar").
  const volta = new URLSearchParams(`${location.search.slice(1)}&${location.hash.slice(1)}`)
  let erro = volta.get('error_description') || volta.get('error') || ''
  if (!erro) {
    const session = await getSession().catch((e) => { erro = e.message; return null })
    if (!session && !erro) erro = 'O login não foi concluído.'
  }
  const quemAbriu = window.opener && !window.opener.closed ? window.opener : null
  try { quemAbriu?.postMessage({ tipo: GOOGLE_JANELA_MSG, erro }, location.origin) } catch { /* a página do site mudou de endereço */ }

  if (erro) {
    renderMessage({
      icon: icon.info, title: 'Não deu para entrar', text: esc(erro), inbox: false,
      ...(quemAbriu ? { label: 'Fechar janela', onOk: () => window.close() } : { label: 'Voltar para o login', onOk: () => location.replace(here) }),
    })
    return
  }
  if (!quemAbriu) {
    // Sem a página do site por perto (a janela virou aba): segue o login aqui mesmo.
    location.replace(here)
    return
  }
  renderMessage({ icon: icon.check, title: 'Pronto!', text: 'Você entrou. Esta janela vai fechar sozinha.', label: 'Fechar janela', inbox: false, onOk: () => window.close() })
  setTimeout(() => window.close(), 700)
}

// =====================================================================
// Modo de teste: links dos e-mails (?confirmar=, ?nova-senha=, ?descadastrar=)
// =====================================================================
async function startLocal() {
  const link = ['confirmar', 'nova-senha', 'descadastrar'].find((k) => params.has(k))
  if (!link) {
    const session = testSession()
    return session ? finish(session) : renderTabs()
  }
  const token = params.get(link)
  const url = new URL(location.href)
  url.searchParams.delete(link)
  history.replaceState(null, '', url)
  card.innerHTML = '<p class="loading">Abrindo o link…</p>'
  try {
    if (link === 'confirmar') {
      const { perfil, promocao } = await local('confirmar', { token })
      setTestSession(perfil)
      renderMessage({
        icon: icon.check, title: 'E-mail confirmado!', label: 'Continuar', onOk: () => finish(perfil), inbox: promocao,
        text: `Sua conta está ativa, ${esc(firstName(perfil.name))}.${promocao ? ' Também enviamos os itens em promoção.' : ''}`,
      })
    } else if (link === 'nova-senha') {
      await local('conferir-senha', { token })
      actions.newPassword = async (password) => { setTestSession((await local('nova-senha', { token, password })).perfil) }
      renderNewPassword()
    } else {
      const { email } = await local('descadastrar', { token })
      const session = testSession()
      if (session?.email === email) setTestSession({ ...session, marketing_opt_in: false })
      saiuDaLista(`Não vamos mais enviar promoções para <b>${esc(email)}</b>.`)
    }
  } catch (err) {
    renderMessage({ icon: icon.info, title: 'Não deu para abrir o link', text: esc(err.message), inbox: false })
  }
}

// =====================================================================
// Prévia local (só no `npm run dev`): /entrar/?previa=<tela>
// =====================================================================
function startPreview(state) {
  const fake = {
    email: 'cliente@gmail.com', name: 'Maria Souza', avatar_url: '', phone: '', cpf: null,
    role: 'cliente', status: 'active', terms_accepted_at: null, marketing_opt_in: false,
  }
  const wait = () => new Promise((r) => setTimeout(r, 600))
  actions = {
    preview: true,
    google: async () => { await wait(); toast('Prévia: aqui abriria o Google.'); startPreview('completar') },
    email: async (_e, pw) => { await wait(); if (pw !== 'quartzo123') throw new Error('E-mail ou senha incorretos.') },
    cpf: async (_c, pw) => { await wait(); if (pw !== 'quartzo123') throw new Error('CPF ou senha incorretos.') },
    signUp: async () => { await wait(); return { needsConfirmation: true } },
    reset: async () => { await wait() },
    resend: async () => { await wait() },
    newPassword: async () => { await wait() },
    save: async (fields) => { await wait(); return { ...fake, ...fields } },
    signOut: async () => { toast('Prévia: conta desconectada.'); startPreview('entrar') },
  }
  const states = ['entrar', 'cadastro', 'esqueci', 'verificar', 'nova-senha', 'completar', 'conectado', 'bloqueado']
  let bar = document.querySelector('.devbar')
  if (!bar) {
    bar = document.createElement('nav')
    bar.className = 'devbar'
    bar.setAttribute('aria-label', 'Prévia das telas')
    document.body.append(bar)
  }
  bar.innerHTML = '<span>Prévia</span>' + states
    .map((s) => `<a href="?previa=${s}" ${s === state ? 'aria-current="page"' : ''}>${s}</a>`).join('')

  if (state === 'entrar' || state === 'cadastro') { tab = state; renderTabs() }
  else if (state === 'esqueci') renderForgot()
  else if (state === 'verificar') renderVerify('maria@gmail.com')
  else if (state === 'nova-senha') renderNewPassword()
  else if (state === 'completar') renderComplete(fake)
  else if (state === 'conectado') renderDone({ ...fake, cpf: '52998224725', phone: '5531999999999', terms_accepted_at: 'x' })
  else renderBlocked()
}

// =====================================================================
// Início
// =====================================================================
if (import.meta.env.DEV && params.has('previa')) startPreview(params.get('previa'))
else if (TEST_MODE) startLocal()
else if (!isSupabaseConfigured) renderTabs()
else if (params.has('janela')) modoJanela(params.get('janela'))
else if (params.has('descadastrar')) descadastrar(params.get('descadastrar'))
else onAuthChange(route)
