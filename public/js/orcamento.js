// Janela "Solicitar orçamento" da loja (usa modal, $, I, esc, toast e account de loja.js).
// Só para quem está logado: visitante vai para /entrar/ e volta com ?orcamento= (src/loja/conta.js reabre a janela).
const QUOTE_TYPES = [['Gráfica', 'printer'], ['Impressão 3D', 'cube'], ['Personalizados', 'gift'], ['Papelaria', 'book'], ['Outro', 'spark']];
const QUOTE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const QUOTE_IMAGE_MAX = 10 * 1024 * 1024;
const GOOGLE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>';
let quoteImage = null; // { file, name, url } da imagem escolhida

function openQuote(type = '') {
  if (staffBlocked()) return;
  setQuoteImage(null);
  if (!account) return openQuoteLogin(type);
  const chosen = QUOTE_TYPES.some(([name]) => name === type) ? type : QUOTE_TYPES[0][0];
  modal(`<form class="quote" onsubmit="event.preventDefault();submitQuote()">
    <header class="quote-head"><span class="quote-icon">${I('file')}</span><div><h2>Solicitar orçamento</h2><p>Conte sua ideia. A equipe responde com valor e prazo.</p></div></header>
    <div class="quote-body">
      <div class="quote-main">
        <fieldset class="quote-types"><legend>O que você precisa?</legend>
          ${QUOTE_TYPES.map(([name, icon]) => `<label><input type="radio" name="quoteType" value="${name}" ${name === chosen ? 'checked' : ''}><span>${I(icon)}${name}</span></label>`).join('')}
        </fieldset>
        <label class="field">Descreva o projeto<textarea id="quoteDesc" required maxlength="2000" placeholder="Tamanho, material, cores, acabamento, texto..."></textarea></label>
        <div class="quote-row">
          <label class="field">E-mail para envio do orçamento<input id="quoteEmail" type="email" required maxlength="160" autocomplete="email" placeholder="voce@email.com" pattern="[^@\\s]+@[^@\\s]+\\.[^@\\s]+" title="Digite um e-mail válido" value="${esc(account.email || '')}"></label>
          <label class="field">WhatsApp<input id="quotePhone" type="tel" required inputmode="tel" autocomplete="tel-national" placeholder="(31) 99999-9999" pattern="\\([0-9]{2}\\) [0-9]{4,5}-[0-9]{4}" title="Digite o WhatsApp com DDD" oninput="this.value=formatQuotePhone(this.value)"></label>
        </div>
        <div class="quote-row">
          <div class="field quote-inline"><label for="quoteQty">Quantidade</label><div class="quote-qty"><button type="button" onclick="stepQuote(-1)" aria-label="Diminuir quantidade">−</button><input id="quoteQty" type="number" min="1" max="99999" value="1" required><button type="button" onclick="stepQuote(1)" aria-label="Aumentar quantidade">+</button></div></div>
        </div>
      </div>
      <div class="quote-ref">
        <b class="quote-label">Imagem de referência <small>opcional</small></b>
        <div class="quote-tabs" role="group" aria-label="Como enviar a referência">
          <button type="button" id="quoteTabImage" aria-pressed="true" onclick="quoteTab('Image')">Inserir imagem</button>
          <button type="button" id="quoteTabUrl" aria-pressed="false" onclick="quoteTab('Url')">Colar URL</button>
        </div>
        <div id="quotePaneImage">
          <label class="quote-drop" id="quoteDrop" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="event.preventDefault();this.classList.remove('over');pickQuoteImage(event.dataTransfer.files[0])">
            <input type="file" id="quoteFile" accept="${QUOTE_IMAGE_TYPES.join(',')}" onchange="pickQuoteImage(this.files[0]);this.value=''">
            <span id="quoteDropText">${I('plus')}<b>Arraste a imagem aqui</b><small>ou clique para escolher, ou cole com Ctrl+V<br>PNG, JPG, WebP ou GIF, até 10 MB</small></span>
            <img id="quotePreview" alt="Prévia da imagem escolhida" hidden>
          </label>
          <div class="quote-file" id="quoteFileRow" hidden><span id="quoteFileName"></span><button type="button" onclick="setQuoteImage(null)">Remover</button></div>
        </div>
        <div id="quotePaneUrl" hidden>
          <label class="field">Endereço da imagem ou do modelo<input id="quoteUrl" type="text" inputmode="url" maxlength="500" placeholder="https://..." oninput="previewQuoteUrl()"></label>
          <div class="quote-drop static"><span id="quoteUrlText">${I('file')}<small>Cole o link de uma foto, do Pinterest, Drive, Instagram...</small></span><img id="quoteUrlPreview" alt="Prévia do link" referrerpolicy="no-referrer" hidden onload="showQuoteUrl(true)" onerror="showQuoteUrl(false)"></div>
        </div>
      </div>
    </div>
    <footer class="quote-foot"><span>${I('user')} ${esc(account.name || account.email)}</span><button class="btn primary">${I('message')} Enviar para a equipe</button></footer>
  </form>`, true);
  fillQuotePhone($('quotePhone'));
}

