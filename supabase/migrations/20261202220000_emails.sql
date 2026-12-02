-- =====================================================================
-- E-mails da loja: fila de envio
--   * o banco põe na fila (gatilhos e funções do painel) só o tipo e o número do registro;
--     destinatário e conteúdo saem do banco na hora do envio, nunca do navegador
--   * a Edge Function enviar-emails pega um por vez, monta com src/emails/modelos.js e envia pelo Gmail
--   * esta migração não envia nada: quem liga é supabase/ligar-emails.sql (docs/SETUP.md, 3.2)
-- Os e-mails de conta (confirmar e senha) são do Supabase Auth e não passam por aqui.
-- =====================================================================
create table public.email_fila (
  id          bigint generated always as identity primary key,
  tipo        text not null check (tipo in ('recebido', 'comprovante', 'etapa', 'vinculada', 'orcamento', 'suporte', 'promocoes')),
  dados       jsonb not null,               -- números dos registros, ex.: {"pedido": 12}
  chave       text unique,                  -- impede o mesmo aviso duas vezes
  para        text not null default '',     -- preenchido na hora do envio
  status      text not null default 'pendente' check (status in ('pendente', 'enviando', 'enviado', 'erro', 'cancelado')),
  tentativas  integer not null default 0,
  erro        text not null default '',
  apos        timestamptz not null default now(),
  criado_em   timestamptz not null default now(),
  pego_em     timestamptz,
  enviado_em  timestamptz
);
create index email_fila_pendentes on public.email_fila (apos) where status in ('pendente', 'enviando');
create index email_fila_enviados on public.email_fila (enviado_em) where status = 'enviado';
alter table public.email_fila enable row level security;  -- sem regra: ninguém lê pela API
revoke all on public.email_fila from anon, authenticated;

-- Senha recusada ou limite do Gmail: a fila inteira espera.
create table public.email_pausa (
  id     integer primary key default 1 check (id = 1),
  ate    timestamptz not null default '-infinity',
  motivo text not null default ''
);
insert into public.email_pausa default values;
alter table public.email_pausa enable row level security;
revoke all on public.email_pausa from anon, authenticated;

alter table public.profiles add column descadastro uuid not null default gen_random_uuid() unique;  -- link "não quero mais receber"

create function private.email_por(tipo text, dados jsonb, chave text) returns void
language sql security definer set search_path = '' as $$
  insert into public.email_fila (tipo, dados, chave) values (tipo, dados, chave) on conflict do nothing
$$;

-- ---------- gatilhos ----------
create function public.email_pedido() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.source = 'site' then perform private.email_por('recebido', jsonb_build_object('pedido', new.id), 'recebido:' || new.id); end if;
    return null;
  end if;
  if new.payment = 'paid' and old.payment <> 'paid' then
    perform private.email_por('comprovante', jsonb_build_object('pedido', new.id), 'comprovante:' || new.id);
  end if;
  if new.status in ('production', 'ready', 'delivered') and new.status <> old.status
     or new.status = 'ready' and new.tracking_code <> '' and new.tracking_code <> old.tracking_code then
    perform private.email_por('etapa', jsonb_build_object('pedido', new.id, 'etapa', new.status), format('etapa:%s:%s:%s', new.id, new.status, new.tracking_code));
  end if;
  return null;
end $$;
create trigger orders_email after insert or update of status, payment, tracking_code on public.orders
  for each row execute function public.email_pedido();

create function public.email_suporte() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.email_por('suporte', jsonb_build_object('mensagem', new.id), 'suporte:' || new.id);
  return null;
end $$;
create trigger support_messages_email after insert on public.support_messages
  for each row when (new.from_staff) execute function public.email_suporte();

create function public.email_orcamento() returns trigger language plpgsql security definer set search_path = '' as $$
declare n integer := jsonb_array_length(new.respostas);
begin
  if n > jsonb_array_length(old.respostas) then
    perform private.email_por('orcamento', jsonb_build_object('orcamento', new.id, 'n', n - 1), format('orcamento:%s:%s', new.id, n - 1));
  end if;
  return null;
end $$;
create trigger quotes_email after update of respostas on public.quotes for each row execute function public.email_orcamento();

