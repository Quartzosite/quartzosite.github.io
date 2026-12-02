# Contas de teste

Contas para testar o site **no seu computador**. Elas não existem no site publicado.

| Conta | Entrar com | Senha | Abre |
|---|---|---|---|
| **Administrador** | `admin` (ou `admin@quartzo.test`) | `quartzo` | Painel `/admin/` |
| **Cliente** | `cliente@quartzo.test` (ou o CPF `529.982.247-25`) | `cliente123` | Minha conta `/conta/` |

## Onde funcionam

1. **Modo de teste (sem Supabase):** rode `npm run dev` **sem** o arquivo `.env` preenchido e entre em
   http://localhost:5173/entrar/. Os dados são de verdade neste
   computador: o que o cliente faz na loja aparece no painel e o que a equipe muda aparece para o cliente. O código dessas contas está em `src/lib/contas-teste.js`
   e só é lido pelo servidor local (`dev/servidor-local.js`).
2. **Supabase local (Docker):** `npm run db:reset` cria as mesmas contas no banco local
   (`supabase/seed.sql`), com pedidos, cupons, carteira e um chamado de exemplo.
   No Supabase local, entre com o e-mail (o login `admin` sem e-mail só existe no modo de teste).

## E-mails de teste

Tudo chega em http://localhost:5173/emails/ e nada sai pela internet, a menos que você ligue o envio real
([SETUP.md](SETUP.md), 3.2).

| E-mail | Como testar |
|---|---|
| Verifique seu e-mail | Crie uma conta em `/entrar/` (o CPF precisa ser válido) |
| Esqueci minha senha | `/entrar/` › Esqueci minha senha |
| Pedido recebido | Logado, finalize o carrinho e clique em "Abrir WhatsApp"; ou compre com Pix ou boleto |
| Comprovante de compra | Pague a compra simulada; ou no painel marque um pedido como pago |
| Etapa do pedido | No painel, mude para Em produção, Pronto ou Entregue; com o código de rastreio, o "Pronto" vira "A caminho" |
| Compra vinculada | No painel, vincule uma compra do atendimento a um cliente com o aviso marcado |
| Orçamento e suporte | Responda pelo painel |
| Convite | No painel, cadastre um cliente ou funcionário |
| Promoções | Painel › Configurações › Promoções; também chega ao confirmar uma conta que aceitou receber |

As contas criadas e os e-mails ficam em `.local-teste/` (fora do git). Para voltar ao início, pare o
`npm run dev`, apague essa pasta e rode de novo.

## Compra simulada

Logado como cliente, use "Comprar agora" (produto) ou "Comprar pelo site" (carrinho). Pix, boleto e cartões são **falsos**:
nada é cobrado e nenhum dado de pagamento é digitado. O cartão "aprovado" conclui na hora e o "recusado" mostra o erro;
no Pix e no boleto, clique em "Simular pagamento aprovado" (dá para voltar depois por Minha conta › pedido › Pagar agora). O pedido (SITE-1001…) aparece em Minha conta e no painel.
Só existe no `npm run dev`; no site publicado os botões não aparecem.

## Produtos do painel

No `npm run dev`, o que você cadastra ou muda em Painel › Produtos aparece na loja ao recarregar a página
(só os "Publicados"). Produtos e fotos também ficam em `.local-teste/`: apagar a pasta apaga esses cadastros.

## No site de verdade

Não use estas senhas em produção. O primeiro administrador real é criado pelo passo 4 do
[SETUP.md](SETUP.md) (`staff_invites` com o seu e-mail), e cada pessoa da equipe entra com a própria conta.

## Painel

Tudo fica no servidor local (`.local-teste/dados.json`) e vale para a loja na hora:

| Aba | O que faz |
|---|---|
| Visão geral | Vendas, valores a receber, fila, pendências e atividade, calculados das compras registradas (as simuladas entram na conta e a tela avisa) |
| Compras | Compras do site e pedidos cadastrados no atendimento. Etapa, prazo, pagamento e rastreio aparecem para o cliente |
| Orçamentos | Pedidos feitos em "Solicitar orçamento". A resposta vai por e-mail (caixa de teste) |
| Suporte | Chamados abertos em Minha conta › Suporte. Cada chamado pode ser atribuído a alguém da equipe |
| Produtos, Filtros do catálogo, Cupons | Valem na loja assim que são salvos |
| Usuários | Clientes da loja: editar, bloquear, excluir (só sem compras), reenviar confirmação, enviar link de senha |
| Equipe | Adicionar funcionário (recebe convite por e-mail), cargo, permissões, bloquear e excluir |
| Configurações | WhatsApp, Instagram, endereço, horários, retirada e promoções usados pela loja |

Cada funcionário tem um cargo (administrador, atendimento ou produção) e permissões por área, editáveis em **Equipe**. Só administrador mexe na equipe; o servidor confere a permissão em cada ação.

Cada cliente usa o mesmo cupom uma vez; o servidor confere validade, mínimo e limite na hora da compra. Pedido cancelado devolve o cupom.

Para uma venda fechada pelo WhatsApp: **Compras › Novo pedido**, escolha a conta da pessoa (ou "Ainda não tem conta") e os itens, inclusive fora do catálogo.
A compra (PED-…) aparece em Minha conta dessa pessoa. Sem conta, use depois **Vincular a uma pessoa** dentro da compra; compras feitas no site não mudam de dono.

**Configurações › Compras pelo site** liga e desliga os botões de compra da loja (desligado, o pedido vai pelo WhatsApp).
