-- =====================================================================
-- Painel da equipe e loja no Supabase
--   * permissões por área (as mesmas do painel)
--   * a equipe lê e grava só pelas funções painel_*, que conferem a permissão
--   * o cliente não enxerga o que é só da equipe (notas, prioridade, responsável)
--   * dados públicos da loja pela função loja()
-- Funções internas ficam no esquema "private", que a API não publica.
-- =====================================================================
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------
-- Permissões por área
-- ---------------------------------------------------------------------
create function private.todas_areas() returns text[] language sql immutable set search_path = '' as $$
  select array['compras', 'vendas', 'orcamentos', 'suporte', 'clientes', 'produtos', 'filtros', 'cupons', 'configuracoes']
$$;

alter table public.profiles add column permissoes text[];  -- null = padrão do cargo
alter table public.staff_invites
  add column name       text not null default '',
  add column phone      text not null default '',
  add column permissoes text[];

create function private.areas(papel public.user_role, permissoes text[]) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when papel = 'admin'   then private.todas_areas()
    when papel = 'cliente' then '{}'::text[]
    else coalesce(
      (select array_agg(a) from unnest(permissoes) a where a = any (private.todas_areas())),
      case papel when 'atendimento' then array['compras', 'vendas', 'orcamentos', 'suporte', 'clientes'] else array['compras'] end)
  end
$$;

/* Usada nas regras de acesso: a conta logada tem pelo menos uma destas áreas? */
create function public.pode(variadic pedidas text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.areas(p.role, p.permissoes) && pedidas from public.profiles p
                   where p.id = (select auth.uid()) and p.status = 'active' and p.role <> 'cliente'), false)
$$;
revoke execute on function public.pode(text[]) from public, anon;
grant execute on function public.pode(text[]) to authenticated;

/* Devolve quem está logado, ou recusa. 'equipe' = qualquer pessoa da equipe; 'admin' = só administrador. */
create function private.exige(variadic pedidas text[]) returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare eu public.profiles;
begin
  select * into eu from public.profiles where id = (select auth.uid()) and status = 'active' and role <> 'cliente';
  if eu.id is null then raise exception 'Só a equipe da Quartzo pode fazer isso.' using errcode = '42501'; end if;
  if eu.role = 'admin' or 'equipe' = any (pedidas) or private.areas(eu.role, eu.permissoes) && pedidas then return eu; end if;
  raise exception 'Você não tem permissão para isso. Fale com um administrador.' using errcode = '42501';
end $$;

/* Cliente logado e ativo, ou recusa. */
create function private.exige_cliente() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare eu public.profiles;
begin
  select * into eu from public.profiles where id = (select auth.uid()) and status = 'active' and role = 'cliente';
  if eu.id is null then raise exception 'Entre com uma conta de cliente.' using errcode = '42501'; end if;
  return eu;
end $$;

alter table public.activity_log drop constraint activity_log_kind_check;
create function private.registrar(descricao text, tipo text default 'system', quem uuid default null) returns void
language sql set search_path = '' as $$
  insert into public.activity_log (kind, actor_id, text) values (left(tipo, 20), quem, left(descricao, 200))
$$;

create function private.digitos(v text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(coalesce(v, ''), '\D', '', 'g')
$$;
create function private.limpo(v text, tamanho integer) returns text language sql immutable set search_path = '' as $$
  select left(btrim(coalesce(v, '')), tamanho)
$$;
create function private.entre(v text, minimo integer, maximo integer) returns integer language sql immutable set search_path = '' as $$
  select greatest(minimo, least(maximo, round(coalesce(nullif(v, '')::numeric, 0))))::integer
$$;
create function private.data(v text) returns date language sql immutable set search_path = '' as $$
  select case when v ~ '^\d{4}-\d{2}-\d{2}$' then to_date(v, 'YYYY-MM-DD') end
$$;
create function private.conferir_contato(nome text, telefone text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if char_length(private.limpo(nome, 80)) < 2 then raise exception 'Informe o nome.'; end if;
  if private.digitos(telefone) <> '' and char_length(private.digitos(telefone)) < 10 then raise exception 'Informe o telefone com DDD.'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Contas: convites valem só com o e-mail confirmado
-- ---------------------------------------------------------------------
create function private.usar_convite(pessoa uuid, endereco text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.staff_invites;
begin
  select * into c from public.staff_invites where email = lower(endereco);
  if c.email is null then return; end if;
  update public.profiles set role = c.role, permissoes = c.permissoes,
    name = case when name = '' then c.name else name end, phone = case when phone = '' then c.phone else phone end
  where id = pessoa;
  delete from public.staff_invites where email = c.email;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  new_cpf text  := nullif(private.digitos(meta ->> 'cpf'), '');
  terms   timestamptz;
  news    boolean;
begin
  if new_cpf is not null and (not public.cpf_valido(new_cpf)
      or exists (select 1 from public.profiles p where p.cpf = new_cpf)) then
    new_cpf := null;  -- CPF inválido ou já usado: o cliente informa de novo depois
  end if;
  begin terms := (meta ->> 'terms_accepted_at')::timestamptz; exception when others then terms := null; end;
  begin news := (meta ->> 'marketing_opt_in')::boolean; exception when others then news := false; end;

  insert into public.profiles (id, email, name, avatar_url, phone, cpf, terms_accepted_at, marketing_opt_in, last_login_at)
  values (new.id, lower(new.email), left(coalesce(meta ->> 'full_name', meta ->> 'name', ''), 80),
          coalesce(meta ->> 'avatar_url', meta ->> 'picture', ''), left(private.digitos(meta ->> 'phone'), 15),
          new_cpf, terms, coalesce(news, false), now());
  -- Sem confirmar o e-mail, ninguém recebe o cargo de outra pessoa.
  if new.email_confirmed_at is not null then perform private.usar_convite(new.id, new.email); end if;
  return new;
end $$;

create function public.handle_email_confirmed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform private.usar_convite(new.id, new.email);
  end if;
  return new;
end $$;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.handle_email_confirmed();

-- A consulta aberta revelava quem tem conta. O CPF repetido é recusado ao gravar.
drop function public.cpf_em_uso(text);

-- ---------------------------------------------------------------------
-- Colunas novas
-- ---------------------------------------------------------------------
alter table public.products add column img_key text not null default '';   -- foto do anúncio (catalogo-ml.js)

alter table public.store_settings
  add column allow_purchases boolean not null default true,
  add column filtros jsonb not null default '[{"id":"categorias","name":"Categorias","active":true},{"id":"kit","name":"O que vem no kit","active":true},{"id":"disponibilidade","name":"Disponibilidade","active":true},{"id":"preco","name":"Preço máximo","active":true},{"id":"cores","name":"Cor do produto","active":true}]';

alter table public.orders
  add column customer_email  text not null default '',
  add column customer_phone  text not null default '',
  add column shipping_method text not null default '',
  add column method          text not null default '',
  add column installments    integer not null default 1,
  add column guest_contact   jsonb,                               -- só equipe: contato antes de ligar à conta
  add column account_address boolean not null default false;      -- só equipe: endereço copiado da conta
create unique index orders_external_idx on public.orders (external_sale_id) where external_sale_id is not null;
create unique index products_external_idx on public.products (external_product_id) where external_product_id is not null;
alter table public.order_items add column image text not null default '';
alter table public.order_items drop constraint order_items_qty_check, add constraint order_items_qty_check check (qty between 1 and 10000);
alter table public.order_events
  add column staff_only boolean not null default false,           -- histórico interno
  add column by_staff   boolean not null default false,           -- já aparece no histórico interno
  add column linked     boolean not null default false;           -- "adicionada à sua conta"

alter table public.quotes drop constraint quotes_service_type_check;
alter table public.quotes
  add column code      text generated always as ('ORC-' || (1000 + id)::text) stored unique,
  add column email     text not null default '',
  add column phone     text not null default '',
  add column link      text not null default '',
  add column notes     text not null default '',                  -- só equipe
  add column respostas jsonb not null default '[]';

alter table public.support_tickets add column assignee_id uuid references public.profiles (id) on delete set null;  -- só equipe

-- ---------------------------------------------------------------------
-- Linha do tempo do pedido em português
-- ---------------------------------------------------------------------
create or replace function public.log_order_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare equipe boolean := exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'cliente');
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, actor_id, text)
    values (new.id, (select auth.uid()), case new.source
      when 'site' then 'Pedido feito pelo site.' when 'whatsapp' then 'Pedido combinado pelo WhatsApp.'
      when 'instagram' then 'Pedido combinado pelo Instagram.' else 'Pedido combinado na loja.' end);
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, actor_id, by_staff, text)
    values (new.id, (select auth.uid()), equipe, case new.status
      when 'new' then 'Pedido recebido.' when 'waiting_art' then 'Aguardando aprovação da arte.' when 'approved' then 'Pedido aprovado.'
      when 'production' then 'Peças em produção.' when 'ready' then 'Pedido pronto.' when 'delivered' then 'Entregue.' else 'Pedido cancelado.' end);
  end if;
  if new.tracking_code <> '' and new.tracking_code is distinct from old.tracking_code then
    insert into public.order_events (order_id, actor_id, by_staff, text)
    values (new.id, (select auth.uid()), equipe, format('Código de rastreio: %s.', new.tracking_code));
  end if;
  if new.payment is distinct from old.payment and new.payment in ('paid', 'refunded') then
    insert into public.order_events (order_id, actor_id, by_staff, text)
    values (new.id, (select auth.uid()), equipe, case new.payment when 'paid' then 'Pagamento confirmado.' else 'Pagamento estornado.' end);
  end if;
  return new;
