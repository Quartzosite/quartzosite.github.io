// Modo de teste local: login sem Supabase, só no `npm run dev`.
// As contas, os e-mails e as promoções ficam no servidor local (dev/servidor-local.js).
// No site publicado (build) TEST_MODE é sempre false e nada daqui funciona.
import { isSupabaseConfigured } from './supabase.js'

export const TEST_MODE = import.meta.env.DEV && !isSupabaseConfigured

const KEY = 'quartzo-sessao-teste'

/** Perfil da conta de teste logada (ou null). */
export function testSession() {
  if (!TEST_MODE) return null
  try {
    return JSON.parse(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function setTestSession(profile) {
  localStorage.setItem(KEY, JSON.stringify(profile))
  return profile
}

/** Chama o servidor local de testes (a sessão vai junto). */
export async function local(rota, corpo = {}) {
  if (import.meta.env.DEV && TEST_MODE) {
    const resposta = await fetch(`/__local/${rota}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessao: testSession()?.sessao, ...corpo }),
    })
    const json = await resposta.json().catch(() => ({ erro: 'Reinicie o npm run dev para usar o servidor local de testes.' }))
    if (!resposta.ok || json.erro) throw new Error(json.erro || 'O servidor local de testes não respondeu.')
    return json
  }
  throw new Error('Modo de teste desligado.')
}

/** Entra com uma conta de teste (login = usuário, e-mail ou CPF). */
export async function testSignIn(login, password) {
  return setTestSession((await local('entrar', { login, password })).perfil)
}

export function testSignOut() {
  localStorage.removeItem('quartzo-account')
  localStorage.removeItem(KEY)
}

/** Atualiza dados do perfil de teste (Meus dados). */
export async function testUpdateProfile(fields) {
  return setTestSession((await local('perfil', { fields })).perfil)
}
