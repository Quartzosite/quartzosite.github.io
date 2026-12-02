-- Exemplos para o Supabase LOCAL (npm run db:reset). A loja e os produtos vêm das migrations.

-- =====================================================================
-- Contas de teste do Supabase LOCAL (veja docs/CONTAS-DE-TESTE.md).
-- Não rode isto no projeto de produção.
-- =====================================================================
insert into public.staff_invites (email, role) values ('admin@quartzo.test', 'admin');

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token)
values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'admin@quartzo.test', extensions.crypt('quartzo', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"full_name":"Equipe Quartzo","phone":"5531900000000","cpf":"11144477735","terms_accepted_at":"2026-12-01T12:00:00Z"}',
   now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'c0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'cliente@quartzo.test', extensions.crypt('cliente123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"full_name":"Maria Souza","phone":"5531987654321","cpf":"52998224725","terms_accepted_at":"2026-11-20T15:30:00Z","marketing_opt_in":true}',
   now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u where u.email in ('admin@quartzo.test', 'cliente@quartzo.test');

-- Dados de exemplo da cliente
insert into public.addresses (user_id, label, recipient, zip, street, number, complement, district, city, state, is_default)
values ('c0000000-0000-4000-8000-000000000002', 'Casa', 'Maria Souza', '30130000', 'Avenida Afonso Pena', '1500', 'Apto 302', 'Centro', 'Belo Horizonte', 'MG', true);

insert into public.orders (customer_id, customer_name, customer_contact, status, payment, paid_cents, delivery_type, shipping_cents, tracking_code, created_at, due_date)
values
  ('c0000000-0000-4000-8000-000000000002', 'Maria Souza', '5531987654321', 'production', 'paid', 5999, 'pickup', 0, '', now() - interval '3 days', current_date + 4),
  ('c0000000-0000-4000-8000-000000000002', 'Maria Souza', '5531987654321', 'delivered', 'paid', 9399, 'delivery', 1500, 'QB123456789BR', now() - interval '25 days', current_date - 18);
insert into public.order_items (order_id, product_id, product_name, qty, unit_price_cents, color, custom_text, font)
select o.id, 101, 'Kit Natal Tricô 5 Peças', 1, 5999, '', '', '' from public.orders o
where o.customer_id = 'c0000000-0000-4000-8000-000000000002' and o.status = 'production';
insert into public.order_items (order_id, product_id, product_name, qty, unit_price_cents, color, custom_text, font)
select o.id, 104, 'Vila de Natal Casinhas Iluminadas e Árvore Decorativa', 1, 7899, '', '', '' from public.orders o
where o.customer_id = 'c0000000-0000-4000-8000-000000000002' and o.status = 'delivered';

insert into public.coupons (code, description, kind, value, min_order_cents, expires_at, is_public)
values ('BEMVINDO10', '10% de desconto na primeira compra', 'percent', 10, 3000, now() + interval '60 days', true),
       ('NATAL15', 'R$ 15 de desconto em pedidos de Natal', 'fixed', 1500, 8000, '2026-12-24 23:59:59-03', true),
       ('FRETEMG', 'Frete grátis para Minas Gerais', 'free_shipping', 0, 5000, now() - interval '5 days', false);
insert into public.coupons (code, description, kind, value, min_order_cents, expires_at, customer_id)
values ('MARIA20', 'Presente para você: 20% em qualquer pedido', 'percent', 20, 0, now() + interval '30 days',
        'c0000000-0000-4000-8000-000000000002');
insert into public.customer_coupons (user_id, coupon_id)
select 'c0000000-0000-4000-8000-000000000002', id from public.coupons where code = 'FRETEMG';

insert into public.wallet_transactions (customer_id, amount_cents, kind, description, created_at)
values ('c0000000-0000-4000-8000-000000000002', 1200, 'cashback', 'Cashback do pedido da vila de Natal', now() - interval '18 days'),
       ('c0000000-0000-4000-8000-000000000002', 2500, 'credito', 'Crédito de troca: peça com cor diferente', now() - interval '10 days'),
       ('c0000000-0000-4000-8000-000000000002', -800, 'uso', 'Usado no pedido do kit', now() - interval '3 days');

insert into public.support_tickets (customer_id, category, subject, status)
values ('c0000000-0000-4000-8000-000000000002', 'personalizacao', 'Posso trocar a fonte do cartão?', 'open');
insert into public.support_messages (ticket_id, author_id, from_staff, body)
select t.id, t.customer_id, false, 'Oi! Queria saber se ainda dá para trocar a fonte do nome no cartão de visita.'
from public.support_tickets t where t.subject = 'Posso trocar a fonte do cartão?';
insert into public.support_messages (ticket_id, author_id, from_staff, body)
select t.id, 'a0000000-0000-4000-8000-000000000001', true, 'Oi, Maria! Dá sim, a arte ainda não foi para produção. Qual fonte você prefere?'
from public.support_tickets t where t.subject = 'Posso trocar a fonte do cartão?';

-- Os exemplos acima não viram e-mail.
update public.email_fila set status = 'cancelado', erro = 'Exemplo.';