end $$;

create function private.total(pedido bigint) returns integer language sql stable set search_path = '' as $$
  select greatest(0, coalesce((select sum(i.qty * i.unit_price_cents) from public.order_items i where i.order_id = o.id), 0) + o.shipping_cents - o.discount_cents)::integer
  from public.orders o where o.id = pedido
$$;

-- ---------------------------------------------------------------------
-- Cupons
-- ---------------------------------------------------------------------
create function private.cupom_esgotado(c public.coupons) returns boolean language sql stable set search_path = '' as $$
  select c.max_uses is not null and c.max_uses > 0
     and (select count(*) from public.coupon_redemptions r where r.coupon_id = c.id) >= c.max_uses
$$;
create function private.cupom_usado(c public.coupons, pessoa uuid) returns boolean language sql stable set search_path = '' as $$
  select (select count(*) from public.coupon_redemptions r where r.coupon_id = c.id and r.customer_id = pessoa) >= c.per_customer
$$;

create or replace function public.adicionar_cupom(codigo text) returns public.coupons
language plpgsql security definer set search_path = '' as $$
declare
  eu public.profiles := private.exige_cliente();
  c  public.coupons;
begin
  select * into c from public.coupons
  where code = upper(btrim(codigo)) and active and (customer_id is null or customer_id = eu.id);
  if c.id is null then raise exception 'Cupom não encontrado.'; end if;
  if private.cupom_usado(c, eu.id) then raise exception 'Você já usou este cupom.'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'Este cupom já expirou.'; end if;
  if private.cupom_esgotado(c) then raise exception 'Este cupom já atingiu o limite de usos.'; end if;
  if c.is_public or c.customer_id = eu.id
     or exists (select 1 from public.customer_coupons cc where cc.coupon_id = c.id and cc.user_id = eu.id) then
    raise exception 'Este cupom já está na sua conta.';
  end if;
  insert into public.customer_coupons (user_id, coupon_id) values (eu.id, c.id);
  return c;
end $$;

/* Pedido da loja: preço e cupom vêm sempre do banco. */
drop function public.place_order(jsonb, text, text);
create function public.place_order(items jsonb, customer_note text default '', contact text default '', coupon text default '')
returns text
language plpgsql security definer set search_path = '' as $$
declare
  me       public.profiles := private.exige_cliente();
  result   public.orders;
  item     jsonb;
  prod     public.products;
  c        public.coupons;
  subtotal integer;
begin
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 100 then
    raise exception 'O carrinho está vazio.';
  end if;
  if (select count(*) from public.orders o where o.customer_id = me.id and o.source = 'site' and o.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Muitos pedidos hoje. Fale com a Quartzo pelo WhatsApp.';
  end if;

  insert into public.orders (customer_id, customer_name, customer_contact, customer_email, customer_phone, source, customer_note)
  values (me.id, me.name, coalesce(nullif(private.limpo(contact, 80), ''), nullif(me.phone, ''), me.email), me.email, me.phone, 'site', private.limpo(customer_note, 2000))
  returning * into result;

  for item in select * from jsonb_array_elements(items) loop
    select * into prod from public.products where id = (item ->> 'product_id')::bigint and status = 'active';
    if prod.id is null then raise exception 'Produto indisponível.'; end if;
    if item ->> 'file_path' is not null and split_part(item ->> 'file_path', '/', 1) <> me.id::text then
      raise exception 'Arquivo inválido.';
    end if;
    insert into public.order_items
      (order_id, product_id, product_name, qty, unit_price_cents, color, custom_text, font, text_color, notes, file_path)
    values (result.id, prod.id, prod.name, private.entre(coalesce(item ->> 'qty', '1'), 1, 999),
      round(coalesce(prod.price_cents, 0) * (100 - prod.discount_percent) / 100.0)::integer,
      private.limpo(item ->> 'color', 9),
      case when prod.customizable then private.limpo(item ->> 'custom_text', 45) else '' end,
      case when prod.customizable then private.limpo(item ->> 'font', 30) else '' end,
      case when prod.customizable then private.limpo(item ->> 'text_color', 9) else '' end,
      private.limpo(item ->> 'notes', 1000), item ->> 'file_path');
  end loop;

  if btrim(coalesce(coupon, '')) <> '' then
    select sum(i.qty * i.unit_price_cents) into subtotal from public.order_items i where i.order_id = result.id;
    select * into c from public.coupons where code = upper(btrim(coupon)) and active for update;
    if c.id is null or (c.expires_at is not null and c.expires_at < now()) or c.starts_at > now()
       or private.cupom_esgotado(c) or private.cupom_usado(c, me.id)
       or not (case when c.customer_id is not null then c.customer_id = me.id
                    else c.is_public or exists (select 1 from public.customer_coupons cc where cc.coupon_id = c.id and cc.user_id = me.id) end) then
      raise exception 'Este cupom não vale mais para a sua conta. Tire o cupom e tente de novo.';
    end if;
    if subtotal < c.min_order_cents then raise exception 'O pedido não atinge o valor mínimo do cupom.'; end if;
    update public.orders set coupon_code = c.code,
      discount_cents = case c.kind when 'percent' then round(subtotal * c.value / 100.0)::integer when 'fixed' then least(subtotal, c.value) else 0 end
    where id = result.id;
    insert into public.coupon_redemptions (coupon_id, customer_id, order_id) values (c.id, me.id, result.id);
  end if;

  perform private.registrar(format('Compra %s feita no site por %s.', result.code, me.name), 'order', null);
  return result.code;
end $$;
revoke execute on function public.place_order(jsonb, text, text, text) from public, anon;
grant  execute on function public.place_order(jsonb, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- Orçamento pedido pelo cliente
-- ---------------------------------------------------------------------
create function public.orcamento_pedir(d jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  eu   public.profiles := private.exige_cliente();
  mail text := lower(private.limpo(d ->> 'email', 120));
  novo public.quotes;
begin
  if private.limpo(d ->> 'descricao', 2000) = '' or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Confira a descrição e o e-mail.'; end if;
  if d ->> 'arquivo' is not null and split_part(d ->> 'arquivo', '/', 1) <> eu.id::text then raise exception 'Arquivo inválido.'; end if;
  if (select count(*) from public.quotes q where q.customer_id = eu.id and q.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Muitos orçamentos hoje. Fale com a Quartzo pelo WhatsApp.';
  end if;
  insert into public.quotes (customer_id, name, contact, email, phone, service_type, qty, description, link, file_path)
  values (eu.id, eu.name, coalesce(nullif(private.digitos(d ->> 'telefone'), ''), mail), mail, left(private.digitos(d ->> 'telefone'), 13),
          private.limpo(d ->> 'servico', 40), private.entre(d ->> 'qtd', 1, 99999), private.limpo(d ->> 'descricao', 2000),
          case when d ->> 'link' ~ '^https?://' then private.limpo(d ->> 'link', 500) else '' end, d ->> 'arquivo')
  returning * into novo;
  perform private.registrar(format('Orçamento %s pedido por %s: %s.', novo.code, eu.name, novo.service_type), 'quote');
  return novo.code;
end $$;

-- ---------------------------------------------------------------------
-- Loja: o que qualquer visitante pode ver
-- ---------------------------------------------------------------------
create function private.config(s public.store_settings) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('storeName', s.store_name, 'tagline', s.tagline, 'description', s.description, 'email', s.email,
    'whatsapp', s.whatsapp, 'whatsappMessage', s.whatsapp_message, 'instagram', s.instagram, 'showWhatsApp', s.show_whatsapp,
    'showInstagram', s.show_instagram, 'street', s.street, 'number', s.number, 'complement', s.complement, 'district', s.district,
    'city', s.city, 'state', s.state, 'zip', s.zip, 'mapUrl', s.map_url, 'showAddress', s.show_address, 'pickupEnabled', s.pickup_enabled,
    'pickupInstructions', s.pickup_instructions, 'hours', s.hours, 'allowPurchases', s.allow_purchases)
$$;

create function public.loja() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'produtos', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'cat', coalesce(c.name, ''), 'desc', p.description,
        'price', coalesce(p.price_cents, 0) / 100.0, 'tag', coalesce(t.name, ''), 'colors', p.colors, 'img', p.img_key, 'image', coalesce(p.image_path, ''),
        'stock', case p.availability when 'ready' then 'Pronta entrega' else 'Sob encomenda' end, 'customizable', p.customizable)
        order by p.featured desc, p.position, p.id desc)
      from public.products p left join public.categories c on c.id = p.category_id left join public.collections t on t.id = p.collection_id
      where p.status = 'active'),
    'promocoes', coalesce((select jsonb_object_agg(p.id, p.discount_percent) from public.products p where p.status = 'active' and p.discount_percent > 0), '{}'),
    'config', (select private.config(s) || jsonb_build_object('filtros', s.filtros)
        || case when s.show_address then '{}'::jsonb else '{"street":"","number":"","complement":"","district":"","zip":"","mapUrl":""}'::jsonb end
      from public.store_settings s where s.id = 1))
