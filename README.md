# Quartzo Gráfica & Studio — site

Site oficial da **Quartzo Gráfica & Studio**: loja online e painel de gestão.
Publicado com GitHub Pages em https://quartzosite.github.io

Instagram: [@quartzostudio_3d](https://www.instagram.com/quartzostudio_3d/)

## Stack

- **Vite** (HTML/CSS/JS, sem framework), site multipágina
- **Supabase**: Postgres, Auth (login com Google) e Storage (fotos e arquivos dos clientes)
- **GitHub Pages** via GitHub Actions

## Estrutura

| Caminho | O que é |
|---|---|
| `index.html` + `src/loja/` + `public/js/loja.js` | Loja (catálogo = anúncios do Mercado Livre; login com Google em `src/loja/conta.js`) |
| `admin/index.html` + `src/painel/` + `public/js/painel*.js` | Painel da equipe: compras, orçamentos, suporte, produtos, filtros, cupons, usuários, equipe e configurações. Os dados vêm do servidor local (só no `npm run dev`; falta ligar ao Supabase) |
| `entrar/index.html` + `src/entrar/` | Login e cadastro de clientes: Google, e-mail + senha ou CPF + senha; esqueci a senha. Prévia local: `/entrar/?previa=entrar` (senha de teste `quartzo123`) |
| `supabase/functions/login-cpf/` | Edge Function do login por CPF |
| `src/loja/minha-area.js` | Resumo da conta (pedido em andamento, benefícios, atalhos) no topo da loja, para o cliente logado |
| `conta/index.html` + `src/conta/` | Painel do cliente com menu lateral: visão geral, pedidos, favoritos, carteira, cupons, suporte (caixa de entrada), dados e endereços |
| `src/lib/notificacoes.js` | Notificações do cliente: sino na loja e no painel, lidas e não lidas |
| `src/lib/ui.js` | Ícones e funções de interface usados pela página inicial e pelo painel |
| `src/emails/modelos.js` | Modelos dos e-mails: confirmar e-mail, senha, comprovante e promoções |
| `dev/` | Servidor local de testes: `servidor-local.js` (contas, e-mails, compras, produtos) e `rotas-painel.js` (painel e conta do cliente). Só no `npm run dev` |
| `src/painel/acesso.js` | Trava do painel: só a equipe entra em `/admin/` |
| `docs/CONTAS-DE-TESTE.md` | Contas de admin e cliente para testar no computador |
| `admin/login.html` + `src/login/` | Login do painel com Google + checagem de perfil da equipe |
| `src/lib/` | Cliente Supabase (`supabase.js`) e login (`auth.js`) |
| `public/img/` | Imagens do site (trocar seguindo `docs/IMAGENS.md`); logo oficial em `public/img/marca/` |
| `public/js/pagamento.js` | Compra simulada (Pix, cartão e boleto falsos), só no `npm run dev` |
| `public/js/cupom.js` | Escolha de cupom no carrinho e na página do produto |
| `public/js/destaques.js` | Card de destaques que rola no topo da loja (os slides ficam em `index.html`) |
| `public/js/catalogo-ml.js` | Os 12 anúncios do Mercado Livre (preço, fotos e link), usados pela loja e pelo painel; fotos em `public/img/ml/` |
| `supabase/migrations/` | Banco: tabelas, regras de acesso (RLS) e buckets do Storage |
| `supabase/seed.sql` | Categorias, coleções, cores, filtros e dois produtos para teste |
| `docs/SETUP.md` | Passo a passo: Supabase, Google, primeiro admin e deploy |
| `docs/mocks/` | Mocks originais da loja e do painel (referência de design) |
| `docs/em-construcao.html` | Página "em construção" que está no ar hoje |

## Comandos

```powershell
npm install
npm run dev        # http://localhost:5173
npm run build      # gera dist/
npm run db:start   # Supabase local (Docker)
npm run db:reset   # recria o banco local com migrations + seed
npm run db:push    # aplica as migrations no projeto Supabase ligado
```

## Banco de dados (resumo)

- `profiles`: clientes e equipe, criados no primeiro login com Google. Papéis: `admin`, `atendimento`, `producao`, `cliente`.
- `staff_invites`: e-mails liberados para a equipe antes do primeiro login.
- `products`, `categories`, `collections`, `colors`, `catalog_filters`, `catalog_filter_options`: catálogo.
- `orders`, `order_items`, `order_events`, `order_totals` (view): pedidos. O cliente cria pela função `place_order`, que pega o preço do banco.
- `quotes`: orçamentos.
- `favorites`: favoritos.
- `store_settings`: contato, endereço e horários.
- `activity_log`: atividade do painel.
- Colunas `external_*_id`: ligação futura com o app desktop **Quartzo — Gestão & Controle**.
