// Porta de entrada do painel: login com Google e checagem de perfil da equipe.
// As telas do painel (docs/mocks/admin.html) entram aqui depois que o login funcionar.
import { isSupabaseConfigured } from '../lib/supabase.js'
import { ROLE_LABELS, getMyProfile, isStaff, onAuthChange, signInWithGoogle, signOut } from '../lib/auth.js'

const view = document.getElementById('view')

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function render(html) {
  view.innerHTML = html
}

function renderNotConfigured() {
  render(`
    <h1>Supabase ainda não configurado</h1>
    <p>Copie <code>.env.example</code> para <code>.env</code> e preencha a URL e a chave pública do projeto.
    O passo a passo está em <code>docs/SETUP.md</code>.</p>`)
}

function renderLogin(message = '') {
  render(`
    <h1>Entrar no painel</h1>
    <p>Use a conta Google cadastrada pela equipe Quartzo.</p>
    ${message ? `<p><span class="badge warn">${escapeHtml(message)}</span></p>` : ''}
    <button class="btn primary" id="google">Entrar com Google</button>`)
  document.getElementById('google').addEventListener('click', async () => {
    try {
      await signInWithGoogle(window.location.origin + '/admin/login.html')
    } catch (err) {
      renderLogin(err.message)
    }
  })
}

function renderProfile(profile) {
  const staff = isStaff(profile)
  render(`
    <div class="who">
      ${profile.avatar_url ? `<img src="${escapeHtml(profile.avatar_url)}" alt="" referrerpolicy="no-referrer" />` : ''}
      <div><b>${escapeHtml(profile.name || profile.email)}</b><small>${escapeHtml(profile.email)}</small></div>
    </div>
    ${staff
      ? `<p><span class="badge">${escapeHtml(ROLE_LABELS[profile.role])}</span></p>
         <p>Login funcionando. As telas do painel (pedidos, produtos, filtros, usuários e configurações) entram aqui.</p>`
      : `<p><span class="badge warn">Sem acesso ao painel</span></p>
         <p>Esta conta não faz parte da equipe. Peça a um administrador para liberar o seu e-mail.</p>`}
    <button class="btn" id="logout">Sair</button>`)
  document.getElementById('logout').addEventListener('click', () => signOut())
}

async function refresh(session) {
  if (!session) return renderLogin()
  try {
    const profile = await getMyProfile()
    if (!profile) return renderLogin()
    if (profile.status === 'blocked') return renderLogin('Esta conta está bloqueada.')
    renderProfile(profile)
  } catch (err) {
    renderLogin(`Não foi possível ler o perfil: ${err.message}`)
  }
}

if (!isSupabaseConfigured) renderNotConfigured()
else onAuthChange(refresh)
