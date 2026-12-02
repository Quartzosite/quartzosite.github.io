-- =====================================================================
-- Área do cliente (/conta/): endereços, cupons, carteira e suporte
-- =====================================================================

-- ---------- Pedidos: entrega e rastreio ----------
alter table public.orders
  add column tracking_code    text not null default '',
  add column delivery_address jsonb,                 -- cópia do endereço no momento do pedido
  add column coupon_code      text not null default '',
  add column wallet_cents     integer not null default 0 check (wallet_cents >= 0);  -- saldo da carteira usado

-- ---------- Endereços ----------
create table public.addresses (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  label       text not null default 'Casa',
  recipient   text not null default '',
  zip         text not null check (zip ~ '^[0-9]{8}$'),
  street      text not null,
  number      text not null,
  complement  text not null default '',
  district    text not null default '',
  city        text not null,
  state       text not null check (state ~ '^[A-Z]{2}$'),
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

-- ---------- Cupons ----------
create type public.coupon_kind as enum ('percent', 'fixed', 'free_shipping');

create table public.coupons (
  id               bigint generated always as identity primary key,
  code             text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,30}$'),
  description      text not null default '',
  kind             public.coupon_kind not null,
  value            integer not null default 0 check (value >= 0),  -- % (percent) ou centavos (fixed)
  min_order_cents  integer not null default 0 check (min_order_cents >= 0),
  starts_at        timestamptz not null default now(),
  expires_at       timestamptz,
  max_uses         integer,                                       -- total na loja (null = sem limite)
  per_customer     integer not null default 1 check (per_customer >= 1),
  is_public        boolean not null default false,                -- aparece para todos os clientes
  customer_id      uuid references public.profiles (id) on delete cascade,  -- cupom exclusivo
  active           boolean not null default true,
  created_at       timestamptz not null default now()
);

