// Compra SIMULADA pelo site (só no `npm run dev`): Pix, cartão e boleto falsos.
// Nada é cobrado e nenhum dado de pagamento é digitado: os cartões são de teste e já vêm prontos.
// No site publicado QuartzoConta.simular é false e os botões nem aparecem.
// Frete simulado por região: [valor, prazo] do econômico e do expresso.
const PAG_UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const PAG_FRETES = {
  mg: {economico: [14.9, '5 a 8 dias úteis'], expresso: [24.9, '2 a 4 dias úteis']},
  sudeste: {economico: [19.9, '6 a 9 dias úteis'], expresso: [34.9, '3 a 5 dias úteis']},
  brasil: {economico: [29.9, '8 a 14 dias úteis'], expresso: [49.9, '4 a 7 dias úteis']},
};
const PAG_FRETE_NOME = {economico: 'Econômico', expresso: 'Expresso'};
const PAG_CARTOES = [
  {numero: '4111 1111 1111 1111', final: '1111', nome: 'Cartão aprovado', ok: true},
  {numero: '4000 0000 0000 0002', final: '0002', nome: 'Cartão recusado', ok: false},
];
const PAG_METODOS = {pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto'};
const PAG_PIX = 'SIMULACAO-QUARTZO-NAO-E-UM-PIX-DE-VERDADE';
const PAG_BOLETO = '00000.00000 00000.000000 00000.000000 0 00000000000000';
let pag = null;

const pagEndereco = () => pag.enderecos?.[pag.endereco] || null;
/** [valor, prazo] do frete escolhido para o endereço escolhido (ou null). */
function pagFrete(tipo = pag.frete) {
  const a = pagEndereco();
  return a ? PAG_FRETES[a.state === 'MG' ? 'mg' : ['SP', 'RJ', 'ES'].includes(a.state) ? 'sudeste' : 'brasil'][tipo] : null;
}
function pagTotais() {
  const subtotal = cupomBase('cart'), desconto = cupomDesconto(subtotal);
  const gratis = cupomValido(subtotal)?.kind === 'free_shipping';
  const frete = pag.entrega === 'delivery' && !gratis ? pagFrete()?.[0] || 0 : 0;
  return {subtotal, desconto, frete, total: Math.max(0, subtotal - desconto + frete)};
}

/** Abre a página de finalizar compra (#/finalizar). */
function openCheckout() {
  cart = read('cart', cart).filter(x => products.some(p => p.id === x.id));
  if (!cart.length) { openCart(); return; }
  if (staffBlocked()) return;
  if (!account) { pedirLoginPag(); return; }
  if (!window.QuartzoConta?.simular || !LOJA.compras) { checkout(); return; } // Configurações › Compras pelo site
  closeAll();
  if (location.hash === '#/finalizar') renderRoute(); else location.hash = '#/finalizar';
}
function pedirLoginPag() { loginGate('Entre para comprar', 'Seu carrinho fica salvo. Depois de entrar, você volta direto para cá.', '/#/finalizar'); }
function pagVazio(titulo, texto, botao) {
  $('checkoutPage').innerHTML = `<div class="pag-fim"><span class="pag-icon">${I('bag')}</span><h1>${titulo}</h1><p>${texto}</p>${botao || '<a class="btn primary" href="#catalogo">Ver produtos</a>'}</div>`;
}
/** Página: sem código = carrinho; com código = pedido já gerado (Pix/boleto para pagar ou confirmação). */
async function renderCheckout(code = '') {
  if (!account) { pagVazio('Entre para finalizar', 'Seu carrinho está guardado.', '<button class="btn primary" onclick="pedirLoginPag()">Entrar ou criar conta</button>'); return; }
  if (account.staff) { pagVazio('Conta da equipe', 'Para comprar, entre com uma conta de cliente.'); return; }
  if (!window.QuartzoConta) { pagVazio('Carregando…', 'Só um instante.', ' '); return; } // conta.js chama de novo
  if (!window.QuartzoConta.simular) { goHome('catalogo'); checkout(); return; }
  if (code) {
    if (pag?.pedido?.code !== code) {
      pagVazio('Carregando pedido…', 'Só um instante.', ' ');
      const pedido = await window.QuartzoConta.pedido(code).catch(() => null);
      if (location.hash !== '#/finalizar/' + code) return;
      if (!pedido) { pagVazio('Pedido não encontrado', 'Confira os seus pedidos na sua conta.', '<a class="btn primary" href="/conta/#/pedidos">Meus pedidos</a>'); return; }
      pag = {pedido};
    }
    telaPedido();
    return;
  }
  if (!LOJA.compras) { pagVazio('Compras pelo WhatsApp', 'No momento os pedidos são fechados direto com a equipe. Seu carrinho continua guardado.', `<button class="btn wa-btn" onclick="checkout()">${I('whats')} Finalizar pelo WhatsApp</button>`); return; }
  cart = read('cart', cart).filter(x => products.some(p => p.id === x.id));
  if (!cart.length) { pag = null; pagVazio('Seu carrinho está vazio', 'Escolha seus produtos e volte aqui para finalizar.'); return; }
  pag = {entrega: 'delivery', metodo: 'pix', cartao: 0, parcelas: 1, enderecos: null, endereco: 0, frete: 'economico', novo: false, pedido: null};
  const esta = pag;
  $('checkoutPage').innerHTML = `<nav class="pdp-crumb" aria-label="Navegação"><a class="pdp-back" href="#catalogo">${I('arrow').replace('<svg ', '<svg style="transform:rotate(180deg)" ')} Continuar comprando</a></nav>
    <div class="pag-topo"><h1>Finalizar compra</h1><p class="pag-aviso">${I('shield')} <span><b>Simulação.</b> Nada é cobrado e nenhum dado real é pedido.</span></p></div>
    <div class="pag-body"><div class="pag-main">
      <section class="pag-card"><h2><i>1</i>Entrega</h2><div id="pagEntrega"></div></section>
      <section class="pag-card"><h2><i>2</i>Pagamento</h2><div id="pagMetodo"></div></section>
    </div><aside class="pag-card pag-resumo" id="pagResumo" aria-label="Resumo do pedido"></aside></div>`;
  renderPag();
  const lista = await window.QuartzoConta.enderecos().catch(() => []);
  if (pag !== esta) return;
  pag.enderecos = lista;
  pag.endereco = Math.max(0, lista.findIndex(a => a.is_default));
  pag.novo = !lista.length;
  renderPag();
}
function pagQtd(i, d) {
  if (!cart[i]) return;
  cart[i].qty = Math.max(1, Math.min(99, cart[i].qty + d));
  save('cart', cart);
  updateCount();
  renderPag();
}
function pagTirar(i) {
  removeCart(i);
  if (cart.length) renderPag(); else renderRoute();
}
async function salvarEnderecoPag(event) {
  event.preventDefault();
  const f = event.target.elements, erro = $('pagEndErro'), v = n => f[n].value.trim();
  const zip = v('zip').replace(/[^0-9]/g, '');
  const falta = zip.length !== 8 ? ['zip', 'Digite um CEP com 8 números.'] : [['recipient', 'quem vai receber'], ['street', 'a rua'], ['number', 'o número'], ['district', 'o bairro'], ['city', 'a cidade']].filter(([n]) => !v(n)).map(([n, t]) => [n, 'Preencha ' + t + '.'])[0];
  if (falta) { erro.textContent = falta[1]; erro.hidden = false; f[falta[0]].focus(); return; }
  try {
    await window.QuartzoConta.salvarEndereco({label: v('label') || 'Casa', recipient: v('recipient'), zip, street: v('street'), number: v('number'), complement: v('complement'), district: v('district'), city: v('city'), state: v('state'), is_default: f.is_default.checked});
    pag.enderecos = await window.QuartzoConta.enderecos();
    pag.endereco = Math.max(0, pag.enderecos.findLastIndex(a => a.zip === zip && a.street === v('street') && a.number === v('number')));
    pag.novo = false;
    renderPag();
    toast('Endereço salvo.');
  } catch (e) { erro.textContent = e.message; erro.hidden = false; }
}
function pagEnderecosHTML() {
  if (pag.enderecos === null) return '<p class="muted">Carregando endereços…</p>';
  const lista = pag.enderecos.map((a, i) => `<button type="button" class="pag-op pag-end" aria-pressed="${!pag.novo && i === pag.endereco}" onclick="pag.novo=false;pagSet('endereco',${i})">${I('map')}<span><b>${esc(a.label || 'Endereço')}${a.is_default ? ' <em>principal</em>' : ''}</b><small>${esc(a.street)}, ${esc(a.number)}${a.complement ? ' – ' + esc(a.complement) : ''}<br>${esc(a.district)} · ${esc(a.city)}/${esc(a.state)} · CEP ${esc(String(a.zip).replace(/^(.{5})(.{3})$/, '$1-$2'))}</small></span></button>`).join('');
  const campo = (nome, rotulo, extra = '', classe = '') => `<label class="field ${classe}">${rotulo}<input name="${nome}" maxlength="120" ${extra}></label>`;
  const form = `<form class="pag-form" onsubmit="salvarEnderecoPag(event)" novalidate>
    ${campo('label', 'Nome do endereço', 'placeholder="Casa, Trabalho..."')}${campo('recipient', 'Quem recebe', `value="${esc(account.name)}" autocomplete="name"`)}
    ${campo('zip', 'CEP', 'inputmode="numeric" placeholder="00000-000" maxlength="9" autocomplete="postal-code" oninput="this.value=this.value.replace(/[^0-9]/g,\'\').replace(/^(.{5})(.+)/,\'$1-$2\').slice(0,9)"')}${campo('street', 'Rua ou avenida', 'autocomplete="address-line1"')}
    ${campo('number', 'Número')}${campo('complement', 'Complemento', 'placeholder="Opcional"')}${campo('district', 'Bairro')}${campo('city', 'Cidade', 'autocomplete="address-level2"')}
    <label class="field">Estado<select name="state">${PAG_UFS.map(u => `<option ${u === 'MG' ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
    <label class="filter-check pag-cheio"><input type="checkbox" name="is_default" ${pag.enderecos.length ? '' : 'checked'}> Usar como endereço principal</label>
    <p class="cupom-erro pag-cheio" id="pagEndErro" role="alert" hidden></p>
    <div class="pag-cheio buttons" style="margin:0"><button class="btn primary">Salvar e usar</button>${pag.enderecos.length ? '<button type="button" class="btn outline" onclick="pagSet(\'novo\',false)">Cancelar</button>' : ''}</div></form>`;
  const fretes = pagEndereco() && !pag.novo ? `<h4>Frete <small>simulado</small></h4><div class="pag-ops">${['economico', 'expresso'].map(t => { const [valor, prazo] = pagFrete(t), gratis = cupomValido(cupomBase('cart'))?.kind === 'free_shipping'; return `<button type="button" class="pag-op" aria-pressed="${pag.frete === t}" onclick="pagSet('frete','${t}')">${I('box')}<span><b>${PAG_FRETE_NOME[t]} · ${gratis ? 'Grátis' : money(valor)}</b><small>${prazo}</small></span></button>`; }).join('')}</div>` : '';
  return `<h4>Endereço de entrega</h4><div class="pag-ends">${lista}<button type="button" class="pag-op pag-novo" aria-pressed="${pag.novo}" onclick="pagSet('novo',true)">${I('plus')}<span><b>Novo endereço</b></span></button></div>${pag.novo ? form : ''}${fretes}`;
}
function comprarAgora() {
  if (staffBlocked() || !selected) return;
  const item = itemData();
  cart = read('cart', cart);
  const igual = cart.find(x => cartEntryKey(x) === cartEntryKey(item));
  if (igual) igual.qty = item.qty; // clicar de novo (ex.: depois do login) não dobra a quantidade
  else cart.push(item);
  save('cart', cart);
  updateCount();
  openCheckout();
}

function pagSet(campo, valor) { pag[campo] = valor; renderPag(); }
function renderPag() {
  if (!pag || !$('pagEntrega')) return;
  const op = (campo, valor, titulo, sub, icone) => `<button type="button" class="pag-op" aria-pressed="${pag[campo] === valor}" onclick="pagSet('${campo}','${valor}')">${I(icone)}<span><b>${titulo}</b><small>${sub}</small></span></button>`;
  $('pagEntrega').innerHTML = `<div class="pag-ops">${op('entrega', 'delivery', 'Receber em casa', 'Frete pelo endereço', 'map')}${LOJA.retirada ? op('entrega', 'pickup', 'Retirar na loja', LOJA.retiradaTexto ? 'Grátis · ' + esc(LOJA.retiradaTexto) : 'Grátis', 'box') : ''}</div>${pag.entrega === 'delivery' ? pagEnderecosHTML() : ''}`;
  $('pagMetodo').innerHTML = `<div class="pag-ops tres">${op('metodo', 'pix', 'Pix', 'Na hora', 'qr')}${op('metodo', 'cartao', 'Cartão', 'Até 3x', 'card')}${op('metodo', 'boleto', 'Boleto', '1 a 2 dias', 'barcode')}</div>${pagMetodoHTML()}`;
  renderPagResumo();
}
function pagMetodoHTML() {
  if (pag.metodo === 'pix') return '<p class="pag-nota">Ao continuar, mostramos um QR Code de mentira para simular o pagamento.</p>';
  if (pag.metodo === 'boleto') return '<p class="pag-nota">Geramos um boleto de mentira. O pedido fica aguardando até você simular o pagamento.</p>';
  const c = PAG_CARTOES[pag.cartao], {total} = pagTotais();
  return `<div class="pag-cartao-area"><div class="pag-cartao"><span>CARTÃO DE TESTE</span><b>${c.numero}</b><div><small>NOME<br><i>${esc((account.name || 'CLIENTE').toUpperCase())}</i></small><small>VALIDADE<br><i>12/30</i></small><small>CVV<br><i>123</i></small></div></div><div><h3>Cartão de teste</h3><div class="pag-cartoes" role="group" aria-label="Cartão de teste">${PAG_CARTOES.map((x, i) => `<button type="button" class="chip ${i === pag.cartao ? 'active' : ''}" aria-pressed="${i === pag.cartao}" onclick="pagSet('cartao',${i})">${x.nome}</button>`).join('')}</div>
    <label class="field">Parcelas<select onchange="pagSet('parcelas',+this.value)">${[1, 2, 3].map(n => `<option value="${n}" ${n === pag.parcelas ? 'selected' : ''}>${n}x de ${money(total / n)} sem juros</option>`).join('')}</select></label>
    </div></div><p class="cupom-erro" id="pagErro" role="alert" hidden></p>`;
}
function renderPagResumo() {
  if (!pag || !$('pagResumo')) return;
  $('pagResumo').innerHTML = `<h2>Resumo do pedido</h2><div class="pag-itens">${cart.map((x, n) => { const p = products.find(p => p.id === x.id); return `<div><img src="${assets[p.img]}" alt=""><span>${esc(p.name)}<small>${[colors[x.color] || x.color, x.name].filter(Boolean).map(esc).join(' · ')}</small><span class="pag-qtd"><span class="qty"><button type="button" onclick="pagQtd(${n},-1)" aria-label="Diminuir" ${x.qty < 2 ? 'disabled' : ''}>−</button>${x.qty}<button type="button" onclick="pagQtd(${n},1)" aria-label="Aumentar">+</button></span><button type="button" class="remove" onclick="pagTirar(${n})">Remover</button></span></span><b>${money(p.price * x.qty)}</b></div>`; }).join('')}</div>
    ${cupomBox('cart')}<div id="pagTotais"></div>
    <button type="button" class="btn comprar full" id="pagBotao" onclick="pagar()">${{pix: 'Gerar Pix', cartao: 'Pagar com cartão', boleto: 'Gerar boleto'}[pag.metodo]}</button>`;
  renderPagTotais();
}
/** O cupom mudou: parcelas, frete e total acompanham (sem apagar um endereço que está sendo digitado). */
function renderPagCupom() {
  if (!pag || pag.pedido || !$('pagTotais')) return;
  if (pag.novo) renderPagTotais(); else renderPag();
}
function renderPagTotais() {
  if (!pag || pag.pedido || !$('pagTotais')) return;
  const t = pagTotais();
  $('pagTotais').innerHTML = `<div class="pag-linha"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
    ${t.desconto ? `<div class="pag-linha ok"><span>Cupom ${esc(cupom.code)}</span><span>− ${money(t.desconto)}</span></div>` : ''}
    <div class="pag-linha"><span>${pag.entrega === 'delivery' && pagEndereco() ? 'Frete ' + PAG_FRETE_NOME[pag.frete].toLowerCase() : 'Frete'}</span><span>${pag.entrega === 'delivery' && !pagEndereco() ? 'Escolha o endereço' : t.frete ? money(t.frete) : 'Grátis'}</span></div>
    <div class="total"><span>Total</span><span>${money(t.total)}</span></div>${pag.metodo === 'cartao' && pag.parcelas > 1 ? `<p class="pag-nota">${pag.parcelas}x de ${money(t.total / pag.parcelas)} sem juros</p>` : ''}`;
}

async function pagar() {
  const t = pagTotais(), botao = $('pagBotao');
  if (pag.entrega === 'delivery' && (!pagEndereco() || pag.novo)) { toast(pag.novo ? 'Salve o endereço novo ou escolha um da lista.' : 'Escolha o endereço de entrega.'); $('pagEntrega').scrollIntoView({behavior: 'smooth', block: 'center'}); return; }
  botao.disabled = true;
  botao.textContent = 'Processando…';
  try {
    if (pag.metodo === 'cartao') {
      await new Promise(r => setTimeout(r, 1200));
      if (!PAG_CARTOES[pag.cartao].ok) throw new Error('Pagamento recusado pelo cartão de teste. Escolha o outro cartão ou outra forma.');
    }
    const c = cupomValido(t.subtotal);
    pag.pedido = await window.QuartzoConta.comprar({
      metodo: pag.metodo, parcelas: pag.metodo === 'cartao' ? pag.parcelas : 1, entrega: pag.entrega, endereco: pag.entrega === 'delivery' ? pagEndereco() : null, envio: pag.entrega === 'delivery' ? PAG_FRETE_NOME[pag.frete] + ' (' + pagFrete()[1] + ')' : '',
      frete: t.frete, desconto: t.desconto, cupom: c ? c.code : '',
      itens: cart.map(x => { const p = products.find(p => p.id === x.id); return {id: p.id, nome: p.name, qtd: x.qty, preco: p.price, cor: x.color, texto: x.name, fonte: x.font, obs: x.note, imagem: assets[p.img]}; }),
    });
    cart = [];
    save('cart', cart);
    updateCount();
    cupom = null;
    save(cupomKey(), '');
    carregarCupons();
    location.hash = '#/finalizar/' + pag.pedido.code;
  } catch (e) {
    renderPagResumo();
    const erro = $('pagErro');
    if (erro) { erro.textContent = e.message; erro.hidden = false; } else toast(e.message);
  }
}
async function simularPagamento(botao) {
  botao.disabled = true;
  try { pag.pedido = await window.QuartzoConta.pagarSimulado(pag.pedido.code); telaPago(); }
  catch (e) { botao.disabled = false; toast(e.message); }
}

// ---------- telas depois de gerar o pedido ----------
const pagTotalPedido = o => (o.items.reduce((s, i) => s + i.qty * i.unit_price_cents, 0) + o.shipping_cents - o.discount_cents) / 100;
function pagTela(html) { $('checkoutPage').innerHTML = `<div class="pag-fim">${html}</div>`; window.scrollTo({top: 0, behavior: 'instant'}); }
function telaPedido() {
  const o = pag.pedido;
  if (o.payment === 'paid') return telaPago();
  if (o.status === 'cancelled' || o.payment !== 'pending') return pagVazio('Este pedido não está aguardando pagamento', 'Veja os detalhes na sua conta.', `<a class="btn primary" href="/conta/#/pedidos/${esc(o.code)}">Ver pedido</a>`);
  (o.method === 'boleto' ? telaBoleto : telaPix)();
}
function pagAcoes() {
  return `<button type="button" class="btn wa-btn full" onclick="simularPagamento(this)">${I('check')} Simular pagamento aprovado</button>
    <a class="btn outline full" href="/conta/#/pedidos/${esc(pag.pedido.code)}">Pagar depois</a>`;
}
/** Desenho parecido com um QR Code, mas sem nenhum conteúdo: não dá para ler nem pagar. */
function qrFalso() {
  const n = 29, canto = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
  let semente = 7, pontos = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    semente = (semente * 1103515245 + 12345) % 2147483648;
    if (!canto(x, y) && !(y > 11 && y < 17) && semente / 2147483648 > .52) pontos += `M${x} ${y}h1v1h-1z`;
  }
  const olho = (x, y) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" fill="none" stroke="#171717"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR Code falso, só para simulação"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><g fill="#171717"><path d="${pontos}"/>${olho(0, 0)}${olho(n - 7, 0)}${olho(0, n - 7)}</g><text x="${n / 2}" y="15.6" text-anchor="middle" font-size="3.6" font-weight="800" fill="#d6006a" font-family="Arial">SIMULAÇÃO</text></svg>`;
}
function barrasFalsas() {
  let x = 0, d = '', semente = 3;
  while (x < 200) { semente = (semente * 1103515245 + 12345) % 2147483648; const l = 1 + semente % 3; d += `M${x} 0h${l}v40h-${l}z`; x += l + 1 + (semente >> 4) % 3; }
  return `<svg viewBox="0 0 204 40" preserveAspectRatio="none" role="img" aria-label="Código de barras falso, só para simulação"><path d="${d}" fill="#171717"/></svg>`;
}
async function copiarFalso(texto) {
  try { await navigator.clipboard.writeText(texto); toast('Código de simulação copiado.'); } catch { toast('Não foi possível copiar.'); }
}
function telaPix() {
  pagTela(`<h1>Pague com Pix</h1><p>Pedido ${esc(pag.pedido.code)} · <b>${money(pagTotalPedido(pag.pedido))}</b></p>
    <div class="pag-qr">${qrFalso()}</div>
    <button type="button" class="pag-codigo" onclick="copiarFalso(PAG_PIX)"><code>${PAG_PIX}</code>${I('copy')}</button>
    <p class="pag-nota">QR Code e código falsos: não funcionam em nenhum banco.</p>${pagAcoes()}`);
}
function telaBoleto() {
  pagTela(`<h1>Seu boleto</h1><p>Pedido ${esc(pag.pedido.code)} · <b>${money(pagTotalPedido(pag.pedido))}</b></p>
    <div class="pag-boleto"><div><b>QUARTZO</b><span>SIMULAÇÃO – NÃO PAGAR</span></div><dl><dt>Vencimento</dt><dd>${new Date(Date.parse(pag.pedido.created_at) + 3 * 864e5).toLocaleDateString('pt-BR')}</dd><dt>Pagador</dt><dd>${esc(account.name)}</dd><dt>Valor</dt><dd>${money(pagTotalPedido(pag.pedido))}</dd></dl><code>${PAG_BOLETO}</code>${barrasFalsas()}</div>
    <button type="button" class="btn outline full" onclick="copiarFalso(PAG_BOLETO)">${I('copy')} Copiar linha digitável</button>${pagAcoes()}`);
}
function telaPago() {
  const o = pag.pedido;
  pagTela(`<span class="pag-ok">${I('check')}</span><h1>Pagamento aprovado!</h1><p>Pedido <b>${esc(o.code)}</b> · ${money(pagTotalPedido(o))} no ${PAG_METODOS[o.method]}${o.installments > 1 ? ` em ${o.installments}x` : ''}</p>
    <p class="pag-nota">Compra simulada: nada foi cobrado. O comprovante foi para <a href="/emails/" target="_blank">a caixa de e-mails de teste</a>.</p>
    <a class="btn primary full" href="/conta/#/pedidos/${esc(o.code)}">Acompanhar pedido</a><button type="button" class="btn outline full" onclick="goHome('catalogo')">Continuar comprando</button>`);
}