// WhatsApp do cadastro já vem preenchido (o cliente pode trocar).
async function fillQuotePhone(input) {
  try {
    const phone = await window.QuartzoConta?.telefone();
    if (phone && input.isConnected && !input.value) input.value = formatQuotePhone(phone);
  } catch { /* sem o telefone do cadastro, o cliente digita */ }
}

function formatQuotePhone(value) {
  let d = String(value).replace(/[^0-9]/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  const middle = d.length <= 10 ? 6 : 7;
  return `(${d.slice(0, 2)}) ${d.slice(2, middle)}${d.length > 6 ? '-' + d.slice(middle) : ''}`;
}

function openQuoteLogin(type) {
  loginGate('Entre para pedir um orçamento', 'Com a sua conta sabemos para quem responder. Depois de entrar, você volta direto para o orçamento.',
    '/?orcamento=' + encodeURIComponent(type || 'novo') + '#inicio');
}

// Janela "entre para continuar"; `voltar` = página do site que abre depois do login.
function loginGate(title, text, voltar) {
  const back = esc(voltar.replace(/'/g, '%27'));
  const login = '/entrar/?voltar=' + encodeURIComponent(voltar);
  modal(`<div class="quote-login"><span class="quote-icon">${I('user')}</span><h2>${esc(title)}</h2>
    <p>${esc(text)}</p>
    <button type="button" class="btn outline full google-btn" onclick="entrarComGoogle('${back}')">${GOOGLE_ICON}Continuar com Google</button>
    <div class="quote-or">ou</div>
    <a class="btn primary full" href="${login}">Entrar com e-mail ou CPF</a>
    <a class="btn outline full" href="${login}&modo=cadastro">Criar conta</a></div>`);
}

function stepQuote(change) {
  $('quoteQty').value = Math.max(1, Math.min(99999, (parseInt($('quoteQty').value, 10) || 1) + change));
}

function quoteTab(name) {
  ['Image', 'Url'].forEach(x => {
    $('quotePane' + x).hidden = x !== name;
    $('quoteTab' + x).setAttribute('aria-pressed', String(x === name));
  });
}

function pickQuoteImage(file) {
  if (!file) return;
  if (!QUOTE_IMAGE_TYPES.includes(file.type)) { toast('Use uma imagem PNG, JPG, WebP ou GIF.'); return; }
  if (file.size > QUOTE_IMAGE_MAX) { toast('A imagem precisa ter até 10 MB.'); return; }
  setQuoteImage(file);
}

function setQuoteImage(file) {
  if (quoteImage) URL.revokeObjectURL(quoteImage.url);
  quoteImage = file ? {file, name: file.name || 'imagem colada', url: URL.createObjectURL(file)} : null;
  if (!$('quoteDrop')) return;
  $('quotePreview').hidden = !quoteImage;
  $('quoteDropText').hidden = Boolean(quoteImage);
  $('quoteFileRow').hidden = !quoteImage;
  if (quoteImage) { $('quotePreview').src = quoteImage.url; $('quoteFileName').textContent = quoteImage.name; }
  else $('quotePreview').removeAttribute('src');
}

function validQuoteUrl() {
  try {
    const url = new URL($('quoteUrl').value.trim());
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

function previewQuoteUrl() {
  const url = validQuoteUrl();
  if (url) $('quoteUrlPreview').src = url;
  else { $('quoteUrlPreview').removeAttribute('src'); showQuoteUrl(false); }
}

// Link que não é imagem (Drive, Pinterest...) continua valendo: só não tem prévia.
function showQuoteUrl(loaded) {
  if (!$('quoteUrlText')) return;
  $('quoteUrlPreview').hidden = !loaded;
  $('quoteUrlText').hidden = loaded;
  $('quoteUrlText').querySelector('small').textContent = !loaded && validQuoteUrl()
    ? 'Link adicionado. Ele não tem prévia, mas vai junto no orçamento.'
    : 'Cole o link de uma foto, do Pinterest, Drive, Instagram...';
}

document.addEventListener('paste', event => {
  if (!$('quoteDrop') || !$('overlay').classList.contains('open')) return;
  const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/'));
  if (!file) return;
  event.preventDefault();
  quoteTab('Image');
  pickQuoteImage(file);
});

// Imagem menor (até 1600 px, JPEG) para ir junto com o pedido de orçamento.
async function quoteImageData() {
  if (!quoteImage) return '';
  const bitmap = await createImageBitmap(quoteImage.file), scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), {width: Math.max(1, Math.round(bitmap.width * scale)), height: Math.max(1, Math.round(bitmap.height * scale))});
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .85);
}

async function submitQuote() {
  const typed = $('quoteUrl').value.trim();
  const url = validQuoteUrl();
  if (typed && !url) { quoteTab('Url'); $('quoteUrl').focus(); toast('Confira o link: ele precisa começar com https://'); return; }
  const type = document.querySelector('input[name=quoteType]:checked').value;
  const lines = ['Olá, Quartzo! Gostaria de solicitar um orçamento.', 'Nome: ' + (account.name || account.email), 'E-mail para o orçamento: ' + $('quoteEmail').value.trim(), 'WhatsApp: ' + $('quotePhone').value,
    'Serviço: ' + type, 'Quantidade: ' + $('quoteQty').value, 'Projeto: ' + $('quoteDesc').value.trim()];
  if (quoteImage) lines.push('Imagem: ' + quoteImage.name + ' (anexo na conversa)');
  if (url) lines.push('Referência: ' + url);
  // Fica registrado no painel da equipe; o WhatsApp é para quem quiser adiantar a conversa.
  const button = document.querySelector('.quote-foot .btn');
  button.disabled = true;
  let code = '', imagem = '';
  try {
    try { imagem = await quoteImageData(); } catch { /* formato que o navegador não abre: segue sem a imagem */ }
    code = await window.QuartzoConta.orcamento({servico: type, qtd: $('quoteQty').value, descricao: $('quoteDesc').value, email: $('quoteEmail').value, telefone: $('quotePhone').value, link: url, imagem});
  } catch (e) { button.disabled = false; toast(e.message); return; }
  if (code) return quoteSent(code, lines);
  openWhatsApp(lines.join('\n'), quoteImage ? 'Falta anexar a imagem “' + quoteImage.name + '” na conversa: o site ainda não envia arquivos.' : '');
}
function quoteSent(code, lines) {
  lines.splice(1, 0, 'Orçamento: ' + code);
  const email = $('quoteEmail').value.trim();
  modal(`<div class="quote-login"><span class="quote-icon">${I('check')}</span><h2>Pedido enviado</h2>
    <p>Seu orçamento <b>${esc(code)}</b> chegou para a equipe. A resposta vai para <b>${esc(email)}</b>.</p>
    <button type="button" class="btn primary full" onclick="closeAll()">Continuar na loja</button>
    <button type="button" class="btn outline full" id="quoteWhats">${I('whats')} Adiantar pelo WhatsApp</button></div>`);
  $('quoteWhats').onclick = () => openWhatsApp(lines.join('\n'));
}
