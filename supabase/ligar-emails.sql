-- Liga o envio da fila no projeto de produção (docs/SETUP.md, 3.2). Rode uma vez no SQL Editor, depois de publicar a
-- função enviar-emails e gravar os segredos. O segredo da chamada nasce e fica no cofre do banco.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- O que ficou na fila antes de ligar não sai.
update public.email_fila set status = 'cancelado', erro = 'Anterior ao início do envio.' where status = 'pendente';

select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'email_cron')
where not exists (select 1 from vault.secrets where name = 'email_cron');

select cron.schedule('enviar-emails', '* * * * *', $$
  select net.http_post(
    url := 'https://bgdvvgpashqvjrjpqdnq.supabase.co/functions/v1/enviar-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'email_cron')),
    body := '{}'::jsonb, timeout_milliseconds := 5000)
  where exists (select 1 from public.email_fila where status = 'pendente' and apos <= now())
$$);

-- Desligar: select cron.unschedule('enviar-emails');
-- Tirar da pausa depois de trocar a senha: update public.email_pausa set ate = '-infinity', motivo = '';
-- Ver a fila: select id, tipo, para, status, tentativas, erro, criado_em, enviado_em from public.email_fila order by id desc limit 50;
