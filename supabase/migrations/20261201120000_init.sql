-- =====================================================================
-- Quartzo Gráfica & Studio — esquema inicial da loja e do painel
-- Fonte: docs/mocks/loja.html e docs/mocks/admin.html
--
-- Convenções
--   * Dinheiro em centavos (integer), como no app desktop Quartzo.
--   * Valores de status em inglês (iguais aos mocks); rótulos em PT ficam no front.
--   * external_*_id: ligação futura com o app desktop "Quartzo — Gestão & Controle".
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.user_role            as enum ('admin', 'atendimento', 'producao', 'cliente');
create type public.user_status          as enum ('active', 'blocked');
create type public.product_status       as enum ('draft', 'active', 'archived');
create type public.product_availability as enum ('ready', 'made_to_order');
create type public.order_status         as enum ('new', 'waiting_art', 'approved', 'production', 'ready', 'delivered', 'cancelled');
create type public.order_priority       as enum ('urgent', 'high', 'normal', 'low');
create type public.payment_status       as enum ('pending', 'partial', 'paid', 'refunded');
create type public.delivery_type        as enum ('pickup', 'delivery');
create type public.order_source         as enum ('site', 'manual', 'whatsapp', 'instagram', 'desktop');
create type public.filter_type          as enum ('select', 'multiselect', 'color', 'range');
create type public.filter_field         as enum ('category', 'collection', 'availability', 'colors', 'price');
create type public.quote_status         as enum ('new', 'answered', 'converted', 'discarded');

-- ---------------------------------------------------------------------
-- Utilitário: updated_at automático
-- ---------------------------------------------------------------------
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Perfis (clientes e equipe). Um por usuário do Supabase Auth (login Google).
-- ---------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  email                text not null unique,
  name                 text not null default '',
  avatar_url           text not null default '',
  phone                text not null default '',            -- WhatsApp
  role                 public.user_role   not null default 'cliente',
  status               public.user_status not null default 'active',
  external_customer_id integer,                              -- customers.id no app desktop
  last_login_at        timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- E-mails liberados para a equipe ANTES do primeiro login.
-- Ao entrar com Google, o perfil já nasce com o papel daqui.
create table public.staff_invites (
  email      text primary key check (email = lower(email)),
  role       public.user_role not null check (role <> 'cliente'),
  created_at timestamptz not null default now()
);

-- Funções de permissão (security definer: leem profiles sem esbarrar no RLS).
create function public.current_role_name() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.status = 'active'
$$;

create function public.has_role(roles public.user_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_role_name() = any (roles), false)
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role(array['admin', 'atendimento', 'producao']::public.user_role[])
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role(array['admin']::public.user_role[])
$$;

-- Cria o perfil no primeiro login com Google.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  invited public.user_role;
begin
  select i.role into invited from public.staff_invites i where i.email = lower(new.email);
  insert into public.profiles (id, email, name, avatar_url, role, last_login_at)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture', ''),
    coalesce(invited, 'cliente'),
    now()
  );
  if invited is not null then
    delete from public.staff_invites where email = lower(new.email);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at then
    update public.profiles set last_login_at = new.last_sign_in_at where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_user_login after update of last_sign_in_at on auth.users
  for each row execute function public.handle_user_login();

-- Proteções do mock: só admin muda papel/status; sempre sobra 1 admin ativo;
-- ninguém rebaixa ou bloqueia a si mesmo.
create function public.guard_profile_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status
      or new.email is distinct from old.email
      or new.external_customer_id is distinct from old.external_customer_id) then
    -- auth.uid() nulo = SQL Editor / service role (manutenção): liberado.
    if (select auth.uid()) is not null and not public.is_admin() then
      raise exception 'Apenas administradores podem alterar papel, status, e-mail ou vínculo com o app.';
    end if;
    if (select auth.uid()) = old.id and (new.role <> 'admin' or new.status <> 'active') and old.role = 'admin' then
      raise exception 'Você não pode rebaixar ou bloquear a sua própria conta.';
    end if;
    if old.role = 'admin' and old.status = 'active'
       and (new.role <> 'admin' or new.status <> 'active')
       and (select count(*) from public.profiles where role = 'admin' and status = 'active') <= 1 then
      raise exception 'A loja precisa de pelo menos um administrador ativo.';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_changes();

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
create table public.categories (
  id          bigint generated always as identity primary key,
  slug        text not null unique,
  name        text not null unique,
  subtitle    text not null default '',       -- "Impressos e comunicação"
  position    integer not null default 0,
  active      boolean not null default true
);

