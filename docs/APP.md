# Conexão com o app desktop (Quartzo — Gestão & Controle)

O app não faz login no Supabase. Ele usa duas coisas:

| O que | Onde pegar | Segredo? |
|---|---|---|
| URL e chave pública do projeto | Supabase › Project Settings › API | não |
| **Chave do app** (`qz_…`) | criada no SQL Editor, aparece uma única vez | **sim**: só no computador da loja |

Criar (ou cancelar) a chave, no **SQL Editor** do Supabase:

```sql
select public.app_chave_criar('Computador da loja');
select public.app_chave_cancelar('Computador da loja');
```

O banco guarda só o resumo da chave. Quem tem a chave lê pedidos e contatos dos clientes (nunca CPF ou senha):
não coloque no site nem no GitHub.

## Ler (do site para o app)

```http
POST https://SEU-PROJETO.supabase.co/rest/v1/rpc/app_ler
apikey: CHAVE-PUBLICA
Content-Type: application/json

{"chave": "qz_…"}
```

Resposta: `{ "agora", "produtos": [...], "pedidos": [...] }`. Guarde `agora` e mande como `"desde"` na próxima
vez para receber só o que mudou. Valores em centavos, datas em ISO 8601 (UTC).

## Gravar (do app para o site)

```http
POST https://SEU-PROJETO.supabase.co/rest/v1/rpc/app_gravar

{"chave": "qz_…", "tipo": "pedido", "id": "QZ-1001", "dados": {"external_id": 77, "status": "production", "payment": "paid", "tracking_code": "QB123BR", "due_date": "2026-12-20"}}
{"chave": "qz_…", "tipo": "produto", "id": "101", "dados": {"external_id": 12, "stock": 9, "price_cents": 5999}}
```

Só muda o que for enviado. `external_id` é o número da venda ou do produto no app.
`status`: new, waiting_art, approved, production, ready, delivered, cancelled.
`payment`: pending, partial, paid, refunded. O cliente vê a mudança na conta dele.

## Como o app usa (Quartzo 2.3)

- **Onde liga:** Configurações › Site da loja, no computador principal (onde ficam os dados). Cole a chave `qz_…`
  e clique em "Testar e salvar". A chave fica só nesse computador, criptografada pelo Windows (DPAPI).
- **A cada minuto** (com o Quartzo ou o compartilhamento da bandeja aberto) o app chama `app_ler` com o `desde`
  da última vez. Pedidos novos vão para **Vendas › Pedidos do site**; pedido que já nasce cancelado é ignorado.
- **Importar:** abre "Nova venda" já preenchida (canal "Site", nº do pedido QZ-…, cliente achado pelo e-mail ou
  WhatsApp, itens, cor/texto/fonte nas observações, previsão de entrega). A pessoa confere e salva. O app aprende
  qual produto do site é qual produto dele para as próximas vezes.
- **Volta para o site** (`app_gravar`), sempre que a venda muda: `external_id`, `status`, `payment`, e também
  `tracking_code` e `due_date` quando preenchidos. Status: Aguardando produção → approved, Em produção →
  production, Pronto/Enviado → ready, Entregue → delivered, Cancelado → cancelled. Pagamento: pago → paid,
  pago em parte → partial, nada → pending.
- **Mudança feita no site depois da importação** só aparece no histórico do app, exceto "pago" (ex.: pagamento
  online), que também marca a venda como paga lá.
