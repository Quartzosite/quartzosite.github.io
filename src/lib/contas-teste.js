// Contas de TESTE do modo local (npm run dev sem Supabase). Ver docs/CONTAS-DE-TESTE.md.
// Só o servidor local (dev/servidor-local.js) lê este arquivo: ele não vai para o site publicado.
export const CONTAS_TESTE = [
  {
    login: ['admin', 'admin@quartzo.test'],
    password: 'quartzo',
    profile: {
      id: 'teste-admin',
      email: 'admin@quartzo.test',
      name: 'Equipe Quartzo',
      avatar_url: '',
      phone: '5531900000000',
      cpf: '11144477735',
      role: 'admin',
      status: 'active',
      terms_accepted_at: '2026-12-01T12:00:00Z',
      marketing_opt_in: false,
    },
  },
  {
    login: ['cliente', 'cliente@quartzo.test', '52998224725'],
    password: 'cliente123',
    profile: {
      id: 'teste-cliente',
      email: 'cliente@quartzo.test',
      name: 'Maria Souza',
      avatar_url: '',
      phone: '5531987654321',
      cpf: '52998224725',
      role: 'cliente',
      status: 'active',
      terms_accepted_at: '2026-11-20T15:30:00Z',
      marketing_opt_in: true,
    },
  },
]
