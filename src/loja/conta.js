// Ponte entre o login (Supabase ou modo de teste) e o script da loja (public/js/loja.js).
// A loja chama window.QuartzoConta.entrar()/sair(); aqui avisamos a loja com setContaQuartzo().
import { isSupabaseConfigured } from '../lib/supabase.js'
import { getMyProfile, isStaff, onAuthChange, signInWithGoogle, signOut } from '../lib/auth.js'
import { TEST_MODE, local, testSession } from '../lib/teste.js'
import { iniciarLojaLogada } from './inicio-logado.js'
import { api } from '../conta/dados.js'
import { registrarPedido, pedirOrcamento, favoritar, favoritosDaConta } from './supabase.js'

window.QuartzoConta = {
  configured: isSupabaseConfigured,
  // O Google volta por /entrar/ (cadastro do primeiro acesso) e de lá segue para `voltar`.
  entrar: (voltar = '/') => signInWithGoogle(`${location.origin}/entrar/?voltar=${encodeURIComponent(voltar)}`),
  sair: () => signOut(),
  /** Pedido combinado pelo WhatsApp: no Supabase fica registrado na conta; no modo de teste sai um e-mail. */
  enviarPedido: async (pedido) => (TEST_MODE ? { email: (await local('pedido', { pedido })).email } : isSupabaseConfigured ? { code: await registrarPedido(pedido) } : {}),
  /** Coração da loja: salva na conta. */
  favoritar: async (id, salvo) => { if (isSupabaseConfigured) await favoritar(id, salvo) },
  /** Compra simulada (public/js/pagamento.js): só no modo de teste. */
  simular: TEST_MODE,
  enderecos: () => api.addresses(),
  salvarEndereco: (address) => api.saveAddress(address),
  comprar: async (dados) => (await local('comprar', dados)).pedido,
  /** Pedido de orçamento: vai para o painel da equipe. Devolve o código (ORC-…) ou ''. */
  orcamento: async (dados) => (TEST_MODE ? (await local('orcamento-pedir', dados)).code : isSupabaseConfigured ? await pedirOrcamento(dados) : ''),
  pedido: async (code) => (await api.orders()).find((o) => o.code === code && o.simulado),
  pagarSimulado: async (code) => (await local('pagar-simulado', { code })).pedido,
  /** Cupons disponíveis da conta e "tenho um código" (public/js/cupom.js). */
  cupons: async () => (await api.coupons()).available,
  adicionarCupom: (code) => api.addCoupon(code),
  /** WhatsApp do cadastro, para preencher o orçamento. */
  telefone: async () => (TEST_MODE ? testSession() : isSupabaseConfigured ? await getMyProfile() : null)?.phone || '',
}

// Visitante que pediu orçamento volta do login com ?orcamento=<serviço>: reabre a janela.
function reopenQuote(account) {
  const url = new URL(location.href)
  const type = url.searchParams.get('orcamento')
  if (type === null) return
  url.searchParams.delete('orcamento')
  history.replaceState(null, '', url)
  if (account) window.openQuote?.(type)
}

// Veio do Suporte (/conta/) pelo botão do WhatsApp: abre a janela de conversa.
function openWhatsAppFromLink() {
  const url = new URL(location.href)
  if (!url.searchParams.has('whatsapp')) return
  url.searchParams.delete('whatsapp')
  history.replaceState(null, '', url)
  window.openWhatsApp?.('Olá, Quartzo! Preciso de ajuda.')
}

function setAccount(account) {
  window.setContaQuartzo?.(account)
  reopenQuote(account)
  openWhatsAppFromLink()
}

if (TEST_MODE) {
  if (window.LOJA_PAINEL?.allowPurchases !== false) document.documentElement.classList.add('simula')
  const p = testSession()
  setAccount(p ? { email: p.email, name: p.name, avatar: p.avatar_url, staff: isStaff(p) } : null)
} else if (isSupabaseConfigured) {
  onAuthChange(async (session) => {
    const user = session?.user
    const meta = user?.user_metadata ?? {}
    const staff = user ? isStaff(await getMyProfile().catch(() => null)) : false
    // Os favoritos da conta valem em qualquer aparelho.
    if (user && !staff) {
      const ids = await favoritosDaConta().catch(() => null)
      if (ids) localStorage.setItem(`quartzo-favorites-${user.email}`, JSON.stringify(ids))
    }
    setAccount(user
      ? { email: user.email, name: meta.full_name || meta.name || user.email.split('@')[0], avatar: meta.avatar_url || meta.picture || '', staff }
      : null)
  })
}

// Menu da conta no topo da loja.
iniciarLojaLogada()
