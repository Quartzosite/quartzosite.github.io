-- Cadastro do cliente na página /entrar/: aceite dos termos (LGPD) e opt-in de novidades.
alter table public.profiles
  add column terms_accepted_at timestamptz,
  add column marketing_opt_in  boolean not null default false;

comment on column public.profiles.terms_accepted_at is 'Quando o cliente aceitou os Termos de uso e a Política de privacidade (null = cadastro incompleto).';
comment on column public.profiles.marketing_opt_in  is 'Aceitou receber novidades e promoções pelo WhatsApp.';