$$;
revoke execute on function public.loja() from public;
grant execute on function public.loja() to anon, authenticated;

-- =====================================================================
-- Painel: leitura
-- =====================================================================
create function private.pedido_json(o public.orders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', o.code, 'code', o.code, 'conta', o.customer_id,
    'customer', jsonb_build_object('name', o.customer_name, 'email', o.customer_email, 'phone', o.customer_phone),
    'source', o.source, 'simulado', false, 'created_at', o.created_at, 'status', o.status, 'payment', o.payment, 'paid_cents', o.paid_cents,
    'priority', o.priority, 'assignee', coalesce(o.assignee_id::text, ''), 'due_date', o.due_date, 'delivery_type', o.delivery_type,
    'delivery_address', o.delivery_address, 'shipping_method', o.shipping_method, 'shipping_cents', o.shipping_cents, 'discount_cents', o.discount_cents,
    'coupon_code', o.coupon_code, 'method', o.method, 'installments', o.installments, 'tracking_code', o.tracking_code, 'notes', o.internal_notes,
    'items', coalesce((select jsonb_agg(jsonb_build_object('product_id', coalesce(i.product_id, 0), 'product_name', i.product_name, 'qty', i.qty,
        'unit_price_cents', i.unit_price_cents, 'color', i.color, 'custom_text', i.custom_text, 'font', i.font, 'notes', i.notes, 'image', i.image) order by i.id)
      from public.order_items i where i.order_id = o.id), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'text', e.text, 'equipe', e.by_staff) order by e.at, e.id)
      from public.order_events e where e.order_id = o.id and not e.staff_only), '[]'),
    'log', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'text', e.text, 'por', coalesce(a.name, '')) order by e.at, e.id)
      from public.order_events e left join public.profiles a on a.id = e.actor_id where e.order_id = o.id and e.staff_only), '[]'))
$$;

create function private.pessoa_json(p public.profiles) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'email', p.email, 'phone', p.phone,
    'cpf', case when p.cpf is null then '' else '***.' || substr(p.cpf, 4, 3) || '.' || substr(p.cpf, 7, 3) || '-**' end,
    'role', p.role, 'status', p.status, 'marketing', p.marketing_opt_in, 'createdAt', p.created_at, 'lastLogin', p.last_login_at,
    'confirmado', exists (select 1 from auth.users u where u.id = p.id and u.email_confirmed_at is not null),
    'enderecos', coalesce((select jsonb_agg(to_jsonb(a) - 'user_id' order by a.is_default desc, a.id) from public.addresses a where a.user_id = p.id), '[]'))
    || case when p.role = 'cliente' then '{}'::jsonb
            else jsonb_build_object('permissoes', private.areas(p.role, p.permissoes), 'personalizada', p.role <> 'admin' and p.permissoes is not null) end
$$;

create function public.painel() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  eu         public.profiles := private.exige('equipe');
  minhas     text[] := private.areas(eu.role, eu.permissoes);
  pedidos    jsonb := '[]';
  chamados   jsonb := '[]';
  orcamentos jsonb := '[]';
  citados    uuid[];
begin
  if minhas && array['compras', 'vendas'] then
    select coalesce(jsonb_agg(private.pedido_json(o) order by o.id), '[]') into pedidos from public.orders o;
  end if;
  if 'suporte' = any (minhas) then
    select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'code', t.code, 'conta', t.customer_id, 'category', t.category, 'subject', t.subject,
        'status', t.status, 'order_code', coalesce(o.code, ''), 'assignee', coalesce(t.assignee_id::text, ''), 'created_at', t.created_at, 'updated_at', t.updated_at,
        'messages', coalesce((select jsonb_agg(jsonb_build_object('from_staff', m.from_staff, 'autor', case when m.from_staff then coalesce(a.name, '') else '' end,
            'body', m.body, 'created_at', m.created_at) order by m.created_at, m.id)
          from public.support_messages m left join public.profiles a on a.id = m.author_id where m.ticket_id = t.id), '[]'))), '[]')
      into chamados from public.support_tickets t left join public.orders o on o.id = t.order_id;
  end if;
  if 'orcamentos' = any (minhas) then
    select coalesce(jsonb_agg(jsonb_build_object('code', q.code, 'conta', q.customer_id, 'name', q.name, 'email', q.email, 'phone', q.phone,
        'service', q.service_type, 'qty', q.qty, 'description', q.description, 'link', q.link, 'image', coalesce(q.file_path, ''), 'status', q.status,
        'notes', q.notes, 'respostas', q.respostas, 'created_at', q.created_at, 'updated_at', q.updated_at)), '[]') into orcamentos from public.quotes q;
  end if;
  -- Sem a área de clientes, só aparecem as pessoas citadas no que a conta pode abrir.
  select array_agg((x ->> 'conta')::uuid) into citados from jsonb_array_elements(pedidos || chamados || orcamentos) x where x ->> 'conta' is not null;

  return jsonb_build_object(
    'eu', private.pessoa_json(eu),
    'usuarios', (select coalesce(jsonb_agg(private.pessoa_json(p)), '[]') from public.profiles p
        where p.role <> 'cliente' or minhas && array['clientes', 'vendas', 'cupons'] or p.id = any (citados))
      || case when eu.role = 'admin' then (select coalesce(jsonb_agg(jsonb_build_object('id', 'convite:' || i.email, 'name', coalesce(nullif(i.name, ''), i.email), 'email', i.email,
          'phone', i.phone, 'cpf', '', 'role', i.role, 'status', 'active', 'confirmado', false, 'marketing', false, 'createdAt', i.created_at, 'lastLogin', null, 'enderecos', '[]'::jsonb,
          'permissoes', private.areas(i.role, i.permissoes), 'personalizada', i.role <> 'admin' and i.permissoes is not null)), '[]') from public.staff_invites i)
         else '[]'::jsonb end,
    'pedidos', pedidos, 'chamados', chamados, 'orcamentos', orcamentos,
    'cupons', case when 'cupons' = any (minhas) then (select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'description', c.description, 'kind', c.kind, 'value', c.value,
        'min_order_cents', c.min_order_cents, 'expires_at', c.expires_at, 'max_uses', coalesce(c.max_uses, 0), 'publico', c.is_public, 'conta', c.customer_id, 'active', c.active,
        'created_at', c.created_at, 'adicionado', (select count(*) from public.customer_coupons cc where cc.coupon_id = c.id),
        'usos', coalesce((select jsonb_agg(jsonb_build_object('code', o.code, 'conta', r.customer_id, 'at', r.redeemed_at, 'discount_cents', o.discount_cents))
          from public.coupon_redemptions r left join public.orders o on o.id = r.order_id where r.coupon_id = c.id), '[]')) order by c.created_at desc, c.id desc), '[]') from public.coupons c)
      else '[]'::jsonb end,
    'atividade', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'at', l.at, 'text', l.text, 'kind', l.kind, 'quem', coalesce(a.name, '')) order by l.at desc, l.id desc), '[]')
      from (select * from public.activity_log order by at desc, id desc limit 60) l left join public.profiles a on a.id = l.actor_id),
    'config', (select private.config(s) from public.store_settings s where s.id = 1),
    'filtros', coalesce((select s.filtros from public.store_settings s where s.id = 1), '[]'));
