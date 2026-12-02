-- Promoções: desconto (%) por produto e consentimento para receber por e-mail.
alter table public.products
  add column discount_percent smallint not null default 0 check (discount_percent between 0 and 90);

comment on column public.products.discount_percent is 'Desconto em % na loja (0 = sem promoção).';
comment on column public.profiles.marketing_opt_in is 'Aceitou receber promoções e novidades por e-mail.';

-- Pedido feito pela loja: igual à versão anterior, agora com o preço promocional.
create or replace function public.place_order(items jsonb, customer_note text default '', contact text default '')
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
      round(coalesce(prod.price_cents, 0) * (100 - prod.discount_percent) / 100.0)::integer,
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