-- "tag" nos mocks: Natal, Presentes, Mais vendidos...
create table public.collections (
  id          bigint generated always as identity primary key,
  slug        text not null unique,
  name        text not null unique,
  position    integer not null default 0,
  active      boolean not null default true
);

-- Paleta de cores com nome (CATALOG_COLORS / colors dos mocks).
create table public.colors (
  hex      text primary key check (hex ~ '^#[0-9a-f]{6}$'),
  name     text not null,
  position integer not null default 0
);

create table public.products (
  id                  bigint generated always as identity primary key,
  slug                text not null unique,
  sku                 text unique,                         -- "QT-001"
  name                text not null,
  description         text not null default '',            -- texto PÚBLICO (anúncio)
  category_id         bigint references public.categories (id) on delete set null,
  collection_id       bigint references public.collections (id) on delete set null,
  price_cents         integer check (price_cents is null or price_cents >= 0),  -- null = sob consulta
  price_unit          text not null default 'unidade' check (price_unit in ('unidade', 'lote')),
  status              public.product_status       not null default 'draft',
  availability        public.product_availability not null default 'made_to_order',
  stock               integer not null default 0 check (stock >= 0),            -- peças prontas
  lead_days           integer not null default 0 check (lead_days >= 0),
  colors              text[]  not null default '{}' check (cardinality(colors) <= 12),
  customizable        boolean not null default false,      -- nome, frase, cor do texto, observações
  featured            boolean not null default false,
  position            integer not null default 0,          -- ordem "Em destaque"
  image_path          text,                                -- bucket product-images
  external_product_id integer,                             -- products.id no app desktop
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index products_public_idx on public.products (status, category_id, collection_id);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- Filtros do catálogo configuráveis no painel (#/filtros).
create table public.catalog_filters (
  id         text primary key,                             -- 'category', 'colors', 'price'...
  name       text not null,
  type       public.filter_type  not null,
  field      public.filter_field not null,
  target     text not null default 'all',                  -- 'all' ou slug de categoria
  active     boolean not null default true,
  position   integer not null default 0,
  min_value  integer,                                      -- só para 'range' (reais)
  max_value  integer
);

create table public.catalog_filter_options (
  id        bigint generated always as identity primary key,
  filter_id text not null references public.catalog_filters (id) on delete cascade,
  label     text not null,
  value     text not null,
  active    boolean not null default true,
  position  integer not null default 0,
  unique (filter_id, label)
);

-- ---------------------------------------------------------------------
-- Configurações da loja (uma linha só) — #/configuracoes
-- ---------------------------------------------------------------------
create table public.store_settings (
  id                  smallint primary key default 1 check (id = 1),
  store_name          text not null default 'Quartzo Gráfica & Studio',
  tagline             text not null default 'Ideias que ganham forma',
  description         text not null default '',
  email               text not null default '',
  whatsapp            text not null default '' check (whatsapp = '' or whatsapp ~ '^[0-9]{12,15}$'),
  whatsapp_message    text not null default 'Olá, Quartzo!',
  instagram           text not null default 'quartzostudio_3d',
  show_whatsapp       boolean not null default true,
  show_instagram      boolean not null default true,
  street              text not null default '',
  number              text not null default '',
  complement          text not null default '',
  district            text not null default '',
  city                text not null default '',
  state               text not null default 'MG',
  zip                 text not null default '' check (zip = '' or zip ~ '^[0-9]{8}$'),
  map_url             text not null default '',
  show_address        boolean not null default false,
  pickup_enabled      boolean not null default true,
  pickup_instructions text not null default '',
  -- [{"day":"Segunda-feira","enabled":true,"open":"09:00","close":"18:00"}, ...]
  hours               jsonb not null default '[]',
  updated_at          timestamptz not null default now()
);
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Favoritos (coração da loja)
-- ---------------------------------------------------------------------
create table public.favorites (
  user_id    uuid   not null references public.profiles (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------
-- Pedidos
-- ---------------------------------------------------------------------
create table public.orders (
  id               bigint generated always as identity (start with 1001) primary key,
  code             text generated always as ('QZ-' || id::text) stored unique,
  customer_id      uuid references public.profiles (id) on delete set null,
  customer_name    text not null default '',      -- cópia no momento do pedido
  customer_contact text not null default '',
  source           public.order_source   not null default 'site',
  status           public.order_status   not null default 'new',
  priority         public.order_priority not null default 'normal',
  payment          public.payment_status not null default 'pending',
  paid_cents       integer not null default 0 check (paid_cents >= 0),
  due_date         date,
  assignee_id      uuid references public.profiles (id) on delete set null,
  delivery_type    public.delivery_type not null default 'pickup',
  shipping_cents   integer not null default 0 check (shipping_cents >= 0),
  discount_cents   integer not null default 0 check (discount_cents >= 0),
  customer_note    text not null default '',      -- escrito pelo cliente
  internal_notes   text not null default '',      -- só equipe
  external_sale_id integer,                       -- sales.id no app desktop
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index orders_queue_idx on public.orders (status, priority, due_date);
create index orders_customer_idx on public.orders (customer_id);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id               bigint generated always as identity primary key,
  order_id         bigint not null references public.orders (id) on delete cascade,
  product_id       bigint references public.products (id) on delete set null,
  product_name     text    not null,              -- cópia
  qty              integer not null check (qty between 1 and 999),
  unit_price_cents integer not null check (unit_price_cents >= 0),  -- cópia
  color            text not null default '',
  custom_text      text not null default '' check (char_length(custom_text) <= 45),
  font             text not null default '',
  text_color       text not null default '',
  notes            text not null default '' check (char_length(notes) <= 1000),
  file_path        text                           -- bucket customer-files
);
create index order_items_order_idx on public.order_items (order_id);

-- Linha do tempo do pedido (timeline do mock).
create table public.order_events (
  id       bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  at       timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null,
  text     text not null
);
create index order_events_order_idx on public.order_events (order_id, at);

-- Registra automaticamente mudanças de status/pagamento/prioridade.
create function public.log_order_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, actor_id, text)
    values (new.id, (select auth.uid()), 'Pedido criado.');
  else
    if new.status is distinct from old.status then
      insert into public.order_events (order_id, actor_id, text)
      values (new.id, (select auth.uid()), format('Status: %s → %s', old.status, new.status));
    end if;
    if new.payment is distinct from old.payment then
      insert into public.order_events (order_id, actor_id, text)
      values (new.id, (select auth.uid()), format('Pagamento: %s → %s', old.payment, new.payment));
    end if;
    if new.priority is distinct from old.priority then
      insert into public.order_events (order_id, actor_id, text)
      values (new.id, (select auth.uid()), format('Prioridade: %s → %s', old.priority, new.priority));
    end if;
  end if;
  return new;
end $$;

create trigger orders_log after insert or update on public.orders
  for each row execute function public.log_order_changes();

-- Total do pedido (orderTotal do mock): itens + frete − desconto, mínimo 0.
create view public.order_totals with (security_invoker = true) as
select o.id as order_id,
       coalesce(sum(i.qty * i.unit_price_cents), 0)                                       as items_cents,
       greatest(coalesce(sum(i.qty * i.unit_price_cents), 0) + o.shipping_cents - o.discount_cents, 0) as total_cents
from public.orders o
left join public.order_items i on i.order_id = o.id
group by o.id;

-- Pedido feito pela loja. O preço vem SEMPRE do banco (o navegador não define preço).
-- items: [{"product_id":1,"qty":2,"color":"#ffffff","custom_text":"Ana","font":"Georgia",
--          "text_color":"#171717","notes":"...","file_path":"<uid>/arquivo.png"}]
create function public.place_order(items jsonb, customer_note text default '', contact text default '')
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  me     public.profiles;
  result public.orders;
  item   jsonb;
  prod   public.products;
begin
  select * into me from public.profiles where id = (select auth.uid()) and status = 'active';
  if me.id is null then
    raise exception 'Entre com sua conta Google para fazer o pedido.';
  end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 then
    raise exception 'O carrinho está vazio.';
  end if;

  insert into public.orders (customer_id, customer_name, customer_contact, source, customer_note)
  values (me.id, me.name, coalesce(nullif(contact, ''), me.phone, me.email), 'site', coalesce(customer_note, ''))
  returning * into result;

  for item in select * from jsonb_array_elements(items) loop
    select * into prod from public.products
    where id = (item ->> 'product_id')::bigint and status = 'active';
    if prod.id is null then
      raise exception 'Produto indisponível: %', item ->> 'product_id';
    end if;
    if item ? 'file_path' and (item ->> 'file_path') is not null
       and split_part(item ->> 'file_path', '/', 1) <> me.id::text then
      raise exception 'Arquivo inválido.';
    end if;
    insert into public.order_items
      (order_id, product_id, product_name, qty, unit_price_cents, color, custom_text, font, text_color, notes, file_path)
    values (
      result.id, prod.id, prod.name,
      greatest(1, least(999, coalesce((item ->> 'qty')::integer, 1))),
      coalesce(prod.price_cents, 0),
      coalesce(item ->> 'color', ''),
      case when prod.customizable then coalesce(item ->> 'custom_text', '') else '' end,
      case when prod.customizable then coalesce(item ->> 'font', '') else '' end,
      case when prod.customizable then coalesce(item ->> 'text_color', '') else '' end,
      coalesce(item ->> 'notes', ''),
      item ->> 'file_path'
    );
  end loop;

  return result;
end $$;

-- ---------------------------------------------------------------------
-- Orçamentos (formulário "Solicitar orçamento" da loja)
-- ---------------------------------------------------------------------
create table public.quotes (
  id           bigint generated always as identity primary key,
  customer_id  uuid references public.profiles (id) on delete set null,
  name         text not null,
  contact      text not null,                     -- WhatsApp ou e-mail
  service_type text not null check (service_type in ('Gráfica', 'Impressão 3D', 'Personalizados', 'Papelaria', 'Outro')),
  qty          integer not null default 1 check (qty >= 1),
  desired_date date,
  description  text not null check (char_length(description) between 1 and 4000),
  file_path    text,                              -- bucket customer-files
  status       public.quote_status not null default 'new',
  order_id     bigint references public.orders (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Atividade recente (feed do painel)
-- ---------------------------------------------------------------------
create table public.activity_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  kind     text not null check (kind in ('order', 'product', 'catalog', 'users', 'settings', 'system')),
  actor_id uuid references public.profiles (id) on delete set null,
  text     text not null
);
create index activity_log_at_idx on public.activity_log (at desc);

-- =====================================================================
-- RLS — quem pode ler/escrever o quê
-- Matriz do mock (Perfis e permissões):
--   Pedidos ............... admin, atendimento, producao
--   Produtos e filtros .... admin
--   Clientes/atendimento .. admin, atendimento
--   Usuários/permissões ... admin
--   Configurações ......... admin
--   Próprios pedidos ...... todos (cliente vê só os seus)
-- =====================================================================
alter table public.profiles               enable row level security;
alter table public.staff_invites          enable row level security;
alter table public.categories             enable row level security;
alter table public.collections            enable row level security;
alter table public.colors                 enable row level security;
alter table public.products               enable row level security;
alter table public.catalog_filters        enable row level security;
alter table public.catalog_filter_options enable row level security;
alter table public.store_settings         enable row level security;
alter table public.favorites              enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.order_events           enable row level security;
alter table public.quotes                 enable row level security;
alter table public.activity_log           enable row level security;

-- Perfis
create policy "perfil: ver o próprio" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "perfil: equipe de atendimento vê todos" on public.profiles for select to authenticated
  using (public.has_role(array['admin', 'atendimento']::public.user_role[]));
create policy "perfil: produção vê a equipe" on public.profiles for select to authenticated
  using (public.is_staff() and role <> 'cliente');
create policy "perfil: editar o próprio" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "perfil: admin edita todos" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "convites: admin" on public.staff_invites for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Catálogo: público lê o que está ativo; admin gerencia tudo.
create policy "categorias: leitura pública" on public.categories for select to anon, authenticated
  using (active or public.is_staff());
create policy "categorias: admin" on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "coleções: leitura pública" on public.collections for select to anon, authenticated
  using (active or public.is_staff());
create policy "coleções: admin" on public.collections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "cores: leitura pública" on public.colors for select to anon, authenticated using (true);
create policy "cores: admin" on public.colors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "produtos: leitura pública dos publicados" on public.products for select to anon, authenticated
  using (status = 'active' or public.is_staff());
create policy "produtos: admin" on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "filtros: leitura pública" on public.catalog_filters for select to anon, authenticated
  using (active or public.is_staff());
create policy "filtros: admin" on public.catalog_filters for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "opções de filtro: leitura pública" on public.catalog_filter_options for select to anon, authenticated
  using (active or public.is_staff());
create policy "opções de filtro: admin" on public.catalog_filter_options for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "configurações: leitura pública" on public.store_settings for select to anon, authenticated using (true);
create policy "configurações: admin" on public.store_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Favoritos: cada um os seus.
create policy "favoritos: os próprios" on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Pedidos: cliente vê os seus (cria via place_order); equipe vê e edita todos.
create policy "pedidos: cliente vê os seus" on public.orders for select to authenticated
  using (customer_id = (select auth.uid()));
create policy "pedidos: equipe vê" on public.orders for select to authenticated
  using (public.is_staff());
create policy "pedidos: equipe cria" on public.orders for insert to authenticated
  with check (public.is_staff());
create policy "pedidos: equipe edita" on public.orders for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "pedidos: admin exclui" on public.orders for delete to authenticated
  using (public.is_admin());

create policy "itens: cliente vê os seus" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid())));
create policy "itens: equipe" on public.order_items for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "histórico: cliente vê o dos seus" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid())));
create policy "histórico: equipe" on public.order_events for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Orçamentos: cliente logado envia e vê os seus; atendimento gerencia.
create policy "orçamentos: cliente envia" on public.quotes for insert to authenticated
  with check (customer_id = (select auth.uid()) and status = 'new' and order_id is null);
