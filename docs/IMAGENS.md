# Imagens do site — prompts para gerar com IA

As imagens atuais (`public/img/*.webp`) são recortes pequenos (~180×130 px) e precisam ser trocadas.

## Já trocadas (01/12/2026)

| Arquivo | Origem |
|---|---|
| `marca/simbolo.webp`, `marca/favicon-64.png`, `marca/apple-touch-icon.png` | Cristal com "Q" (fundo removido) |
| `marca/logo-horizontal.webp`, `marca/og-image.jpg` | Logo horizontal (login do painel e prévia de link) |
| `marca/logo-email.png` | Cristal com "Q" em PNG, para o topo dos e-mails |
| `email/ml101.png` a `ml112.png` | Fotos dos anúncios em PNG para o e-mail de promoções (o Outlook não abre WebP) |
| `marca/cristal.webp` | Cristal sem "Q" (decoração do banner escuro) |
| `heroPrint.webp`, `hero3d.webp` | Foto impressora 3D + camiseta + caneca |
| `grafica.webp`, `printer.webp` | Foto impressora de grande formato |
| `filament.webp` | Foto três carretéis (ciano, magenta, amarelo) |

**Ainda faltam:** todas as fotos de **produtos** abaixo.

**Como usar**

1. Gere cada imagem no ChatGPT ou no Gemini, colando o **estilo base** + o prompt da imagem.
2. Para **produtos que já existem**, anexe uma foto real da peça e use o prompt "com referência".
   Assim a IA melhora a foto sem inventar uma peça diferente da que o cliente vai receber.
3. Salve com o **nome exato** da tabela, em `public/img/` (substituindo o arquivo antigo).
   Formato `.webp` (ou mande em PNG/JPG que convertemos).
4. Não é preciso mexer no código: o site já aponta para esses nomes.

---

## Estilo base (cole antes de todo prompt)

> Fotografia de produto profissional para e-commerce, fundo liso creme claro (#FFF6E6),
> luz de estúdio suave e difusa vinda da esquerda, sombra suave e curta, foco nítido,
> enquadramento centralizado com respiro nas bordas, cores fiéis, estilo limpo e moderno.
> Sem texto, sem logotipos, sem marca d'água, sem mãos ou pessoas.
> Pequenos acentos de cor da marca permitidos: ciano #00C8FF, magenta #FF007A, amarelo #FFD600.

Para peças impressas em 3D, acrescente:

> Peça impressa em 3D (PLA/PETG) com acabamento de linhas de camada finas e sutis, aparência artesanal e caprichada.

### Prompt "com referência" (produtos reais)

> Use a foto anexada como referência exata do produto. Recrie como foto de estúdio seguindo o estilo base,
> mantendo **exatamente** a forma, as proporções, as cores e os detalhes da peça. Não adicione nem remova elementos.

---

## Imagens de destaque (home)

| Arquivo | Onde aparece | Tamanho | Prompt |
|---|---|---|---|
| `heroPrint.webp` | Home, bloco grande (Gráfica & personalizados) | 900×1200 (3:4) | Composição flat lay vista de cima com materiais gráficos personalizados: cartões de visita, adesivos, caderno com capa personalizada, caneca branca e fitas, organizados em diagonal, papéis em ciano, magenta e amarelo. |
| `hero3d.webp` | Home, bloco de impressão 3D | 1200×900 (4:3) | Impressora 3D FDM moderna imprimindo uma pequena árvore de Natal verde, bico e mesa em close, ambiente de ateliê claro e organizado, profundidade de campo rasa. |
| `cat.webp` | Home, bloco "Criações em 3D" | 1200×900 (4:3) | Gato decorativo low-poly (geométrico facetado) impresso em 3D em PLA rosa-claro, sobre superfície creme. |
| `filament.webp` | Home, bloco "Escolha sua cor" | 1200×900 (4:3) | Quatro carretéis de filamento 3D lado a lado nas cores ciano, magenta, amarelo e preto, levemente em diagonal. |
| `printer.webp` | Seção Serviços (Impressão 3D) | 900×900 (1:1) | Close de uma impressora 3D trabalhando, com uma peça pela metade sobre a mesa, iluminação suave e quente. |

## Produtos (cards e página do produto) — 1200×1200 (1:1)

Produtos marcados com ✅ existem no app Quartzo: use o prompt "com referência" com uma foto real da peça.

| Arquivo | Produto | Prompt |
|---|---|---|
| `tree.webp` | ✅ Árvore de Natal Tricô | Árvore de Natal estilizada com textura de tricô, verde, estrela amarela no topo. |
| `kit.webp` | ✅ Kit árvores de Natal | Conjunto de três árvores de Natal minimalistas de alturas diferentes, verde e off-white. |
| `surprise.webp` | ✅ Árvore surpresa | Árvore de Natal verde com tampa que abre e revela bombons dentro. |
| `candy.webp` | ✅ Bandeja de doces Vila de Natal | Bandeja branca com casinhas de vila natalina em relevo, com docinhos e bombons dentro. |
| `tray.webp` | ✅ Bandeja decorativa | Bandeja oval decorativa off-white, vazia, levemente de lado. |
| `cookie.webp` | ✅ Biscoito Tricô | Boneco de gengibre com textura de tricô, caramelo, sorriso e botões. |
| `snow.webp` | ✅ Boneco de Neve Tricô | Boneco de neve com textura de tricô, branco, gorro e cachecol vermelhos. |
| `santa.webp` | ✅ Papai Noel Tricô | Papai Noel com textura de tricô, vermelho e branco. |
| `penguin.webp` | ✅ Pinguim Tricô | Pinguim com textura de tricô, preto e branco, gorro vermelho. |
| `key.webp` | ✅ Chaveiro personalizado | Chaveiro impresso em 3D com nome personalizado em relevo, argola metálica. |
| `fidget.webp` | ✅ Fidget lápis sensorial | Ponteira fidget para lápis, com texturas e partes giratórias, cinza claro, com um lápis encaixado. |
| `crystal.webp` | Chaveiro cristal geométrico | Chaveiro em forma de cristal facetado, translúcido, nas cores ciano, magenta e amarelo. |
| `mug.webp` | Caneca personalizada 325 ml | Caneca de cerâmica branca 325 ml com estampa colorida abstrata (sem texto). |
| `cards.webp` | Cartões de visita premium | Pilha de cartões de visita premium com borda colorida e papel texturizado, um cartão em destaque (sem texto legível). |
| `shirt.webp` | Camiseta personalizada | Camiseta branca dobrada com estampa geométrica colorida no peito (sem texto). |
| `notebook.webp` | Caderno personalizado | Caderno A5 com capa personalizada geométrica colorida e elástico. |
| `stamp.webp` | Carimbo personalizado | Carimbo de madeira com borracha e almofada de tinta, ao lado de uma impressão abstrata. |
| `banner.webp` | Banner personalizado | Banner vertical tipo roll-up em ambiente claro, arte geométrica colorida (sem texto). |
| `bag.webp` | Bolsa personalizada | Ecobag de algodão cru com estampa geométrica colorida (sem texto). |

## Marca

O logo já vem dos arquivos oficiais do app Quartzo (`public/img/marca/`). Não precisa gerar.

## Arquivos que não são mais usados

`black.webp`, `brown.webp`, `pack.webp`, `plot.webp` e `sign.webp` não aparecem no site e podem ser apagados.
