// Trava do painel: só a equipe (admin, atendimento, produção) entra em /admin/.
// Quem não estiver logado como equipe vai para /entrar/ e volta para cá depois do login.
import { isSupabaseConfigured } from '../lib/supabase.js'
import { ROLE_LABELS, getMyProfile, isStaff, signOut } from '../lib/auth.js'
import { painelSupabase } from './supabase.js'
import { TEST_MODE, local, testSession, testSignOut } from '../lib/teste.js'

// Os dados do painel (public/js/painel.js e painel-gestao.js) vêm do Supabase ou do servidor local de testes.
if (TEST_MODE) window.QuartzoLocal = local
else if (isSupabaseConfigured) {
  window.QuartzoLocal = painelSupabase
  window.QuartzoSemEmail = true // sem caixa de teste e sem convites por e-mail (os outros saem pela fila)
}

async function currentProfile() {
  if (TEST_MODE) return testSession()
  if (!isSupabaseConfigured) return null
  try {
    return await getMyProfile()
  } catch {
    return null
  }
}

function goToLogin() {
  location.replace(`/entrar/?voltar=${encodeURIComponent('/admin/' + location.hash)}`)
}

async function sair() {
  if (TEST_MODE) testSignOut()
  else await signOut().catch(() => {})
  location.href = '/entrar/'
}

currentProfile().then((profile) => {
if (!isStaff(profile)) {
  goToLogin()
} else {
  // Mostra quem está usando o painel no topo.
  const name = profile.name || profile.email
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  document.getElementById('profileName').textContent = name
  document.getElementById('profileInitials').textContent = initials
  const roleLabel = document.querySelector('.profile-copy small')
  if (roleLabel) roleLabel.textContent = ROLE_LABELS[profile.role] || ''

  // Botão "Sair" no rodapé do menu lateral.
  const footer = document.querySelector('.sidebar-footer')
  if (footer && !document.getElementById('sairPainel')) {
    const button = document.createElement('button')
    button.id = 'sairPainel'
    button.className = 'btn ghost'
    button.innerHTML = '<span aria-hidden="true">↩</span><span>Sair do painel</span>'
    button.addEventListener('click', sair)
    footer.append(button)
  }
  document.getElementById('travaPainel')?.remove()
  window.iniciarPainel()
}
})
