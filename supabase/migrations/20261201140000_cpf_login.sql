-- =====================================================================
-- Login com e-mail/senha e com CPF/senha
--   * profiles.cpf (único, com dígitos verificadores válidos)
--   * cadastro por e-mail grava nome, WhatsApp, CPF e aceites vindos do signUp
--   * cpf_login_attempts: bloqueio temporário após várias senhas erradas (usado pela
--     Edge Function login-cpf com a service role; ninguém mais lê essa tabela)
-- =====================================================================

-- Dígitos verificadores do CPF (só números, 11 dígitos).
create function public.cpf_valido(cpf text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  d int[];
  s int;
  r int;
begin
  if cpf is null or cpf !~ '^[0-9]{11}$' or cpf ~ '^(\d)\1{10}$' then
    return false;
  end if;
  d := array(select substr(cpf, g, 1)::int from generate_series(1, 11) g);
  s := 0;
  for i in 1..9 loop s := s + d[i] * (11 - i); end loop;
  r := (s * 10) % 11;
  if r = 10 then r := 0; end if;
  if r <> d[10] then return false; end if;
  s := 0;
  for i in 1..10 loop s := s + d[i] * (12 - i); end loop;
  r := (s * 10) % 11;
  if r = 10 then r := 0; end if;
  return r = d[11];
end $$;

alter table public.profiles
  add column cpf text unique check (cpf is null or public.cpf_valido(cpf));

comment on column public.profiles.cpf is 'CPF só com números. Usado para login com CPF e nota fiscal.';

-- O cliente pode informar o CPF uma vez; trocar depois só com a equipe (admin/atendimento).
create or replace function public.guard_profile_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.cpf is distinct from old.cpf and old.cpf is not null
     and (select auth.uid()) is not null
     and not public.has_role(array['admin', 'atendimento']::public.user_role[]) then
    raise exception 'Para alterar o CPF, fale com a Quartzo.';
  end if;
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

-- Perfil nasce com os dados do cadastro por e-mail (no Google esses campos vêm vazios
-- e o cliente completa depois na página /entrar/).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  invited public.user_role;
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  new_cpf text  := nullif(regexp_replace(coalesce(meta ->> 'cpf', ''), '\D', '', 'g'), '');
  terms   timestamptz;
begin
  select i.role into invited from public.staff_invites i where i.email = lower(new.email);

  if new_cpf is not null and (not public.cpf_valido(new_cpf)
      or exists (select 1 from public.profiles p where p.cpf = new_cpf)) then
    new_cpf := null;  -- CPF inválido ou já usado: o cliente informa de novo depois
  end if;
  begin
    terms := (meta ->> 'terms_accepted_at')::timestamptz;
  exception when others then
    terms := null;
  end;

  insert into public.profiles (id, email, name, avatar_url, role, phone, cpf, terms_accepted_at, marketing_opt_in, last_login_at)
  values (
    new.id,
    lower(new.email),
    coalesce(meta ->> 'full_name', meta ->> 'name', ''),
    coalesce(meta ->> 'avatar_url', meta ->> 'picture', ''),
    coalesce(invited, 'cliente'),
    left(regexp_replace(coalesce(meta ->> 'phone', ''), '\D', '', 'g'), 15),
    new_cpf,
    terms,
    coalesce((meta ->> 'marketing_opt_in')::boolean, false),
    now()
  );
  if invited is not null then
    delete from public.staff_invites where email = lower(new.email);
  end if;
  return new;
end $$;

-- Usado no cadastro para avisar "CPF já cadastrado" antes de criar a conta.
create function public.cpf_em_uso(cpf text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.cpf = regexp_replace(cpf_em_uso.cpf, '\D', '', 'g'))
$$;
grant execute on function public.cpf_em_uso(text) to anon, authenticated;

-- Tentativas de login por CPF (só a Edge Function, com service role, usa esta tabela).
create table public.cpf_login_attempts (
  cpf          text primary key,
  failures     integer not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.cpf_login_attempts enable row level security;
