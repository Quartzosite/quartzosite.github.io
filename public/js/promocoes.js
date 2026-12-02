// Dados que o painel publica na loja.
//   PROMOCOES        { id do produto: % }  (Configurações › Promoções)
//   PRODUTOS_PAINEL  produtos publicados no painel; null = a loja usa só catalogo-ml.js
//   LOJA_PAINEL      contatos, endereço, horários e filtros do catálogo; null = a loja usa o que está em loja.js
// No `npm run dev`, o servidor local (dev/servidor-local.js) troca estes valores pelos salvos.
window.PROMOCOES = {};
window.PRODUTOS_PAINEL = null;
window.LOJA_PAINEL = null;

function precoPromocional(preco, id) {
  const pct = window.PROMOCOES[id] || 0;
  return pct ? Math.round(preco * (100 - pct)) / 100 : preco;
}
