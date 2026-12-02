// Cupom na hora de pedir: no carrinho e na página do produto (usa $, I, esc, money, toast, account, cart e selected de loja.js).
// O cupom escolhido vale para o pedido inteiro; a equipe confirma o desconto no atendimento.
let cupom = null;          // { code, description, kind, value, min_order_cents } escolhido
let cupons = null;         // cupons disponíveis da conta (null = ainda não carregou)
let cupomAberto = '';      // onde a lista está aberta: 'cart', 'pdp' ou ''

const cupomKey = () => 'cupom-' + account.email;
const cupomValor = c => c.kind === 'percent' ? c.value + '% OFF' : c.kind === 'fixed' ? money(c.value / 100) + ' OFF' : 'Frete grátis';
const cupomFalta = (c, subtotal) => Math.max(0, (c.min_order_cents || 0) / 100 - subtotal);
const cupomBase = onde => onde === 'pdp' ? (selected ? selected.price * detailQty : 0) : cart.reduce((sum, x) => sum + products.find(p => p.id === x.id).price * x.qty, 0);

/** Desconto em reais do cupom escolhido para este subtotal (0 se não atingir o mínimo). */
function cupomDesconto(subtotal, c = cupom) {
  if (!c || cupomFalta(c, subtotal)) return 0;
  if (c.kind === 'percent') return Math.round(subtotal * c.value) / 100;
  return c.kind === 'fixed' ? Math.min(subtotal, c.value / 100) : 0;
}
/** Cupom que vale para este subtotal (ou null). */
function cupomValido(subtotal) { return cupom && !cupomFalta(cupom, subtotal) ? cupom : null; }

// ---------- dados ----------
async function carregarCupons() {
  if (!account || account.staff) { cupons = null; cupom = null; cupomAberto = ''; renderCupom(); return; }
  const email = account.email;
  try {
    const lista = await window.QuartzoConta.cupons();
    if (account?.email !== email) return; // trocou de conta no meio
    cupons = lista;
    const salvo = read(cupomKey(), '');
    cupom = cupons.find(c => c.code === salvo) || null;
  } catch { cupons = cupons || []; }
  renderCupom();
}
function escolherCupom(code) {
  cupom = cupons.find(c => c.code === code) || null;
  save(cupomKey(), cupom ? cupom.code : '');
  cupomAberto = '';
  renderCupom();
  if (cupom) toast('Cupom ' + cupom.code + ' adicionado ao pedido.');
}
async function digitarCupom(event, onde) {
  event.preventDefault();
  const input = event.target.elements.code, code = input.value.trim().toUpperCase();
  if (!code || !cupons) { input.focus(); return; }
  try {
    if (!cupons.some(c => c.code === code)) {
      await window.QuartzoConta.adicionarCupom(code);
      cupons = await window.QuartzoConta.cupons();
    }
    if (!cupons.some(c => c.code === code)) throw new Error('Este cupom não está disponível para a sua conta.');
    escolherCupom(code);
  } catch (e) { cupomErro(onde, e.message); }
}
function cupomErro(onde, texto) {
  const el = document.querySelector(`[data-cupom="${onde}"] .cupom-erro`);
  if (el) { el.textContent = texto; el.hidden = false; }
}
function abrirCupons(onde) {
  if (staffBlocked()) return;
  if (!account) { loginGate('Entre para usar um cupom', 'Seus cupons ficam na sua conta.', location.hash.startsWith('#/produto') ? '/' + location.hash : '/#inicio'); return; }
  cupomAberto = cupomAberto === onde ? '' : onde;
  renderCupom();
  if (cupomAberto && !cupons?.length) document.querySelector(`[data-cupom="${onde}"] input`)?.focus();
}

// ---------- tela ----------
/** Espaço do cupom; `onde` = 'cart' ou 'pdp'. */
function cupomBox(onde) { return `<div class="cupom" data-cupom="${onde}">${cupomHTML(onde)}</div>`; }
function cupomHTML(onde) {
  const subtotal = cupomBase(onde);
  if (cupom) {
    const falta = cupomFalta(cupom, subtotal), desconto = cupomDesconto(subtotal);
    return `<div class="cupom-on ${falta ? 'falta' : ''}">${I('gift')}<span><b>${esc(cupom.code)}</b><small>${falta ? 'Faltam ' + money(falta) + ' para usar' : esc(cupomValor(cupom))}</small></span>${desconto ? `<em>− ${money(desconto)}</em>` : ''}<button type="button" onclick="escolherCupom('')" aria-label="Remover o cupom ${esc(cupom.code)}">${I('x')}</button></div>`;
  }
  const aberto = cupomAberto === onde;
  const botao = `<button type="button" class="cupom-add" aria-expanded="${aberto}" onclick="abrirCupons('${onde}')">${I('gift')}<span>${cupons?.length ? `Adicionar cupom <small>${cupons.length} ${cupons.length === 1 ? 'disponível' : 'disponíveis'}</small>` : 'Adicionar cupom'}</span>${I('down')}</button>`;
  if (!aberto) return botao;
  return botao + `<div class="cupom-lista">
    ${cupons === null ? '<p class="muted">Carregando seus cupons…</p>' : cupons.map(c => {
      const falta = cupomFalta(c, subtotal);
      return `<button type="button" class="cupom-item" ${falta ? 'disabled' : ''} onclick="escolherCupom('${esc(c.code)}')"><b>${esc(cupomValor(c))}</b><span>${esc(c.code)}<small>${falta ? 'Faltam ' + money(falta) + ' (mínimo de ' + money(c.min_order_cents / 100) + ')' : esc(c.description)}</small></span></button>`;
    }).join('')}
    <form onsubmit="digitarCupom(event,'${onde}')"><input name="code" maxlength="30" placeholder="Digite um código" aria-label="Código do cupom" autocomplete="off"><button class="btn outline">Aplicar</button></form>
    <p class="cupom-erro" role="alert" hidden></p>
  </div>`;
}
/** Linhas de desconto e total, abaixo do subtotal. */
function cupomTotalHTML(onde) {
  const subtotal = cupomBase(onde), c = cupomValido(subtotal);
  if (!c) return '';
  const desconto = cupomDesconto(subtotal);
  return desconto
    ? `<div class="cupom-linha"><span>Cupom ${esc(c.code)}</span><span>− ${money(desconto)}</span></div><div class="total"><span>Total com cupom</span><span>${money(subtotal - desconto)}</span></div>`
    : `<div class="cupom-linha"><span>Cupom ${esc(c.code)}</span><span>Frete grátis</span></div>`;
}
function renderCupom() {
  document.querySelectorAll('[data-cupom]').forEach(el => { el.innerHTML = cupomHTML(el.dataset.cupom); });
  renderCupomTotal();
}
function renderCupomTotal() {
  if (pag) renderPagCupom();
  document.querySelectorAll('[data-cupom-total]').forEach(el => { el.innerHTML = cupomTotalHTML(el.dataset.cupomTotal); });
}
/** Texto do cupom para a mensagem do pedido. */
function cupomMensagem(subtotal) {
  const c = cupomValido(subtotal);
  if (!c) return '';
  const desconto = cupomDesconto(subtotal);
  return '\nCupom: ' + c.code + ' (' + cupomValor(c) + ')' + (desconto ? '\nDesconto: − ' + money(desconto) + '\nTotal estimado com cupom: ' + money(subtotal - desconto) : '');
}
