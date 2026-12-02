// Card de destaques no topo da loja: rola sozinho para a direita, com setas, pontos e toque.
// Para com o mouse em cima, com o foco dentro, com uma janela aberta ou no botão de pausa.
const destaques = document.getElementById('destaques');
const destaqueSlides = [...destaques.querySelectorAll('.hero-slides > .hero')];
const destaqueTrilho = destaques.querySelector('.hero-slides');
const DESTAQUE_TEMPO = 6000;
let destaqueAtual = 0, destaquePausado = false, destaqueParado = false, destaqueTimer = 0;

function irParaDestaque(n, direcao = n > destaqueAtual ? 1 : -1) {
  n = (n + destaqueSlides.length) % destaqueSlides.length;
  if (n === destaqueAtual) return;
  const sai = destaqueSlides[destaqueAtual], entra = destaqueSlides[n];
  destaqueTrilho.classList.remove('indo', 'voltando');
  destaqueSlides.forEach(s => s.classList.remove('saindo', 'atual'));
  void destaqueTrilho.offsetWidth; // recomeça a animação mesmo com cliques seguidos
  sai.classList.add('saindo');
  sai.inert = true;
  entra.classList.add('atual');
  entra.inert = false;
  destaqueTrilho.classList.add(direcao > 0 ? 'indo' : 'voltando');
  entra.addEventListener('animationend', event => {
    if (event.target !== entra) return;
    destaqueTrilho.classList.remove('indo', 'voltando');
    sai.classList.remove('saindo');
  }, {once: true});
  destaques.querySelectorAll('.destaque-pontos button:not(.destaque-pausa)').forEach((b, i) => {
    if (i === n) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  destaqueAtual = n;
  agendarDestaque();
}
function moverDestaque(passo) { irParaDestaque(destaqueAtual + passo, passo); }

function agendarDestaque() {
  clearTimeout(destaqueTimer);
  if (destaquePausado || destaqueParado) return;
  destaqueTimer = setTimeout(() => {
    const ocupado = document.hidden || document.getElementById('inicio').hidden || document.getElementById('overlay').classList.contains('open');
    if (ocupado) agendarDestaque(); else moverDestaque(1);
  }, DESTAQUE_TEMPO);
}
function pausarDestaques() {
  destaquePausado = !destaquePausado;
  const b = document.getElementById('destaquePausa');
  b.setAttribute('aria-pressed', String(destaquePausado));
  b.setAttribute('aria-label', destaquePausado ? 'Retomar a rolagem' : 'Pausar a rolagem');
  agendarDestaque();
}
function pararDestaques(parar) { destaqueParado = parar; agendarDestaque(); }

destaques.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pararDestaques(true); });
destaques.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pararDestaques(false); });
destaques.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) pararDestaques(true); });
destaques.addEventListener('focusout', e => { if (!destaques.contains(e.relatedTarget)) pararDestaques(destaques.matches(':hover')); });
let destaqueToque = null;
destaques.addEventListener('touchstart', e => { destaqueToque = e.touches[0].clientX; }, {passive: true});
destaques.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - destaqueToque;
  if (Math.abs(dx) > 50) moverDestaque(dx < 0 ? 1 : -1);
}, {passive: true});
agendarDestaque();
