-- =====================================================================
-- Vínculo com o app desktop "Quartzo — Gestão & Controle"
--
-- O app não faz login: ele manda uma chave em cada chamada (docs/APP.md).
-- O banco guarda só o resumo (sha256) da chave. Criar e cancelar chave só no
-- SQL Editor do Supabase:
--   select public.app_chave_criar('Computador da loja');   -- mostra a chave uma única vez
--   select public.app_chave_cancelar('Computador da loja');
-- =====================================================================
create table public.app_keys (
  id           bigint generated always as identity primary key,
  name         text not null unique,
  key_hash     bytea not null unique,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
alter table public.app_keys enable row level security;
revoke all on public.app_keys from anon, authenticated;

create function public.app_chave_criar(nome text) returns text
language plpgsql security definer set search_path = '' as $$
declare chave text := 'qz_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into public.app_keys (name, key_hash) values (nome, sha256(convert_to(chave, 'UTF8')));
  return chave;
end $$;

create function public.app_chave_cancelar(nome text) returns void
language sql security definer set search_path = '' as $$
  update public.app_keys set revoked_at = now() where name = nome
$$;

create function private.conferir_chave(chave text) returns text
language plpgsql security definer set search_path = '' as $$
declare quem text;
begin
  update public.app_keys set last_used_at = now()
  where key_hash = sha256(convert_to(coalesce(chave, ''), 'UTF8')) and revoked_at is null returning name into quem;
  if quem is null then raise exception 'Chave do app inválida.' using errcode = '28000'; end if;
  return quem;
end $$;

/* Tudo o que mudou desde a última leitura. Guarde o "agora" da resposta e mande como "desde" na próxima. */
create function public.app_ler(chave text, desde timestamptz default '-infinity') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.conferir_chave(chave);
  return jsonb_build_object(
    'agora', now() - interval '1 minute',  -- folga para gravações ainda em andamento; reler é inofensivo
    'produtos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'external_id', p.external_product_id, 'sku', p.sku, 'name', p.name, 'category', c.name,
        'price_cents', p.price_cents, 'discount_percent', p.discount_percent, 'status', p.status, 'availability', p.availability, 'stock', p.stock, 'updated_at', p.updated_at) order by p.id), '[]')
      from public.products p left join public.categories c on c.id = p.category_id where p.updated_at >= desde),
    'pedidos', (select coalesce(jsonb_agg((private.pedido_json(o) - 'log' - 'events') || jsonb_build_object('external_id', o.external_sale_id, 'total_cents', private.total(o.id), 'updated_at', o.updated_at) order by o.id), '[]')
      from public.orders o where o.updated_at >= desde));
end $$;

/*
 * tipo 'produto' (id = número): external_id, stock, price_cents
 * tipo 'pedido'  (id = código): external_id, status, payment, tracking_code, due_date
 * Só muda os campos enviados.
 */
create function public.app_gravar(chave text, tipo text, id text, dados jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  quem text := private.conferir_chave(chave);
  o    public.orders;
begin
  if tipo = 'produto' then
    update public.products p set
      external_product_id = case when dados ? 'external_id' then (dados ->> 'external_id')::integer else p.external_product_id end,
      stock       = case when dados ? 'stock' then (dados ->> 'stock')::integer else p.stock end,
      price_cents = case when dados ? 'price_cents' then (dados ->> 'price_cents')::integer else p.price_cents end
    where p.id = app_gravar.id::bigint;
    if not found then raise exception 'Produto não encontrado.'; end if;
  elsif tipo = 'pedido' then
    update public.orders x set
      external_sale_id = case when dados ? 'external_id' then (dados ->> 'external_id')::integer else x.external_sale_id end,
      status        = case when dados ? 'status' then (dados ->> 'status')::public.order_status else x.status end,
      payment       = case when dados ? 'payment' then (dados ->> 'payment')::public.payment_status else x.payment end,
      tracking_code = case when dados ? 'tracking_code' then private.limpo(dados ->> 'tracking_code', 40) else x.tracking_code end,
      due_date      = case when dados ? 'due_date' then private.data(dados ->> 'due_date') else x.due_date end
    where x.code = app_gravar.id returning * into o;
    if o.id is null then raise exception 'Pedido não encontrado.'; end if;
    if dados ? 'payment' then
      update public.orders set paid_cents = case o.payment when 'paid' then private.total(o.id) when 'partial' then round(private.total(o.id) / 2.0)::integer else 0 end where public.orders.id = o.id;
    end if;
    if o.status = 'cancelled' then delete from public.coupon_redemptions r where r.order_id = o.id; end if;
  else
    raise exception 'Tipo inválido: use produto ou pedido.';
  end if;
  perform private.registrar(format('App (%s): %s %s atualizado.', quem, tipo, id), 'system');
  return '{"ok": true}';
end $$;

-- Mudar os itens também marca o pedido como alterado, para o app perceber.
create function public.touch_order() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set updated_at = now() where id = coalesce(new.order_id, old.order_id);
  return null;
end $$;
create trigger order_items_touch after insert or update or delete on public.order_items for each row execute function public.touch_order();

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.app_chave_criar(text), public.app_chave_cancelar(text), public.touch_order(),
  public.app_ler(text, timestamptz), public.app_gravar(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.app_ler(text, timestamptz), public.app_gravar(text, text, text, jsonb) to anon;
