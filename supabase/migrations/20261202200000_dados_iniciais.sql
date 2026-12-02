-- Dados com que a loja abre: configurações, categorias, coleções, cores e os 12 anúncios de public/js/catalogo-ml.js.
-- Depois disso, tudo é editado pelo painel.
insert into public.store_settings (id, description, city, state, hours) values (
  1,
  'Impressão gráfica, presentes personalizados e criações em 3D.',
  '', 'MG',
  '[{"day":"Segunda-feira","enabled":true,"open":"09:00","close":"18:00"},
    {"day":"Terça-feira","enabled":true,"open":"09:00","close":"18:00"},
    {"day":"Quarta-feira","enabled":true,"open":"09:00","close":"18:00"},
    {"day":"Quinta-feira","enabled":true,"open":"09:00","close":"18:00"},
    {"day":"Sexta-feira","enabled":true,"open":"09:00","close":"18:00"},
    {"day":"Sábado","enabled":false,"open":"09:00","close":"13:00"},
    {"day":"Domingo","enabled":false,"open":"09:00","close":"13:00"}]'
);

insert into public.categories (slug, name, subtitle, position) values
  ('grafica',        'Gráfica',        'Impressos e comunicação', 1),
  ('impressao-3d',   'Impressão 3D',   'Peças e decoração',       2),
  ('personalizados', 'Personalizados', 'Presentes exclusivos',    3),
  ('papelaria',      'Papelaria',      'Cadernos e escritório',   4);

insert into public.collections (slug, name, position) values
  ('mais-vendidos', 'Mais vendidos', 1),
  ('novidades',     'Novidades',     2),
  ('natal',         'Natal',         3),
  ('presentes',     'Presentes',     4),
  ('empresas',      'Empresas',      5),
  ('casa-decor',    'Casa & Decor',  6),
  ('volta-as-aulas','Volta às aulas',7);

insert into public.colors (hex, name, position) values
  ('#ffffff', 'Branco', 1),     ('#171717', 'Preto', 2),        ('#fff6e6', 'Creme', 3),
  ('#ffc8d9', 'Rosa claro', 4), ('#ff007a', 'Magenta', 5),      ('#00c8ff', 'Ciano', 6),
  ('#ffd600', 'Amarelo', 7),    ('#188a45', 'Verde', 8),        ('#d73f50', 'Vermelho', 9),
  ('#f2eee5', 'Off-white', 10), ('#bc8d65', 'Caramelo', 11),    ('#355840', 'Verde escuro', 12),
  ('#9d503a', 'Marrom', 13);

insert into public.products
  (id, slug, sku, name, description, category_id, collection_id, price_cents, status, availability, colors, customizable, featured, position, img_key)