end $$;

-- =====================================================================
-- Painel: gravação. Cada função recebe um único objeto "d".
-- =====================================================================
create function public.painel_atividade(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare eu public.profiles := private.exige('equipe');
begin
  perform private.registrar(d ->> 'text', coalesce(d ->> 'kind', 'system'), eu.id);
  return '{}';
end $$;

-- ---------- usuários ----------
create function public.painel_usuario_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('clientes');
  conta public.profiles;
  novo  public.user_status;
begin
  if coalesce(d ->> 'id', '') = '' then
    raise exception 'O cliente cria a própria conta em /entrar/. Você já pode cadastrar a compra sem conta e ligar depois.';
  end if;
  perform private.conferir_contato(d ->> 'name', d ->> 'phone');
  if coalesce(d ->> 'status', '') not in ('active', 'blocked') then raise exception 'Confira a situação.'; end if;
  novo := (d ->> 'status')::public.user_status;
  select * into conta from public.profiles where id = (d ->> 'id')::uuid;
  if conta.id is null then raise exception 'Usuário não encontrado.'; end if;
  if conta.role <> 'cliente' then raise exception 'Funcionários são editados na aba Equipe.'; end if;
  if novo <> conta.status and eu.role <> 'admin' then raise exception 'Só um administrador bloqueia contas.' using errcode = '42501'; end if;
  update public.profiles set name = private.limpo(d ->> 'name', 80), phone = left(private.digitos(d ->> 'phone'), 13), status = novo,
    marketing_opt_in = coalesce((d ->> 'marketing')::boolean, false) where id = conta.id;
  perform private.registrar(format('%s: %s.', case when novo = conta.status then 'Cadastro atualizado' when novo = 'blocked' then 'Conta bloqueada' else 'Conta reativada' end,
    private.limpo(d ->> 'name', 80)), 'user', eu.id);
  return jsonb_build_object('id', conta.id);
end $$;

create function public.painel_funcionario_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu     public.profiles := private.exige('admin');
  conta  public.profiles;
  cargo  public.user_role;
  areas  text[];
  mail   text;
  alvo   text := coalesce(d ->> 'id', '');
begin
  perform private.conferir_contato(d ->> 'name', d ->> 'phone');
  if coalesce(d ->> 'role', '') not in ('admin', 'atendimento', 'producao') or coalesce(d ->> 'status', '') not in ('active', 'blocked') then raise exception 'Confira o cargo e a situação.'; end if;
  cargo := (d ->> 'role')::public.user_role;
  if cargo <> 'admin' and jsonb_typeof(d -> 'permissoes') = 'array' then
    select array_agg(a) into areas from jsonb_array_elements_text(d -> 'permissoes') a where a = any (private.todas_areas());
    if areas is null then raise exception 'Marque pelo menos uma permissão.'; end if;
  end if;

  if alvo = '' or alvo like 'convite:%' then
    mail := lower(private.limpo(case when alvo = '' then d ->> 'email' else substr(alvo, 9) end, 120));
    if mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe um e-mail válido.'; end if;
    if exists (select 1 from public.profiles p where p.email = mail) then raise exception 'Já existe uma conta com este e-mail.'; end if;
    if alvo = '' and exists (select 1 from public.staff_invites i where i.email = mail) then raise exception 'Esta pessoa já foi convidada.'; end if;
    insert into public.staff_invites (email, role, name, phone, permissoes)
    values (mail, cargo, private.limpo(d ->> 'name', 80), left(private.digitos(d ->> 'phone'), 13), areas)
    on conflict (email) do update set role = excluded.role, name = excluded.name, phone = excluded.phone, permissoes = excluded.permissoes;
    perform private.registrar(format('Funcionário convidado: %s.', private.limpo(d ->> 'name', 80)), 'user', eu.id);
    return jsonb_build_object('id', 'convite:' || mail);
  end if;

  select * into conta from public.profiles where id = alvo::uuid;
  if conta.id is null then raise exception 'Funcionário não encontrado.'; end if;
  if conta.role = 'cliente' then raise exception 'Esta é uma conta de cliente.'; end if;
  if conta.id = eu.id and (cargo <> 'admin' or d ->> 'status' <> 'active') then raise exception 'Mantenha sua própria conta como administrador ativo.'; end if;
  update public.profiles set name = private.limpo(d ->> 'name', 80), phone = left(private.digitos(d ->> 'phone'), 13), role = cargo,
    status = (d ->> 'status')::public.user_status, permissoes = areas where id = conta.id;
  perform private.registrar(format('Funcionário atualizado: %s.', private.limpo(d ->> 'name', 80)), 'user', eu.id);
  return jsonb_build_object('id', conta.id);
end $$;

create function public.painel_usuario_excluir(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('admin');
  conta public.profiles;
begin
  if d ->> 'id' like 'convite:%' then
    delete from public.staff_invites where email = substr(d ->> 'id', 9);
    perform private.registrar('Convite cancelado: ' || substr(d ->> 'id', 9), 'user', eu.id);
    return '{}';
  end if;
  select * into conta from public.profiles where id = (d ->> 'id')::uuid;
  if conta.id is null then raise exception 'Usuário não encontrado.'; end if;
  if conta.id = eu.id then raise exception 'Você não pode excluir a própria conta.'; end if;
  if exists (select 1 from public.orders o where o.customer_id = conta.id) then raise exception 'Esta conta tem compras no histórico. Bloqueie em vez de excluir.'; end if;
  delete from auth.users where id = conta.id;
  perform private.registrar(format('Conta excluída: %s.', conta.name), 'user', eu.id);
  return '{}';
end $$;

/* Confere a permissão antes de o painel pedir ao Supabase Auth o e-mail de senha ou confirmação. */
create function public.painel_usuario_email(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('clientes');
  conta public.profiles;
begin
  if d ->> 'id' like 'convite:%' then raise exception 'Convites entram direto em /entrar/ com o e-mail convidado.'; end if;
  select * into conta from public.profiles where id = (d ->> 'id')::uuid;
  if conta.id is null then raise exception 'Usuário não encontrado.'; end if;
  if eu.role <> 'admin' and conta.role <> 'cliente' then raise exception 'Só um administrador faz isso com a equipe.' using errcode = '42501'; end if;
  return jsonb_build_object('email', conta.email);
end $$;

-- ---------- compras ----------
create function private.endereco_padrao(pessoa uuid) returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(a) - 'user_id' - 'id' - 'created_at' from public.addresses a where a.user_id = pessoa order by a.is_default desc, a.id limit 1
$$;
create function private.gravar_itens(pedido bigint, itens jsonb) returns void language plpgsql set search_path = '' as $$
declare i jsonb;
begin
  if jsonb_typeof(itens) is distinct from 'array' or jsonb_array_length(itens) not between 1 and 100 then raise exception 'Confira os itens do pedido.'; end if;
  delete from public.order_items where order_id = pedido;
  for i in select * from jsonb_array_elements(itens) loop
    if private.limpo(i ->> 'product_name', 100) = '' then raise exception 'Dê um nome a cada item.'; end if;
    insert into public.order_items (order_id, product_id, product_name, qty, unit_price_cents, color, custom_text, font, notes, image)
    values (pedido, (select p.id from public.products p where p.id = (i ->> 'product_id')::bigint), private.limpo(i ->> 'product_name', 100),
      private.entre(i ->> 'qty', 1, 10000), private.entre(i ->> 'unit_price_cents', 0, 99999999), private.limpo(i ->> 'color', 9),
      private.limpo(i ->> 'custom_text', 45), private.limpo(i ->> 'font', 30), private.limpo(i ->> 'notes', 1000),
      case when i ->> 'image' ~ '^(/|https://)[^\s"<>]+$' then private.limpo(i ->> 'image', 500) else '' end);
  end loop;
end $$;
create function private.itens_json(pedido bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_agg(jsonb_build_array(i.product_name, i.qty, i.unit_price_cents) order by i.id) from public.order_items i where i.order_id = pedido
$$;
create function private.responsavel(v text) returns uuid language sql stable set search_path = '' as $$
  select p.id from public.profiles p where p.id::text = v and p.role <> 'cliente'
$$;

create function public.painel_pedido_criar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu       public.profiles := private.exige('vendas');
  conta    public.profiles;
  contato  jsonb;
  novo     public.orders;
  entrega  boolean := d ->> 'delivery_type' = 'delivery';
  subtotal integer;
begin
  if coalesce(d ->> 'conta', '') <> '' then
    select * into conta from public.profiles where id = (d ->> 'conta')::uuid and role = 'cliente';
    if conta.id is null then raise exception 'Cliente não encontrado.'; end if;
    contato := jsonb_build_object('name', conta.name, 'email', conta.email, 'phone', conta.phone);
  else
    contato := jsonb_build_object('name', private.limpo(d #>> '{cliente,name}', 80), 'email', lower(private.limpo(d #>> '{cliente,email}', 120)),
      'phone', left(private.digitos(d #>> '{cliente,phone}'), 13));
  end if;
  if char_length(contato ->> 'name') < 2 then raise exception 'Informe o nome do cliente.'; end if;
  if contato ->> 'email' <> '' and contato ->> 'email' !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe um e-mail válido ou deixe vazio.'; end if;
  if coalesce(d ->> 'origem', '') not in ('whatsapp', 'instagram', 'manual') or coalesce(d ->> 'payment', '') not in ('pending', 'partial', 'paid', 'refunded') then raise exception 'Confira o pedido.'; end if;

  insert into public.orders (customer_id, customer_name, customer_contact, customer_email, customer_phone, guest_contact, source, payment, priority, due_date, assignee_id,
    delivery_type, delivery_address, account_address, shipping_cents, discount_cents, internal_notes)
  values (conta.id, contato ->> 'name', coalesce(nullif(contato ->> 'phone', ''), contato ->> 'email'), contato ->> 'email', contato ->> 'phone',
    case when conta.id is null then contato end, (d ->> 'origem')::public.order_source, (d ->> 'payment')::public.payment_status,
    case when d ->> 'priority' in ('urgent', 'high', 'normal', 'low') then (d ->> 'priority')::public.order_priority else 'normal' end,
    private.data(d ->> 'due_date'), private.responsavel(d ->> 'assignee'), case when entrega then 'delivery' else 'pickup' end::public.delivery_type,
    case when entrega and conta.id is not null then private.endereco_padrao(conta.id) end, entrega and conta.id is not null,
    private.entre(d ->> 'shipping_cents', 0, 9999999), private.entre(d ->> 'discount_cents', 0, 99999999), private.limpo(d ->> 'notes', 2000))
  returning * into novo;
  perform private.gravar_itens(novo.id, d -> 'items');
  select sum(i.qty * i.unit_price_cents) into subtotal from public.order_items i where i.order_id = novo.id;
  if novo.discount_cents > subtotal + novo.shipping_cents then raise exception 'O desconto não pode superar o total.'; end if;
  update public.orders set paid_cents = case novo.payment when 'paid' then private.total(novo.id) when 'partial' then round(private.total(novo.id) / 2.0)::integer else 0 end where id = novo.id;
  perform private.registrar(format('Compra %s cadastrada para %s.', novo.code, contato ->> 'name'), 'order', eu.id);
  return jsonb_build_object('code', novo.code, 'email', '');
end $$;

create function public.painel_pedido_vincular(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('vendas');
  o     public.orders;
  conta public.profiles;
begin
  select * into o from public.orders where code = d ->> 'code' for update;
  if o.id is null then raise exception 'Pedido não encontrado.'; end if;
  if o.source = 'site' then raise exception 'Esta compra foi feita na conta do próprio cliente e não pode mudar de pessoa.'; end if;
  delete from public.order_events where order_id = o.id and linked;
  if o.account_address then
    update public.orders set delivery_address = null, account_address = false where id = o.id returning * into o;
  end if;
  if coalesce(d ->> 'conta', '') = '' then
    update public.orders set customer_id = null, customer_name = coalesce(guest_contact ->> 'name', customer_name),
      customer_email = coalesce(guest_contact ->> 'email', customer_email), customer_phone = coalesce(guest_contact ->> 'phone', customer_phone) where id = o.id;
    insert into public.order_events (order_id, actor_id, staff_only, text) values (o.id, eu.id, true, 'Compra desvinculada da conta.');
    perform private.registrar(format('Compra %s desvinculada da conta.', o.code), 'order', eu.id);
    return '{"email":""}';
  end if;
  select * into conta from public.profiles where id = (d ->> 'conta')::uuid and role = 'cliente' and status = 'active';
  if conta.id is null then raise exception 'Escolha uma conta de cliente ativa.'; end if;
  update public.orders set customer_id = conta.id, customer_name = conta.name, customer_email = conta.email, customer_phone = conta.phone,
    customer_contact = coalesce(nullif(conta.phone, ''), conta.email) where id = o.id;
  if o.delivery_type = 'delivery' and o.delivery_address is null then
    update public.orders set delivery_address = private.endereco_padrao(conta.id), account_address = true where id = o.id;
  end if;
  insert into public.order_events (order_id, actor_id, by_staff, linked, text) values (o.id, eu.id, true, true, 'Compra adicionada à sua conta pela equipe.');
  insert into public.order_events (order_id, actor_id, staff_only, text) values (o.id, eu.id, true, format('Compra vinculada à conta de %s.', conta.name));
  perform private.registrar(format('Compra %s vinculada a %s.', o.code, conta.name), 'order', eu.id);
  return '{"email":""}';
end $$;

create function public.painel_pedido_atualizar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu     public.profiles := private.exige('compras');
  o      public.orders;
  antes  jsonb;
  total  integer;
  linha  text;
begin
  select * into o from public.orders where code = d ->> 'code' for update;
  if o.id is null then raise exception 'Pedido não encontrado.'; end if;
  if coalesce(d ->> 'status', '') not in ('new', 'waiting_art', 'approved', 'production', 'ready', 'delivered', 'cancelled')
     or coalesce(d ->> 'payment', '') not in ('pending', 'partial', 'paid', 'refunded')
     or coalesce(d ->> 'priority', '') not in ('urgent', 'high', 'normal', 'low') then raise exception 'Confira o pedido.'; end if;
  antes := private.itens_json(o.id);
  perform private.gravar_itens(o.id, d -> 'items');
  if not ('vendas' = any (private.areas(eu.role, eu.permissoes)))
     and (antes is distinct from private.itens_json(o.id) or d ->> 'payment' <> o.payment::text
          or private.entre(d ->> 'shipping_cents', 0, 9999999) <> o.shipping_cents or private.entre(d ->> 'discount_cents', 0, 9999999) <> o.discount_cents) then
    raise exception 'Você não tem permissão para mudar valores ou pagamento.' using errcode = '42501';
  end if;
  update public.orders set status = (d ->> 'status')::public.order_status, payment = (d ->> 'payment')::public.payment_status, priority = (d ->> 'priority')::public.order_priority,
    shipping_cents = private.entre(d ->> 'shipping_cents', 0, 9999999), discount_cents = private.entre(d ->> 'discount_cents', 0, 9999999), due_date = private.data(d ->> 'due_date'),
    tracking_code = private.limpo(d ->> 'tracking_code', 40), assignee_id = private.responsavel(d ->> 'assignee'), internal_notes = private.limpo(d ->> 'notes', 2000)
  where id = o.id;
  total := private.total(o.id);
  if d ->> 'payment' <> o.payment::text then
    update public.orders set paid_cents = case d ->> 'payment' when 'paid' then total when 'partial' then round(total / 2.0)::integer else 0 end where id = o.id;
  elsif d ->> 'payment' = 'paid' then
    update public.orders set paid_cents = total where id = o.id;
  end if;
  -- Compra cancelada devolve o cupom ao cliente.
  if d ->> 'status' = 'cancelled' then delete from public.coupon_redemptions where order_id = o.id; end if;
  if jsonb_typeof(d -> 'log') = 'array' then
    for linha in select * from jsonb_array_elements_text(d -> 'log') limit 20 loop
      insert into public.order_events (order_id, actor_id, staff_only, text) values (o.id, eu.id, true, left(linha, 200));
      perform private.registrar(o.code || ': ' || linha, 'order', eu.id);
    end loop;
  end if;
  return '{}';
end $$;

-- ---------- cupons ----------
create function public.painel_cupom_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu       public.profiles := private.exige('cupons');
  codigo   text := upper(private.limpo(d ->> 'code', 30));
  original text := coalesce(d ->> 'original', '');
  tipo     text := d ->> 'kind';
  v        integer;
  cliente  uuid;
  ativo    boolean := coalesce((d ->> 'active')::boolean, false);
  minimo   integer := round(greatest(0, coalesce(nullif(d ->> 'min', '')::numeric, 0)) * 100)::integer;
  validade timestamptz;
begin
  if codigo !~ '^[A-Z0-9_-]{3,30}$' then raise exception 'O código precisa ter de 3 a 30 letras ou números, sem espaços.'; end if;
  if coalesce(tipo, '') not in ('percent', 'fixed', 'free_shipping') then raise exception 'Escolha o tipo de desconto.'; end if;
  v := case tipo when 'percent' then round(coalesce(nullif(d ->> 'value', '')::numeric, 0)) when 'fixed' then round(coalesce(nullif(d ->> 'value', '')::numeric, 0) * 100) else 0 end;
  if tipo = 'percent' and v not between 1 and 90 then raise exception 'Use de 1%% a 90%% de desconto.'; end if;
  if tipo = 'fixed' and v < 1 then raise exception 'Informe o valor do desconto.'; end if;
  if coalesce(d ->> 'expires', '') <> '' then
    if private.data(d ->> 'expires') is null then raise exception 'Confira a validade.'; end if;
    validade := (d ->> 'expires' || ' 23:59:59-03')::timestamptz;
  end if;
  if d ->> 'alcance' = 'cliente' then
    select id into cliente from public.profiles where id::text = d ->> 'conta' and role = 'cliente';
    if cliente is null then raise exception 'Cliente não encontrado.'; end if;
  end if;
  if codigo <> original and exists (select 1 from public.coupons c where c.code = codigo) then raise exception 'Já existe um cupom com este código.'; end if;
  if original = '' then
    insert into public.coupons (code, description, kind, value, min_order_cents, expires_at, max_uses, is_public, customer_id, active)
    values (codigo, private.limpo(d ->> 'description', 120), tipo::public.coupon_kind, v, minimo, validade,
      nullif(private.entre(d ->> 'max_uses', 0, 100000), 0), coalesce(d ->> 'alcance', '') = 'todos', cliente, ativo);
  else
    if codigo <> original and exists (select 1 from public.orders o where o.coupon_code = original) then raise exception 'Este cupom já foi usado: o código não pode mudar.'; end if;
    update public.coupons set code = codigo, description = private.limpo(d ->> 'description', 120), kind = tipo::public.coupon_kind, value = v, min_order_cents = minimo,
      expires_at = validade, max_uses = nullif(private.entre(d ->> 'max_uses', 0, 100000), 0), is_public = coalesce(d ->> 'alcance', '') = 'todos', customer_id = cliente, active = ativo
    where code = original;
    if not found then raise exception 'Cupom não encontrado.'; end if;
  end if;
  perform private.registrar(format('Cupom %s %s.', codigo, case when original = '' then 'criado' else 'atualizado' end), 'coupon', eu.id);
  return '{}';
end $$;

create function public.painel_cupom_excluir(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare eu public.profiles := private.exige('cupons');
begin
  if exists (select 1 from public.orders o where o.coupon_code = d ->> 'code') then raise exception 'Este cupom já foi usado em compras. Desative em vez de excluir.'; end if;
  delete from public.coupons where code = d ->> 'code';
  if not found then raise exception 'Cupom não encontrado.'; end if;
  perform private.registrar(format('Cupom %s excluído.', d ->> 'code'), 'coupon', eu.id);
  return '{}';
end $$;

-- ---------- orçamentos ----------
create function public.painel_orcamento_atualizar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare eu public.profiles := private.exige('orcamentos');
begin
  if coalesce(d ->> 'status', '') not in ('new', 'answered', 'converted', 'discarded') then raise exception 'Confira a situação.'; end if;
  update public.quotes set status = (d ->> 'status')::public.quote_status, notes = private.limpo(d ->> 'notes', 2000) where code = d ->> 'code';
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  perform private.registrar(format('Orçamento %s atualizado.', d ->> 'code'), 'quote', eu.id);
  return '{}';
end $$;

create function public.painel_orcamento_responder(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('orcamentos');
  valor integer := round(greatest(0, coalesce(nullif(d ->> 'valor', '')::numeric, 0)) * 100)::integer;
  q     public.quotes;
begin
  if valor = 0 or private.limpo(d ->> 'mensagem', 2000) = '' then raise exception 'Informe o valor e a mensagem.'; end if;
  update public.quotes set status = 'answered', respostas = respostas || jsonb_build_array(jsonb_build_object('at', now(), 'por', eu.name, 'value_cents', valor,
    'prazo', private.limpo(d ->> 'prazo', 80), 'message', private.limpo(d ->> 'mensagem', 2000))) where code = d ->> 'code' returning * into q;
  if q.id is null then raise exception 'Orçamento não encontrado.'; end if;
  perform private.registrar(format('Orçamento %s respondido para %s.', q.code, q.name), 'quote', eu.id);
  return jsonb_build_object('email', '');
end $$;

-- ---------- suporte ----------
create function public.painel_chamado_responder_equipe(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu public.profiles := private.exige('suporte');
  t  public.support_tickets;
begin
  if private.limpo(d ->> 'body', 4000) = '' then raise exception 'Escreva a resposta.'; end if;
  select * into t from public.support_tickets where id = (d ->> 'id')::bigint;
  if t.id is null then raise exception 'Chamado não encontrado.'; end if;
  insert into public.support_messages (ticket_id, author_id, from_staff, body) values (t.id, eu.id, true, private.limpo(d ->> 'body', 4000));
  update public.support_tickets set status = 'answered' where id = t.id;
  perform private.registrar(format('Chamado %s respondido.', t.code), 'ticket', eu.id);
  return '{}';
end $$;

create function public.painel_chamado_atribuir(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu     public.profiles := private.exige('suporte');
  pessoa public.profiles;
begin
  if coalesce(d ->> 'assignee', '') <> '' then
    select * into pessoa from public.profiles p where p.id::text = d ->> 'assignee' and p.status = 'active' and 'suporte' = any (private.areas(p.role, p.permissoes));
    if pessoa.id is null then raise exception 'Esta pessoa não tem acesso ao suporte.'; end if;
  end if;
  update public.support_tickets set assignee_id = pessoa.id where id = (d ->> 'id')::bigint;
  if not found then raise exception 'Chamado não encontrado.'; end if;
  perform private.registrar(format('Chamado SUP-%s: %s.', d ->> 'id', coalesce('atribuído a ' || pessoa.name, 'sem responsável')), 'ticket', eu.id);
  return '{}';
end $$;

create function public.painel_chamado_status(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare eu public.profiles := private.exige('suporte');
begin
  if coalesce(d ->> 'status', '') not in ('open', 'answered', 'waiting_customer', 'closed') then raise exception 'Confira a situação.'; end if;
  update public.support_tickets set status = (d ->> 'status')::public.ticket_status where id = (d ->> 'id')::bigint;
  if not found then raise exception 'Chamado não encontrado.'; end if;
  perform private.registrar(format('Chamado SUP-%s %s.', d ->> 'id', case when d ->> 'status' = 'closed' then 'encerrado' else 'reaberto' end), 'ticket', eu.id);
  return '{}';
end $$;

-- ---------- loja ----------
create function public.painel_config_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu public.profiles := private.exige('configuracoes');
  c  jsonb := d -> 'config';
begin
  if char_length(private.limpo(c ->> 'storeName', 400)) < 2 then raise exception 'Informe o nome da loja.'; end if;
  if coalesce(c ->> 'whatsapp', '') !~ '^(\d{12,15})?$' then raise exception 'Informe um WhatsApp válido com DDD.'; end if;
  if coalesce(c ->> 'instagram', '') !~ '^([\w.]{1,30})?$' then raise exception 'Informe um perfil válido do Instagram.'; end if;
  if coalesce(c ->> 'mapUrl', '') !~ '^(https://.*)?$' then raise exception 'Use um link HTTPS do Google Maps.'; end if;
  if coalesce(c ->> 'email', '') !~ '^([^@\s]+@[^@\s]+\.[^@\s]+)?$' then raise exception 'Informe um e-mail válido.'; end if;
  insert into public.store_settings (id) values (1) on conflict do nothing;
  update public.store_settings set store_name = private.limpo(c ->> 'storeName', 400), tagline = private.limpo(c ->> 'tagline', 400), description = private.limpo(c ->> 'description', 400),
    email = private.limpo(c ->> 'email', 400), whatsapp = coalesce(c ->> 'whatsapp', ''), whatsapp_message = private.limpo(c ->> 'whatsappMessage', 400), instagram = coalesce(c ->> 'instagram', ''),
    show_whatsapp = coalesce((c ->> 'showWhatsApp')::boolean, false), show_instagram = coalesce((c ->> 'showInstagram')::boolean, false), street = private.limpo(c ->> 'street', 400),
    number = private.limpo(c ->> 'number', 400), complement = private.limpo(c ->> 'complement', 400), district = private.limpo(c ->> 'district', 400), city = private.limpo(c ->> 'city', 400),
    state = private.limpo(c ->> 'state', 400), zip = private.digitos(c ->> 'zip'), map_url = private.limpo(c ->> 'mapUrl', 1000), show_address = coalesce((c ->> 'showAddress')::boolean, false),
    pickup_enabled = coalesce((c ->> 'pickupEnabled')::boolean, false), pickup_instructions = private.limpo(c ->> 'pickupInstructions', 400),
    hours = case when jsonb_typeof(c -> 'hours') = 'array' then c -> 'hours' else '[]' end, allow_purchases = coalesce((c ->> 'allowPurchases')::boolean, true)
  where id = 1;
  perform private.registrar('Configurações da loja atualizadas.', 'settings', eu.id);
  return '{}';
end $$;

create function public.painel_filtros_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu  public.profiles := private.exige('filtros');
  ids constant text[] := array['categorias', 'kit', 'disponibilidade', 'preco', 'cores'];
begin
  if jsonb_typeof(d -> 'filtros') is distinct from 'array'
     or (select array_agg(f ->> 'id' order by f ->> 'id') from jsonb_array_elements(d -> 'filtros') f) is distinct from (select array_agg(i order by i) from unnest(ids) i) then
    raise exception 'Lista de filtros inválida.';
  end if;
  insert into public.store_settings (id) values (1) on conflict do nothing;
  update public.store_settings set filtros = (select jsonb_agg(jsonb_build_object('id', f ->> 'id', 'name', coalesce(nullif(private.limpo(f ->> 'name', 40), ''), f ->> 'id'),
    'active', coalesce((f ->> 'active')::boolean, false)) order by n) from jsonb_array_elements(d -> 'filtros') with ordinality x (f, n)) where id = 1;
  perform private.registrar('Filtros do catálogo atualizados.', 'catalog', eu.id);
  return '{}';
end $$;

-- ---------- produtos ----------
create function public.painel_produtos_listar(d jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exige('equipe');
  return jsonb_build_object('produtos', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'category', coalesce(c.name, ''), 'description', p.description,
      'price', coalesce(p.price_cents, 0) / 100.0, 'sku', coalesce(p.sku, ''), 'status', p.status, 'availability', p.availability, 'stock', p.stock, 'img', p.img_key,
      'image', coalesce(p.image_path, ''), 'colors', p.colors, 'tag', coalesce(t.name, ''), 'featured', p.featured, 'customizable', p.customizable, 'leadDays', p.lead_days,
      'createdAt', p.created_at) order by p.position, p.id desc)
    from public.products p left join public.categories c on c.id = p.category_id left join public.collections t on t.id = p.collection_id),
    'promos', (select coalesce(jsonb_object_agg(p.id, p.discount_percent), '{}') from public.products p where p.discount_percent > 0));
end $$;

create function private.apelido(v text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(v), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z0-9]+', '-', 'g'), '-')
$$;

/* Cria ou atualiza; não apaga os que não vieram (outra pessoa pode ter criado um produto agora). */
create function public.painel_produtos_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('produtos');
  p     jsonb;
  cat   bigint;
  col   bigint;
  preco numeric;
begin
  if jsonb_typeof(d -> 'produtos') is distinct from 'array' or jsonb_array_length(d -> 'produtos') > 2000 then raise exception 'Lista de produtos inválida.'; end if;
  for p in select * from jsonb_array_elements(d -> 'produtos') loop
    preco := (p ->> 'price')::numeric;
    if (p ->> 'id')::bigint < 1 or private.limpo(p ->> 'name', 100) = '' or preco is null or preco not between 0 and 999999 then raise exception 'Confira o nome e o preço dos produtos.'; end if;
    cat := null; col := null;
    if private.limpo(p ->> 'category', 60) <> '' then
      insert into public.categories (slug, name) values (private.apelido(private.limpo(p ->> 'category', 60)), private.limpo(p ->> 'category', 60)) on conflict do nothing;
      select id into cat from public.categories where name = private.limpo(p ->> 'category', 60) or slug = private.apelido(private.limpo(p ->> 'category', 60)) limit 1;
    end if;
    if private.limpo(p ->> 'tag', 40) <> '' then
      insert into public.collections (slug, name) values (private.apelido(private.limpo(p ->> 'tag', 40)), private.limpo(p ->> 'tag', 40)) on conflict do nothing;
      select id into col from public.collections where name = private.limpo(p ->> 'tag', 40) or slug = private.apelido(private.limpo(p ->> 'tag', 40)) limit 1;
    end if;
    insert into public.products as x (id, slug, sku, name, description, category_id, collection_id, price_cents, status, availability, stock, lead_days, colors, customizable, featured, position, img_key, image_path)
    overriding system value
    values ((p ->> 'id')::bigint, private.apelido(left(p ->> 'name', 80)) || '-' || (p ->> 'id'), nullif(private.limpo(p ->> 'sku', 30), ''), private.limpo(p ->> 'name', 100), private.limpo(p ->> 'description', 1500),
      cat, col, round(preco * 100)::integer, case when p ->> 'status' in ('active', 'archived') then p ->> 'status' else 'draft' end::public.product_status,
      case when p ->> 'availability' = 'ready' then 'ready' else 'made_to_order' end::public.product_availability, private.entre(p ->> 'stock', 0, 1000000), private.entre(p ->> 'leadDays', 0, 1000),
      coalesce((select array_agg(lower(c)) from (select c from jsonb_array_elements_text(case when jsonb_typeof(p -> 'colors') = 'array' then p -> 'colors' else '[]' end) c where c ~* '^#[a-f0-9]{6}$' limit 12) k), '{}'),
      coalesce((p ->> 'customizable')::boolean, false), coalesce((p ->> 'featured')::boolean, false), 0,
      case when p ->> 'img' ~ '^\w{1,30}$' then p ->> 'img' else '' end, case when p ->> 'image' ~ '^(/|https://)[^s"''<>]+$' then left(p ->> 'image', 500) end)
    on conflict (id) do update set sku = excluded.sku, name = excluded.name, description = excluded.description, category_id = excluded.category_id, collection_id = excluded.collection_id,
      price_cents = excluded.price_cents, status = excluded.status, availability = excluded.availability, stock = excluded.stock, lead_days = excluded.lead_days, colors = excluded.colors,
      customizable = excluded.customizable, featured = excluded.featured, img_key = excluded.img_key, image_path = excluded.image_path;
  end loop;
  perform setval(pg_get_serial_sequence('public.products', 'id'), greatest((select max(id) from public.products), 1));
  return jsonb_build_object('total', jsonb_array_length(d -> 'produtos'));
exception when unique_violation then
  raise exception 'Há dois produtos com o mesmo código (SKU).';
end $$;

create function public.painel_promocoes_salvar(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare total integer;
begin
  perform private.exige('configuracoes', 'produtos');
  if jsonb_typeof(d -> 'mapa') is distinct from 'object'
     or exists (select 1 from jsonb_each_text(d -> 'mapa') m where m.key !~ '^\d{1,15}$' or m.value !~ '^([1-9]|[1-8]\d|90)$') then
    raise exception 'Use de 1%% a 90%% de desconto, sem casas decimais.';
  end if;
  update public.products p set discount_percent = coalesce((d -> 'mapa' ->> p.id::text)::smallint, 0)
  where p.discount_percent <> coalesce((d -> 'mapa' ->> p.id::text)::smallint, 0);
  select count(*) into total from public.products where discount_percent > 0;
  return jsonb_build_object('total', total);
end $$;

create function public.painel_promocoes_inscritos(d jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exige('equipe');
  return jsonb_build_object('total', (select count(*) from public.profiles p join auth.users u on u.id = p.id
    where p.role = 'cliente' and p.status = 'active' and p.marketing_opt_in and u.email_confirmed_at is not null));
end $$;

-- =====================================================================
-- Acesso: quem pode o quê
-- =====================================================================
-- A equipe usa as funções painel_*; as tabelas ficam para o próprio cliente.
drop policy "perfil: equipe de atendimento vê todos" on public.profiles;
drop policy "perfil: produção vê a equipe" on public.profiles;
drop policy "perfil: admin edita todos" on public.profiles;
drop policy "convites: admin" on public.staff_invites;
drop policy "categorias: admin" on public.categories;
drop policy "coleções: admin" on public.collections;
drop policy "cores: admin" on public.colors;
drop policy "produtos: admin" on public.products;
drop policy "filtros: admin" on public.catalog_filters;
drop policy "opções de filtro: admin" on public.catalog_filter_options;
drop policy "configurações: leitura pública" on public.store_settings;
drop policy "configurações: admin" on public.store_settings;
drop policy "pedidos: equipe vê" on public.orders;
drop policy "pedidos: equipe cria" on public.orders;
drop policy "pedidos: equipe edita" on public.orders;
drop policy "pedidos: admin exclui" on public.orders;
drop policy "itens: equipe" on public.order_items;
drop policy "histórico: equipe" on public.order_events;
drop policy "histórico: cliente vê o dos seus" on public.order_events;
drop policy "orçamentos: cliente envia" on public.quotes;
drop policy "orçamentos: atendimento" on public.quotes;
drop policy "atividade: equipe lê" on public.activity_log;
drop policy "atividade: equipe registra" on public.activity_log;
drop policy "endereços: atendimento vê" on public.addresses;
drop policy "cupons: equipe vê" on public.coupons;
drop policy "cupons: admin gerencia" on public.coupons;
drop policy "usos de cupom: equipe" on public.coupon_redemptions;
drop policy "carteira: atendimento gerencia" on public.wallet_transactions;
drop policy "chamados: atendimento" on public.support_tickets;
drop policy "mensagens: atendimento" on public.support_messages;
drop policy "fotos: admin envia" on storage.objects;
drop policy "fotos: admin altera" on storage.objects;
drop policy "fotos: admin apaga" on storage.objects;
drop policy "arquivos: equipe vê todos" on storage.objects;

create policy "histórico: cliente vê o dos seus" on public.order_events for select to authenticated
  using (not staff_only and exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid())));
create policy "carteira: vendas gerencia" on public.wallet_transactions for all to authenticated
  using ((select public.pode('vendas'))) with check ((select public.pode('vendas')));
create policy "fotos: produtos envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.pode('produtos')));
create policy "fotos: produtos altera" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.pode('produtos')));
create policy "fotos: produtos apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.pode('produtos')));
create policy "arquivos: equipe vê" on storage.objects for select to authenticated
  using (bucket_id = 'customer-files' and (select public.pode('orcamentos', 'compras', 'vendas')));

-- Permissões escritas uma a uma: nada depende do padrão do projeto.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.collections, public.colors, public.products, public.catalog_filters, public.catalog_filter_options to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, phone, cpf, terms_accepted_at, marketing_opt_in) on public.profiles to authenticated;
grant select, insert, update, delete on public.favorites, public.addresses to authenticated;
grant select (id, code, customer_id, customer_name, customer_contact, customer_email, customer_phone, source, status, payment, paid_cents, due_date, delivery_type, delivery_address,
  shipping_method, shipping_cents, discount_cents, coupon_code, wallet_cents, method, installments, tracking_code, customer_note, created_at, updated_at) on public.orders to authenticated;
grant select on public.order_items, public.order_totals to authenticated;
grant select (id, order_id, at, text, staff_only) on public.order_events to authenticated;
grant select (id, code, customer_id, name, contact, email, phone, service_type, qty, desired_date, description, link, file_path, status, respostas, created_at, updated_at) on public.quotes to authenticated;
grant select on public.coupons, public.coupon_redemptions to authenticated;
grant select, delete on public.customer_coupons to authenticated;
grant select, insert, update, delete on public.wallet_transactions to authenticated;
grant select on public.wallet_balances to authenticated;
grant select (id, code, customer_id, order_id, category, subject, status, created_at, updated_at) on public.support_tickets to authenticated;
grant insert (customer_id, category, subject, order_id) on public.support_tickets to authenticated;
grant update (status) on public.support_tickets to authenticated;
grant select on public.support_messages to authenticated;
grant insert (ticket_id, author_id, body) on public.support_messages to authenticated;

-- Funções: só as que o navegador precisa.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant execute on function public.loja() to anon, authenticated;
grant execute on function public.is_staff(), public.is_admin(), public.has_role(public.user_role[]), public.current_role_name() to anon, authenticated;
grant execute on function public.cpf_valido(text), public.pode(text[]), public.adicionar_cupom(text), public.place_order(jsonb, text, text, text), public.orcamento_pedir(jsonb), public.painel() to authenticated;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as assinatura from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname like 'painel\_%' loop
    execute format('grant execute on function %s to authenticated', f.assinatura);
  end loop;
end $$;

-- O guarda do perfil também protege as permissões.
create or replace function public.guard_profile_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.cpf is distinct from old.cpf and old.cpf is not null
     and (select auth.uid()) is not null
     and not public.has_role(array['admin', 'atendimento']::public.user_role[]) then
    raise exception 'Para alterar o CPF, fale com a Quartzo.';
  end if;
  if (new.role is distinct from old.role or new.status is distinct from old.status
      or new.email is distinct from old.email or new.permissoes is distinct from old.permissoes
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
