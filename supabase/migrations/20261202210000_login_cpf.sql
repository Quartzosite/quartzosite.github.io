-- A função login-cpf (Edge Function) usa a service_role: só o que ela precisa.
grant usage on schema public to service_role;
grant select (cpf, email, status) on public.profiles to service_role;
grant select, insert, update, delete on public.cpf_login_attempts to service_role;