overriding system value values
  (101, 'kit-natal-trico-5-pecas-101', 'QT-101', 'Kit Natal Tricô 5 Peças', 'Boneco de neve, Papai Noel, árvore de Natal, placa “Feliz Natal” e bandeja marrom. Textura de tricô feita em impressão 3D, com contrapeso interno nos personagens.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   5999, 'active', 'made_to_order', '{}', false, true, 1, 'ml101'),
  (102, 'kit-enfeite-natalino-casinha-iluminada-papai-noel-e-boneco-de-neve-102', 'QT-102', 'Kit Enfeite Natalino Casinha Iluminada, Papai Noel e Boneco de Neve', 'Casinha iluminada, Papai Noel, boneco de neve e bandeja marrom canelada. Acompanha vela de LED com bateria.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   6499, 'active', 'made_to_order', '{}', false, true, 2, 'ml102'),
  (103, 'kit-vila-natalina-5-casinhas-iluminadas-com-vela-led-103', 'QT-103', 'Kit Vila Natalina 5 Casinhas Iluminadas com Vela LED', 'Quatro casinhas e uma igreja brancas, com cinco velas de LED. Peças impressas em 3D em PETG.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   7899, 'active', 'made_to_order', '{}', false, true, 3, 'ml103'),
  (104, 'vila-de-natal-casinhas-iluminadas-e-arvore-decorativa-104', 'QT-104', 'Vila de Natal Casinhas Iluminadas e Árvore Decorativa', 'Três casinhas, uma igreja e uma mini árvore com estrela. Vem com quatro bases de encaixe e quatro velas de LED com bateria.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   7899, 'active', 'made_to_order', '{}', false, true, 4, 'ml104'),
  (105, 'kit-vila-natalina-casinhas-iluminadas-com-vela-led-105', 'QT-105', 'Kit Vila Natalina Casinhas Iluminadas com Vela LED', 'Quatro casinhas e uma igreja brancas, com cinco velas de LED. Peças impressas em 3D em PETG.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   8599, 'active', 'made_to_order', '{}', false, false, 5, 'ml105'),
  (106, 'kit-vila-natalina-4-casinhas-iluminadas-e-1-arvore-106', 'QT-106', 'Kit Vila Natalina 4 Casinhas Iluminadas e 1 Árvore', 'Três casinhas, uma igreja e uma mini árvore com estrela. Vem com quatro bases de encaixe e quatro velas de LED com bateria.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   8599, 'active', 'made_to_order', '{}', false, false, 6, 'ml106'),
  (107, 'kit-feliz-natal-4-pecas-com-casinha-e-rena-107', 'QT-107', 'Kit Feliz Natal 4 Peças com Casinha e Rena', 'Casinha iluminada, rena, letreiro “Feliz Natal” vermelho e bandeja marrom canelada. Acompanha vela de LED com bateria.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   6999, 'active', 'made_to_order', '{}', false, false, 7, 'ml107'),
  (108, 'kit-feliz-natal-4-pecas-com-casinha-e-papai-noel-108', 'QT-108', 'Kit Feliz Natal 4 Peças com Casinha e Papai Noel', 'Casinha iluminada, Papai Noel, letreiro “Feliz Natal” vermelho e bandeja marrom canelada. Acompanha vela de LED com bateria.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   6499, 'active', 'made_to_order', '{}', false, false, 8, 'ml108'),
  (109, 'kit-6-pecas-decoracao-natalina-efeito-croche-109', 'QT-109', 'Kit 6 Peças Decoração Natalina Efeito Crochê', 'Papai Noel, boneco de neve, pinguim, árvore com estrela, placa “Feliz Natal” e bandeja expositora. Efeito crochê feito em impressão 3D.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   7899, 'active', 'made_to_order', '{}', false, false, 9, 'ml109'),
  (110, 'kit-decoracao-de-natal-com-arvore-boneco-de-neve-e-bandeja-110', 'QT-110', 'Kit Decoração de Natal com Árvore, Boneco de Neve e Bandeja', 'Casinha iluminada, boneco de neve, árvore de Natal verde com estrela e bandeja marrom canelada. Acompanha vela de LED.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   6499, 'active', 'made_to_order', '{}', false, false, 10, 'ml110'),
  (111, 'bonecos-de-natal-de-mesa-bandeja-casinha-e-arvore-4-pecas-111', 'QT-111', 'Bonecos de Natal de Mesa: Bandeja, Casinha e Árvore 4 Peças', 'Casinha iluminada, boneco de neve, árvore de Natal verde com estrela e bandeja marrom canelada. Acompanha vela de LED.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   6999, 'active', 'made_to_order', '{}', false, false, 11, 'ml111'),
  (112, 'kit-feliz-natal-4-pecas-com-casinha-e-boneco-de-neve-112', 'QT-112', 'Kit Feliz Natal 4 Peças com Casinha e Boneco de Neve', 'Casinha iluminada, boneco de neve, letreiro “Feliz Natal” vermelho e bandeja marrom canelada. Acompanha vela de LED com bateria.',
   (select id from public.categories where name = 'Impressão 3D'), (select id from public.collections where name = 'Natal'),
   7699, 'active', 'made_to_order', '{}', false, false, 12, 'ml112');
select setval(pg_get_serial_sequence('public.products', 'id'), (select max(id) from public.products));