-- Cupons que o cliente adicionou digitando o código.
create table public.customer_coupons (
  user_id    uuid   not null references public.profiles (id) on delete cascade,
  coupon_id  bigint not null references public.coupons (id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (user_id, coupon_id)
);

create table public.coupon_redemptions (
  id          bigint generated always as identity primary key,
  coupon_id   bigint not null references public.coupons (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  order_id    bigint references public.orders (id) on delete set null,
  redeemed_at timestamptz not null default now()
);
create index coupon_redemptions_customer_idx on public.coupon_redemptions (customer_id);

-- O cliente adiciona um cupom pelo código (sem poder ver a lista de cupons privados).
create function public.adicionar_cupom(codigo text) returns public.coupons
language plpgsql security definer set search_path = '' as $$
declare
  c public.coupons;
begin
  if (select auth.uid()) is null then raise exception 'Entre na sua conta para adicionar cupons.'; end if;
  select * into c from public.coupons
  where code = upper(trim(codigo)) and active
    and (customer_id is null or customer_id = (select auth.uid()));
  if c.id is null then raise exception 'Cupom não encontrado.'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'Este cupom já expirou.'; end if;
  insert into public.customer_coupons (user_id, coupon_id) values ((select auth.uid()), c.id)
  on conflict do nothing;
  return c;
end $$;
revoke execute on function public.adicionar_cupom(text) from public, anon;
grant execute on function public.adicionar_cupom(text) to authenticated;

-- ---------- Carteira (créditos de trocas, cashback, estornos) ----------
create table public.wallet_transactions (
  id           bigint generated always as identity primary key,
  customer_id  uuid not null references public.profiles (id) on delete cascade,
  amount_cents integer not null check (amount_cents <> 0),   -- + crédito / − uso
  kind         text not null check (kind in ('credito', 'cashback', 'estorno', 'uso', 'ajuste')),
  description  text not null,
  order_id     bigint references public.orders (id) on delete set null,
  expires_at   timestamptz,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index wallet_customer_idx on public.wallet_transactions (customer_id, created_at desc);

create view public.wallet_balances with (security_invoker = true) as
select customer_id, coalesce(sum(amount_cents), 0)::integer as balance_cents
from public.wallet_transactions
where expires_at is null or expires_at > now() or amount_cents < 0
group by customer_id;

-- ---------- Suporte ----------
create type public.ticket_status as enum ('open', 'answered', 'waiting_customer', 'closed');

create table public.support_tickets (
  id          bigint generated always as identity (start with 101) primary key,
  code        text generated always as ('SUP-' || id::text) stored unique,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  order_id    bigint references public.orders (id) on delete set null,
  category    text not null check (category in ('pedido', 'troca', 'pagamento', 'personalizacao', 'conta', 'outro')),
  subject     text not null check (char_length(subject) between 3 and 120),
  status      public.ticket_status not null default 'open',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index support_tickets_customer_idx on public.support_tickets (customer_id, updated_at desc);
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table public.support_messages (
  id         bigint generated always as identity primary key,
  ticket_id  bigint not null references public.support_tickets (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  from_staff boolean not null default false,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- Mensagem nova muda o status do chamado (cliente → "aberto"; equipe → "respondido").
create function public.touch_ticket() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.support_tickets
     set status = case when new.from_staff then 'answered'::public.ticket_status else 'open'::public.ticket_status end,
         updated_at = now()
   where id = new.ticket_id and status <> 'closed';
  return new;
end $$;
create trigger support_messages_touch after insert on public.support_messages
  for each row execute function public.touch_ticket();

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.addresses           enable row level security;
alter table public.coupons             enable row level security;
alter table public.customer_coupons    enable row level security;
alter table public.coupon_redemptions  enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.support_tickets     enable row level security;
alter table public.support_messages    enable row level security;

create policy "endereços: os próprios" on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "endereços: atendimento vê" on public.addresses for select to authenticated
  using (public.has_role(array['admin', 'atendimento']::public.user_role[]));

create policy "cupons: cliente vê os disponíveis para ele" on public.coupons for select to authenticated
  using (
    active and (
      is_public
      or customer_id = (select auth.uid())
      or exists (select 1 from public.customer_coupons cc where cc.coupon_id = coupons.id and cc.user_id = (select auth.uid()))
      or exists (select 1 from public.coupon_redemptions r where r.coupon_id = coupons.id and r.customer_id = (select auth.uid()))
    )
  );
create policy "cupons: equipe vê" on public.coupons for select to authenticated using (public.is_staff());
create policy "cupons: admin gerencia" on public.coupons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "cupons salvos: os próprios" on public.customer_coupons for select to authenticated
  using (user_id = (select auth.uid()));
create policy "cupons salvos: remover os próprios" on public.customer_coupons for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "usos de cupom: os próprios" on public.coupon_redemptions for select to authenticated
  using (customer_id = (select auth.uid()));
create policy "usos de cupom: equipe" on public.coupon_redemptions for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "carteira: a própria" on public.wallet_transactions for select to authenticated
  using (customer_id = (select auth.uid()));
create policy "carteira: atendimento gerencia" on public.wallet_transactions for all to authenticated
  using (public.has_role(array['admin', 'atendimento']::public.user_role[]))
  with check (public.has_role(array['admin', 'atendimento']::public.user_role[]));

create policy "chamados: cliente vê os seus" on public.support_tickets for select to authenticated
  using (customer_id = (select auth.uid()));
create policy "chamados: cliente abre" on public.support_tickets for insert to authenticated
  with check (customer_id = (select auth.uid()) and status = 'open'
              and (order_id is null or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()))));
create policy "chamados: cliente encerra os seus" on public.support_tickets for update to authenticated
  using (customer_id = (select auth.uid())) with check (customer_id = (select auth.uid()) and status = 'closed');
create policy "chamados: atendimento" on public.support_tickets for all to authenticated
  using (public.has_role(array['admin', 'atendimento']::public.user_role[]))
  with check (public.has_role(array['admin', 'atendimento']::public.user_role[]));

create policy "mensagens: cliente vê as dos seus chamados" on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id and t.customer_id = (select auth.uid())));
create policy "mensagens: cliente escreve nos seus chamados" on public.support_messages for insert to authenticated
  with check (not from_staff and author_id = (select auth.uid())
              and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.customer_id = (select auth.uid()) and t.status <> 'closed'));
create policy "mensagens: atendimento" on public.support_messages for all to authenticated
  using (public.has_role(array['admin', 'atendimento']::public.user_role[]))
  with check (public.has_role(array['admin', 'atendimento']::public.user_role[]));
