# Configuração do ambiente — Supabase + login com Google

Faça estes passos uma vez, no computador que vai administrar o projeto.
Nenhuma chave secreta vai para o git: elas ficam no Supabase, no Google Cloud e nos secrets do GitHub.

## 1. Criar o projeto no Supabase

1. Em https://supabase.com, crie um projeto (região **South America (São Paulo)**).
2. Em **Project Settings › API**, anote:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / publishable key** → `VITE_SUPABASE_ANON_KEY` (é pública; quem protege os dados são as regras RLS)
3. Criar as tabelas. Use uma das duas opções:
   - **CLI (recomendado):**
     ```powershell
     npx supabase login
     npx supabase link --project-ref SEU-PROJECT-REF
     npm run db:push
     ```
   - **Manual:** no **SQL Editor**, cole e rode cada arquivo de `supabase/migrations/`, na ordem do nome. Não rode `supabase/seed.sql` no projeto real: ele cria as contas de teste.

## 2. Criar o login com Google (Google Cloud Console)

1. Em https://console.cloud.google.com, crie um projeto ("Quartzo Site").
2. **APIs e serviços › Tela de consentimento OAuth**: tipo **Externo**, nome "Quartzo Gráfica & Studio", e-mail de suporte e logo.
3. **APIs e serviços › Credenciais › Criar credenciais › ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**
   - **Origens JavaScript autorizadas:** `https://quartzosite.github.io` e `http://localhost:5173`
   - **URIs de redirecionamento autorizados:** `https://SEU-PROJETO.supabase.co/auth/v1/callback`
     (para o Supabase local, adicione também `http://127.0.0.1:54321/auth/v1/callback`)
4. Copie o **Client ID** e o **Client secret**.

## 3. Ligar o Google no Supabase

1. **Authentication › Sign In / Providers › Google**: ative e cole o Client ID e o Client secret.
2. **Authentication › URL Configuration**:
   - **Site URL:** `https://quartzosite.github.io`
   - **Redirect URLs:** `https://quartzosite.github.io/**` e `http://localhost:5173/**`

## 3.1 Login com e-mail/senha e com CPF/senha

1. **Authentication › Sign In / Providers › Email**: deixe ativo, com **Confirm email** ligado.
   Em **Password**, use no mínimo **8 caracteres** (igual à validação da página).
2. **Authentication › Emails**: cole os modelos de `supabase/templates/` ("Confirm signup" = `confirmar-email.html`,
   "Reset password" = `redefinir-senha.html`). Se mudar `src/emails/modelos.js`, rode `npm run emails:supabase`.
3. Publique a função de login por CPF (o Supabase não faz login por CPF sozinho):
   ```powershell
   npx supabase functions deploy login-cpf --no-verify-jwt
   ```
   Ela usa as variáveis `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`,
   que o Supabase já coloca automaticamente. Ela nunca devolve o e-mail da conta ao navegador e
   bloqueia o CPF por 15 minutos depois de 5 senhas erradas.

## 3.2 E-mails da loja (Gmail)

Os e-mails saem pela conta Google da Quartzo (`smtp.gmail.com`, porta 465), com uma **Senha de app**. A senha fica só em
`.env.local` (fora do git) e nos segredos do Supabase. Nunca no código, no chat ou com prefixo `VITE_`.

**Senha de app:** conta Google › Segurança › Verificação em duas etapas (ligue) › https://myaccount.google.com/apppasswords ›
nome "Site Quartzo" › Criar. Se a senha da conta Google mudar, as senhas de app são canceladas: crie outra.

**No computador:** crie `.env.local` na raiz do projeto e reinicie o `npm run dev`. A caixa `/emails/` mostra o que saiu e os erros.

```
EMAIL_REAL=1
EMAIL_PERMITIDOS=seu-email-de-teste@gmail.com
GMAIL_USUARIO=quartzo.gs@gmail.com
GMAIL_SENHA_APP=
```

Só os endereços de `EMAIL_PERMITIDOS` recebem. Sem `EMAIL_REAL=1`, nada sai. Os links desses e-mails apontam para o site
publicado, então os códigos de teste (confirmar conta, senha) não funcionam nele.

**No site publicado** (nesta ordem):

1. `npx.cmd supabase db push` (cria a fila; não envia nada).
2. `npx.cmd supabase secrets set --env-file .env.local`. Aqui `EMAIL_PERMITIDOS` também vale: comece com o seu e-mail e
   troque por `EMAIL_PERMITIDOS=*` quando quiser liberar para todos. Vazio = nada sai.
3. `npx.cmd supabase functions deploy enviar-emails` e `npx.cmd supabase functions deploy descadastrar`.
4. No SQL Editor, rode `supabase/ligar-emails.sql`. O que já estava na fila é cancelado e o envio passa a rodar a cada minuto.

O que a fila faz: um e-mail por vez; até 5 tentativas se faltar conexão; para 1 hora se a senha for recusada e 24 horas se o
Gmail avisar que o limite acabou; no máximo 400 e-mails por dia, dos quais 300 de promoção (o Gmail comum permite uns 500).
Promoções saem em lotes de até 10 por minuto, só para quem aceitou e confirmou o e-mail, com link de descadastro.
Os comandos para ver a fila e desligar estão no fim de `supabase/ligar-emails.sql`.

**E-mails de conta** (confirmar e senha nova): **Authentication › Emails › SMTP Settings** › Enable custom SMTP. Remetente
`quartzo.gs@gmail.com`, nome `Quartzo Gráfica & Studio`, host `smtp.gmail.com`, porta `465`, usuário `quartzo.gs@gmail.com`,
senha = a senha de app. Depois cole os modelos (3.1, passo 2).

## 4. Definir o primeiro administrador

O painel só abre para contas da equipe. Antes do primeiro login, rode no **SQL Editor**:

```sql
insert into public.staff_invites (email, role) values ('seu-email@gmail.com', 'admin');
```

Ao entrar com esse Google, o perfil já nasce como **admin**. Os outros membros entram do mesmo jeito,
com o papel `atendimento` ou `producao`. Depois do primeiro administrador, a equipe é convidada em **Painel › Equipe**. O cargo só vale com o e-mail confirmado.
Se a pessoa já tinha entrado antes como cliente:

```sql
update public.profiles set role = 'atendimento' where email = 'pessoa@gmail.com';
```

## 5. Rodar o site no computador

```powershell
npm install
copy .env.example .env   # e preencha a URL e a chave do passo 1
npm run dev              # http://localhost:5173
```

- Loja: http://localhost:5173
- Painel: http://localhost:5173/admin/
- Entrar / criar conta (clientes): http://localhost:5173/entrar/
  (sem Supabase, veja as telas com `?previa=entrar`, `cadastro`, `completar`, `conectado` ou `bloqueado`)
- Login do painel com Google: http://localhost:5173/admin/login.html

**Opcional: Supabase local (precisa do Docker Desktop aberto)**

```powershell
copy supabase\.env.example supabase\.env   # Client ID/secret do Google, se quiser testar o login
npm run db:start                            # sobe Postgres, Auth e Storage locais e mostra URL e chave
npm run db:reset                            # recria o banco com migrations + seed
```

## 6. Publicar no GitHub Pages

1. No GitHub: **Settings › Pages › Source = GitHub Actions**.
2. **Settings › Secrets and variables › Actions**: crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Cada push na `main` publica o site (`.github/workflows/deploy.yml`).

> Atenção: depois do passo 1, um push na `main` sem o workflow troca o site.
> Faça o merge da branch de trabalho só quando a loja estiver pronta para ir ao ar.