-- ---------- painel ----------
/* tipo 'resumo' (comprovante, se pago) ou 'vinculada'. O destinatário é o do pedido. */
create function public.painel_email_pedido(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu   public.profiles := private.exige('vendas');
  o    public.orders;
  tipo text;
begin
  select * into o from public.orders where code = d ->> 'code';
  if o.id is null then raise exception 'Pedido não encontrado.'; end if;
  if o.customer_email = '' then raise exception 'Este cliente não tem um e-mail válido.'; end if;
  tipo := case when d ->> 'tipo' = 'vinculada' then 'vinculada' when o.payment = 'paid' then 'comprovante' else 'recebido' end;
  if d ->> 'tipo' = 'comprovante' and tipo <> 'comprovante' then raise exception 'O comprovante é só de pedidos pagos.'; end if;
  -- No máximo um por minuto: dois cliques não viram dois e-mails.
  perform private.email_por(tipo, jsonb_build_object('pedido', o.id), format('%s:%s:%s', tipo, o.id, to_char(now(), 'YYYYMMDDHH24MI')));
  return jsonb_build_object('email', o.customer_email);
end $$;

/* Só para quem aceitou e confirmou o e-mail. As mesmas promoções não vão de novo para a mesma pessoa em 7 dias. */
create function public.painel_promocoes_enviar(d jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  eu    public.profiles := private.exige('configuracoes');
  lista text;
  total integer;
begin
  perform pg_advisory_xact_lock(hashtext('promocoes'));
  select md5(string_agg(p.id || '=' || p.discount_percent, ',' order by p.id)) into lista from public.products p where p.status = 'active' and p.discount_percent > 0;
  if lista is null then raise exception 'Nenhum item em promoção. Defina os descontos e salve.'; end if;
  insert into public.email_fila (tipo, dados)
  select 'promocoes', jsonb_build_object('perfil', p.id, 'lista', lista)
  from public.profiles p join auth.users u on u.id = p.id
  where p.role = 'cliente' and p.status = 'active' and p.marketing_opt_in and u.email_confirmed_at is not null
    and not exists (select 1 from public.email_fila f where f.tipo = 'promocoes' and f.dados ->> 'perfil' = p.id::text and f.dados ->> 'lista' = lista
                    and f.status <> 'cancelado' and f.criado_em > now() - interval '7 days');
  get diagnostics total = row_count;
  return jsonb_build_object('enviados', total);
end $$;

-- A resposta vai para o e-mail da conta de quem pediu.
create or replace function public.painel_orcamento_responder(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  return jsonb_build_object('email', coalesce((select p.email from public.profiles p where p.id = q.customer_id), q.email));
end $$;

-- ---------- descadastro ----------
create function public.descadastrar(codigo uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set marketing_opt_in = false where descadastro = codigo;
  return found;
end $$;

-- ---------- envio (só a Edge Function) ----------
/* O conteúdo do e-mail, ou nulo se ele não deve mais sair. */
create function private.email_montar(f public.email_fila) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  o public.orders;
  r jsonb;
begin
  if f.tipo in ('recebido', 'comprovante', 'vinculada', 'etapa') then
    select * into o from public.orders where id = (f.dados ->> 'pedido')::bigint;
    if o.id is null or o.customer_email = '' or o.status = 'cancelled'
       or f.tipo = 'comprovante' and o.payment <> 'paid' or f.tipo = 'vinculada' and o.customer_id is null
       or f.tipo = 'etapa' and o.status::text <> f.dados ->> 'etapa' then return null; end if;
    return jsonb_build_object('para', o.customer_email, 'nome', o.customer_name, 'pedido', jsonb_build_object('codigo', o.code, 'data', o.created_at,
      'pago', o.payment = 'paid', 'simulado', false, 'metodo', case o.method when 'pix' then 'Pix' when 'cartao' then 'Cartão' when 'boleto' then 'Boleto' else '' end,
      'frete', o.shipping_cents / 100.0, 'desconto', o.discount_cents / 100.0, 'cupom', o.coupon_code, 'etapa', o.status, 'rastreio', o.tracking_code, 'entrega', o.delivery_type,
      'itens', coalesce((select jsonb_agg(jsonb_build_object('nome', i.product_name, 'qtd', i.qty, 'preco', i.unit_price_cents / 100.0, 'detalhe', i.custom_text) order by i.id)
        from public.order_items i where i.order_id = o.id), '[]')));
  elsif f.tipo = 'suporte' then
    select jsonb_build_object('para', p.email, 'nome', p.name, 'chamado', jsonb_build_object('id', t.id, 'codigo', t.code, 'assunto', t.subject, 'mensagem', m.body)) into r
    from public.support_messages m join public.support_tickets t on t.id = m.ticket_id join public.profiles p on p.id = t.customer_id
    where m.id = (f.dados ->> 'mensagem')::bigint and p.status = 'active';
  elsif f.tipo = 'orcamento' then
    select jsonb_build_object('para', coalesce(p.email, q.email), 'nome', q.name, 'orcamento', jsonb_build_object('codigo', q.code, 'servico', q.service_type, 'qtd', q.qty,
      'descricao', q.description, 'valor', (x.v ->> 'value_cents')::integer / 100.0, 'prazo', x.v ->> 'prazo', 'mensagem', x.v ->> 'message')) into r
    from public.quotes q left join public.profiles p on p.id = q.customer_id, lateral (select q.respostas -> (f.dados ->> 'n')::integer as v) x
    where q.id = (f.dados ->> 'orcamento')::bigint and x.v is not null;
  else
    select jsonb_build_object('para', p.email, 'nome', p.name, 'descadastro', p.descadastro, 'itens', i.itens) into r
    from public.profiles p join auth.users u on u.id = p.id, lateral (
      select jsonb_agg(jsonb_build_object('id', x.id, 'nome', x.name, 'imagem', coalesce(nullif(x.image_path, ''), x.img_key), 'preco', x.price_cents / 100.0,
        'precoPromo', round(x.price_cents * (100 - x.discount_percent) / 100.0) / 100.0, 'desconto', x.discount_percent) order by x.position, x.id) as itens
      from public.products x where x.status = 'active' and x.discount_percent > 0 and x.price_cents > 0) i
    where p.id = (f.dados ->> 'perfil')::uuid and p.role = 'cliente' and p.status = 'active' and p.marketing_opt_in and u.email_confirmed_at is not null and i.itens is not null;
  end if;
  if coalesce(r ->> 'para', '') = '' then return null; end if;
  return r;
end $$;

/* O próximo da fila (um por vez), ou nulo. Limites abaixo dos do Gmail, com folga para os e-mails de conta. */
create function public.email_pegar(segredo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  f public.email_fila;
  r jsonb;
begin
  if not exists (select 1 from vault.decrypted_secrets s where s.name = 'email_cron' and s.decrypted_secret = segredo) then raise exception 'Recusado.' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('email_fila'));
  -- Caiu no meio do envio: pode ter saído, então não repete.
  update public.email_fila set status = 'erro', erro = 'Envio interrompido. Não foi repetido para não duplicar.' where status = 'enviando' and pego_em < now() - interval '3 minutes';
  if exists (select 1 from public.email_fila where status = 'enviando')
     or exists (select 1 from public.email_pausa where ate > now())
     or (select count(*) from public.email_fila where status = 'enviado' and enviado_em > now() - interval '24 hours') >= 400 then return null; end if;
  loop
    select * into f from public.email_fila x
    where x.status = 'pendente' and x.apos <= now()
      and (x.tipo <> 'promocoes'
        or (select count(*) from public.email_fila e where e.tipo = 'promocoes' and e.status = 'enviado' and e.enviado_em > now() - interval '24 hours') < 300
       and (select count(*) from public.email_fila e where e.tipo = 'promocoes' and e.status = 'enviado' and e.enviado_em > now() - interval '1 minute') < 10
       and not exists (select 1 from public.email_fila e where e.tipo = 'promocoes' and e.status = 'enviado' and e.enviado_em > now() - interval '3 seconds'))
    order by x.tipo = 'promocoes', x.id limit 1;
    if f.id is null then return null; end if;
    r := private.email_montar(f);
    if r is null then
      update public.email_fila set status = 'cancelado', erro = 'Não se aplica mais.' where id = f.id;
    else
      update public.email_fila set status = 'enviando', para = r ->> 'para', tentativas = tentativas + 1, pego_em = now() where id = f.id;
      return r || jsonb_build_object('id', f.id, 'tipo', f.tipo);
    end if;
  end loop;
end $$;

/* resultado: enviado | cancelado | permanente | pausar (minutos) | tentar */
create function public.email_resultado(numero bigint, resultado text, mensagem text default '', minutos integer default 0) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.email_fila set
    status = case when resultado in ('enviado', 'cancelado') then resultado when resultado = 'pausar' then 'pendente'
                  when resultado = 'permanente' or tentativas >= 5 then 'erro' else 'pendente' end,
    tentativas = case when resultado = 'pausar' then tentativas - 1 else tentativas end,
    enviado_em = case when resultado = 'enviado' then now() end,
    apos = now() + case when resultado = 'tentar' then tentativas * tentativas * interval '2 minutes' else interval '0' end,
    erro = left(coalesce(mensagem, ''), 300)
  where id = numero and status = 'enviando';
  if resultado = 'pausar' then
    update public.email_pausa set ate = now() + minutos * interval '1 minute', motivo = left(mensagem, 300);
  end if;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.email_pedido(), public.email_suporte(), public.email_orcamento(), public.painel_email_pedido(jsonb), public.painel_promocoes_enviar(jsonb),
  public.descadastrar(uuid), public.email_pegar(text), public.email_resultado(bigint, text, text, integer) from public, anon, authenticated;
grant execute on function public.painel_email_pedido(jsonb), public.painel_promocoes_enviar(jsonb) to authenticated;
grant execute on function public.descadastrar(uuid) to anon, authenticated, service_role;
grant execute on function public.email_pegar(text), public.email_resultado(bigint, text, text, integer) to service_role;