create policy "orçamentos: cliente vê os seus" on public.quotes for select to authenticated
  using (customer_id = (select auth.uid()));
create policy "orçamentos: atendimento" on public.quotes for all to authenticated
  using (public.has_role(array['admin', 'atendimento']::public.user_role[]))
  with check (public.has_role(array['admin', 'atendimento']::public.user_role[]));

create policy "atividade: equipe lê" on public.activity_log for select to authenticated
  using (public.is_staff());
create policy "atividade: equipe registra" on public.activity_log for insert to authenticated
  with check (public.is_staff() and actor_id = (select auth.uid()));

-- Funções que o navegador pode chamar
revoke execute on function public.place_order(jsonb, text, text) from public, anon;
grant  execute on function public.place_order(jsonb, text, text) to authenticated;

-- =====================================================================
-- Storage
--   product-images  público (fotos do catálogo); só admin envia
--   customer-files  privado (artes, STL, PDF); cada cliente na pasta <uid>/
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 2 * 1024 * 1024,
   array['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('customer-files', 'customer-files', false, 25 * 1024 * 1024, null)
on conflict (id) do nothing;

create policy "fotos: leitura pública" on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images');
create policy "fotos: admin envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy "fotos: admin altera" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy "fotos: admin apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

create policy "arquivos: cliente envia na própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'customer-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "arquivos: cliente vê os seus" on storage.objects for select to authenticated
  using (bucket_id = 'customer-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "arquivos: equipe vê todos" on storage.objects for select to authenticated
  using (bucket_id = 'customer-files' and public.is_staff());
