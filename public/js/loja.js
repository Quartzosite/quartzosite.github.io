// Dados de contato da loja. Vêm de Configurações no painel (LOJA_PAINEL, em promocoes.js); sem ele valem os daqui.
// mercadolivre = endereço da loja; cada produto pode ter o próprio anúncio no campo "ml".
const CONFIG=window.LOJA_PAINEL||{};
const LOJA={compras:CONFIG.allowPurchases!==false,whatsapp:CONFIG.whatsapp||'',mensagem:CONFIG.whatsappMessage||'Olá, Quartzo! Gostaria de conhecer os produtos e serviços.',instagram:CONFIG.instagram||'quartzostudio_3d',retirada:CONFIG.pickupEnabled!==false,retiradaTexto:CONFIG.pickupInstructions||'',mercadolivre:'https://lista.mercadolivre.com.br/_CustId_3845828391'};
// Código da página (veio de docs/mocks).

const assets={"logo":"/img/marca/simbolo.webp","grafica":"/img/grafica.webp","printer":"/img/printer.webp","filament":"/img/filament.webp","heroPrint":"/img/heroPrint.webp","hero3d":"/img/hero3d.webp"};
// Produtos da loja: os publicados no painel (PRODUTOS_PAINEL) ou, sem ele, os anúncios do Mercado Livre (catalogo-ml.js).
const products=window.PRODUTOS_PAINEL?window.PRODUTOS_PAINEL.map(fromPanel):[...PRODUTOS_ML];
function fromPanel(p){
  const ad=PRODUTOS_ML.find(x=>x.id===p.id), ref=PRODUTOS_ML.find(x=>x.img===p.img);
  const photos=[...(p.image?[p.image]:ref&&ref!==ad?[ref.photos[0]]:[]),...(ad?ad.photos:[])];
  assets['p'+p.id]=photos[0]||assets.logo;
  return {...ad,...p,img:'p'+p.id,photos:photos.length>1?photos:undefined};
}
products.forEach(p=>{if(p.photos)assets[p.img]=p.photos[0]});
// Promoções do painel (promocoes.js): "price" passa a ser o preço com desconto.
products.forEach(p=>{const pct=window.PROMOCOES[p.id];if(pct){p.oldPrice=p.price;p.discount=pct;p.price=precoPromocional(p.price,p.id)}});
const icons={qr:'<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h3v3m3-3v6h-3m-3 0v-1"/>',card:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',barcode:'<path d="M4 6v12M7 6v12M11 6v12M13 6v12M17 6v12M20 6v12"/>',copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',whats:'<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',bag:'<path d="M5 8h14l2 13H3L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',palette:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.7 1.7 0 0 1 1-3.3h2a4 4 0 0 0 4-4c0-4-4-7-9-7Z"/><circle cx="7.5" cy="10" r=".8"/><circle cx="11" cy="6.8" r=".8"/><circle cx="15.8" cy="8" r=".8"/>',box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4V7zm0 0 9 4 9-4m-9 4v10M7 5l10 4"/>',message:'<path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-4.7a9 9 0 1 1 16.6-4.8Z"/><path d="M8 11h8m-8 4h5"/>',shield:'<path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-5"/>',printer:'<path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1"/>',cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5M3 7l9 5v10M7 4.8l10 5.5"/>',gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8H7a3 3 0 1 1 3-3l2 3Zm0 0h5a3 3 0 1 0-3-3l-2 3Z"/>',book:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M5 7H3m2 5H3m2 5H3M9 7h7m-7 5h7"/>',spark:'<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Zm7-1v4m-2-2h4"/>',filter:'<path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/>',down:'<path d="m6 9 6 6 6-6"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',moon:'<path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',plus:'<path d="M12 5v14M5 12h14"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',send:'<path d="m3 3 18 9-18 9 4-9-4-9Zm4 9h14"/>',check:'<path d="m5 12 4 4 10-10"/>'};const I=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]||''}</svg>`;document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=I(e.dataset.icon));document.querySelectorAll('[data-asset]').forEach(e=>e.src=assets[e.dataset.asset]);const $=id=>document.getElementById(id),money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('quartzo-'+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('quartzo-'+k,JSON.stringify(v))}catch{}};const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let category='Todos',tag='Todos',filterColor='',limit=12,cart=read('cart',[]),favorites=[],account=read('account',null),theme=read('theme','light'),selected=null,chosenColor='',detailQty=1,toastTimer;const cats=['Todos','Gráfica','Impressão 3D','Personalizados','Papelaria'];const tags=['Todos','Mais vendidos','Novidades','Natal','Presentes','Empresas','Casa & Decor','Volta às aulas'];const colors={'#ffffff':'Branco','#171717':'Preto','#fff6e6':'Creme','#ffc8d9':'Rosa claro','#ff007a':'Magenta','#00c8ff':'Ciano','#ffd600':'Amarelo','#188a45':'Verde','#d73f50':'Vermelho','#f2eee5':'Off-white','#bc8d65':'Caramelo','#355840':'Verde escuro','#9d503a':'Marrom'};function applyTheme(){document.documentElement.dataset.theme=theme;$('themeBtn').innerHTML=I(theme==='dark'?'sun':'moon');$('themeBtn').title=theme==='dark'?'Tema claro':'Tema escuro';save('theme',theme)}function toggleTheme(){theme=theme==='dark'?'light':'dark';applyTheme()}function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2700)}function scrollCatalog(){goHome('catalogo')}function setCategory(c){clearFilters();category=c;renderProducts();scrollCatalog()}function setTag(t){clearFilters();tag=t;renderProducts();scrollCatalog()}function showFavorites(){if(staffBlocked())return;if(!account){loginGate('Entre para ver seus favoritos','Seus favoritos ficam salvos na sua conta.','/conta/#/favoritos');return}location.href='/conta/#/favoritos'}function resetFilters(){clearFilters();$('sort').value='featured';renderProducts()}function sw(c,active=false,click=''){return `<button type="button" class="swatch ${active?'active':''}" style="--c:${c}" title="${colors[c]||c}" aria-label="${colors[c]||c}" ${click?'onclick="'+click+'"':''}></button>`}function normalize(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
// ---------- Catálogo e filtros ----------
// Os grupos de filtro saem dos próprios produtos: sem cor cadastrada, por exemplo, o filtro de cor não aparece.
let filterItems = [], activeFilters = [];
const kitItems = [...new Set(products.flatMap(p => p.kit || []))];
const stocks = [...new Set(products.map(p => p.stock))];
const productColors = [...new Set(products.flatMap(p => p.colors))];
products.forEach(p => { if (p.tag && !tags.includes(p.tag)) tags.push(p.tag); });
const shownTags = tags.filter(t => t === 'Todos' || products.some(p => p.tag === t));
const priceMin = products.length ? Math.floor(Math.min(...products.map(p => p.price))) : 0, priceMax = products.length ? Math.ceil(Math.max(...products.map(p => p.price))) : 0;
// Categorias e coleções criadas no painel entram nos filtros.
products.forEach(p => { if (p.cat && !cats.includes(p.cat)) cats.push(p.cat); });

function setupFilters() {
  Object.assign($('price'), {min: priceMin, max: priceMax});
  $('price').value = priceMax;
  $('priceMin').textContent = money(priceMin);
  $('groupStock').hidden = stocks.length < 2;
  $('groupPrice').hidden = priceMin >= priceMax;
  $('groupColors').hidden = !productColors.length;
  $('groupKit').hidden = !kitItems.length;
  // Nome, ordem e liga/desliga de cada filtro: painel › Filtros do catálogo.
  const grupos = {categorias: 'groupCats', kit: 'groupKit', disponibilidade: 'groupStock', preco: 'groupPrice', cores: 'groupColors'};
  (CONFIG.filtros || []).forEach(f => {
    const el = $(grupos[f.id]);
    el.parentElement.append(el);
    el.querySelector('h4').textContent = f.name;
    el.classList.toggle('filtro-off', !f.active);
  });
  $('filterKit').innerHTML = kitItems.map((x, n) => `<label class="filter-check"><input type="checkbox" data-kit="${n}" onchange="toggleKitItem(${n})"> <span>${esc(x)}</span><em></em></label>`).join('');
}
function toggleKitItem(n) {
  const x = kitItems[n];
  filterItems = filterItems.includes(x) ? filterItems.filter(y => y !== x) : [...filterItems, x];
  limit = 12;
  renderProducts();
}
function clearFilters() {
  category = 'Todos'; tag = 'Todos'; filterColor = ''; filterItems = []; limit = 12;
  $('search').value = '';
  $('ready').checked = $('order').checked = false;
  $('price').value = priceMax;
}
function matchesFilters(p, items = filterItems, cat = category) {
  const query = normalize($('search').value.trim());
  return (cat === 'Todos' || p.cat === cat) &&
    (tag === 'Todos' || p.tag === tag) &&
    (!filterColor || p.colors.includes(filterColor)) &&
    items.every(x => p.kit?.includes(x)) &&
    p.price <= +$('price').value &&
    ((!$('ready').checked && !$('order').checked) || ($('ready').checked && p.stock === 'Pronta entrega') || ($('order').checked && p.stock === 'Sob encomenda')) &&
    (!query || normalize([p.name, p.cat, p.tag, p.desc, ...(p.kit || [])].join(' ')).includes(query));
}
function renderProducts() {
  const list = products.filter(p => matchesFilters(p));
  const sort = $('sort').value;
  if (sort === 'low') list.sort((a, b) => a.price - b.price);
  if (sort === 'high') list.sort((a, b) => b.price - a.price);
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  $('catalogTitle').textContent = category !== 'Todos' ? category : 'Explore nossos produtos';

  // Filtros ligados, cada um com o seu "x".
  const query = $('search').value.trim(), off = fn => () => { fn(); limit = 12; renderProducts(); };
  activeFilters = [
    query && [`“${query}”`, off(() => { $('search').value = ''; })],
    category !== 'Todos' && [category, off(() => { category = 'Todos'; })],
    tag !== 'Todos' && [tag, off(() => { tag = 'Todos'; })],
    ...filterItems.map(x => [x, off(() => { filterItems = filterItems.filter(y => y !== x); })]),
    $('ready').checked && ['Pronta entrega', off(() => { $('ready').checked = false; })],
    $('order').checked && ['Sob encomenda', off(() => { $('order').checked = false; })],
    +$('price').value < priceMax && ['Até ' + money(+$('price').value), off(() => { $('price').value = priceMax; })],
    filterColor && [colors[filterColor] || filterColor, off(() => { filterColor = ''; })],
  ].filter(Boolean);
  $('chips').innerHTML = (shownTags.length > 2 ? shownTags.map(t => `<button class="chip ${tag === t ? 'active' : ''}" onclick="tag=tags[${tags.indexOf(t)}];limit=12;renderProducts()">${t === 'Todos' ? 'Tudo' : esc(t)}</button>`).join('') : '') +
    activeFilters.map(([label], n) => `<button class="chip chip-on" onclick="activeFilters[${n}][1]()" aria-label="Tirar o filtro ${esc(label)}">${esc(label)} ${I('x')}</button>`).join('');
  $('clearFilters').hidden = !activeFilters.length;
  $('filterCount').textContent = activeFilters.length || '';

  const shownCats = cats.filter(c => c === 'Todos' || products.some(p => p.cat === c) || c === category);
  $('groupCats').hidden = shownCats.length < 3 && category === 'Todos';
  $('filterCats').innerHTML = shownCats.map(c => `<button class="filter-option ${category === c ? 'active' : ''}" style="width:100%;text-align:left" aria-pressed="${category === c}" onclick="category=cats[${cats.indexOf(c)}];limit=12;renderProducts()"><span>${esc(c)}</span><span>${products.filter(p => matchesFilters(p, filterItems, c)).length}</span></button>`).join('');
  kitItems.forEach((x, n) => {
    const input = document.querySelector(`[data-kit="${n}"]`), on = filterItems.includes(x);
    const count = products.filter(p => matchesFilters(p, on ? filterItems : [...filterItems, x])).length;
    input.checked = on;
    input.disabled = !on && !count;
    input.parentElement.classList.toggle('off', input.disabled);
    input.parentElement.querySelector('em').textContent = count;
  });
  $('filterColors').innerHTML = productColors.map(c => sw(c, filterColor === c, `filterColor=filterColor==='${c}'?'':'${c}';renderProducts()`)).join('');
  $('priceLabel').textContent = money(+$('price').value);
  $('results').textContent = `${list.length} produto${list.length === 1 ? ' encontrado' : 's encontrados'}${query ? ' para “' + query + '”' : ''}`;
  const soon = category !== 'Todos' && !products.some(p => p.cat === category);
  $('products').innerHTML = list.length ? list.slice(0, limit).map(productCard).join('')
    : soon ? `<div class="empty"><h3>${esc(category)}: feito sob encomenda</h3><p>Ainda não há itens prontos desta categoria no catálogo. Conte o que você precisa e a equipe faz um orçamento.</p><div class="buttons" style="justify-content:center"><button class="btn primary" onclick="openQuote(category)">Pedir orçamento</button><button class="btn outline" onclick="resetFilters()">Ver todos os produtos</button></div></div>`
    : `<div class="empty"><h3>Nenhum produto encontrado</h3><p>Experimente outra busca ou tire algum filtro.</p><button class="btn outline" style="margin-top:15px" onclick="resetFilters()">Limpar filtros</button></div>`;
  $('more').classList.toggle('hidden', list.length <= limit);
}
function toggleFilterPanel() {
  const open = document.querySelector('.filters').classList.toggle('mobile-open');
  document.querySelector('.mobile-menu').setAttribute('aria-expanded', String(open));
}
setupFilters();
$('searchForm').onsubmit=e=>{e.preventDefault();category='Todos';tag='Todos';filterItems=[];filterColor='';renderProducts();scrollCatalog()};$('search').oninput=()=>{category='Todos';tag='Todos';filterItems=[];filterColor='';limit=12;renderProducts()};// Favoritos são de quem está logado (a página fica em /conta/#/favoritos).
// Conta da equipe só abre o painel: não compra, não pede orçamento e não tem favoritos.
function staffBlocked() {
  if (!account?.staff) return false;
  toast('Esta é a conta da equipe. Para isso, entre com uma conta de cliente.');
  return true;
}
function favoritesKey() { return 'favorites-' + account.email; }
function loadFavorites() {
  favorites = account && !account.staff ? read(favoritesKey(), []).filter(id => products.some(p => p.id === id)) : [];
}
function toggleFavorite(id) {
  if (staffBlocked()) return;
  if (!account) { loginGate('Entre para salvar favoritos', 'Seus favoritos ficam salvos na sua conta.', location.pathname + location.search + (location.hash || '#inicio')); return; }
  loadFavorites();
  favorites = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id];
  save(favoritesKey(), favorites);
  window.QuartzoConta?.favoritar?.(id, favorites.includes(id)).catch(() => toast('O favorito não foi salvo na sua conta. Tente de novo.'));
  renderProducts();
  renderRelatedProducts();
  updateProductFavorite();
  toast(favorites.includes(id) ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
}
function modal(html,wide=false){$('drawer').classList.remove('open');$('modal').className='modal'+(wide?' wide':'');$('modal').style.display='';$('modal').innerHTML=`<button class="close" onclick="closeAll()" aria-label="Fechar">${I('x')}</button>${html}`;$('overlay').classList.add('open');document.body.style.overflow='hidden'}function closeAll(){$('overlay').classList.remove('open');$('drawer').classList.remove('open');$('modal').style.display='';document.body.style.overflow=''}document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAll();toggleChat(false)}});// Product links are native links: the catalog stays open in its original tab.
function productHref(id) {
  const p = products.find(p => p.id === Number(id));
  return p ? '#/produto/' + p.id + '/' + normalize(p.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '#catalogo';
}

// Produto com anúncio próprio (campo "ml") leva direto a ele; sem anúncio, leva à loja.
function mlButton(p) {
  return p.ml
    ? `<a class="btn ml-btn full" href="${esc(p.ml)}" target="_blank" rel="noopener"><img class="ml-logo" src="/img/mercados/mercado-livre.webp" alt=""> Compre no Mercado Livre</a>`
    : `<a class="btn ml-btn ml-soft full" href="${esc(LOJA.mercadolivre)}" target="_blank" rel="noopener"><img class="ml-logo" src="/img/mercados/mercado-livre.webp" alt=""> Veja nossa loja no Mercado Livre</a>`;
}

function productCard(p) {
  const url = productHref(p.id);
  const newTab = 'target="_blank" rel="noopener"';
  return `<article class="product" data-product-id="${p.id}">
    <div class="product-image">
      <a class="product-media-link" href="${url}" ${newTab} aria-label="Ver ${esc(p.name)} em nova aba">
        <img src="${assets[p.img]}" alt="${esc(p.name)}" loading="lazy">
        ${p.stock === 'Pronta entrega' ? '<span class="tag ready">Pronta entrega</span>' : p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}${p.discount ? `<span class="tag off">-${p.discount}%</span>` : ''}
      </a>
      <button class="heart ${favorites.includes(p.id) ? 'saved' : ''}" aria-label="Favoritar ${esc(p.name)}" aria-pressed="${favorites.includes(p.id)}" onclick="toggleFavorite(${p.id})">${I('heart')}</button>
    </div>
    <div class="product-body">
      <div class="product-cat">${esc(p.cat)}</div>
      <h3><a class="product-title-link" href="${url}" ${newTab}>${esc(p.name)}</a></h3>
      <div class="product-colors">${p.colors.slice(0, 4).map(c => `<span class="swatch" style="--c:${c}" title="${colors[c] || c}"></span>`).join('')}<small>${p.colors.length ? p.colors.length + (p.colors.length === 1 ? ' cor' : ' cores') : esc((p.kit || []).filter(x => x !== 'Bandeja').slice(0, 3).join(' · '))}</small></div>
      <div class="product-bottom"><div class="product-price"><small>${p.discount ? `De <s>${money(p.oldPrice)}</s> por` : 'A partir de'}</small><b>${money(p.price)}</b></div>
        ${p.ml ? `<a class="ml-chip" href="${esc(p.ml)}" ${newTab} aria-label="Comprar ${esc(p.name)} no Mercado Livre"><img class="ml-logo" src="/img/mercados/mercado-livre.webp" alt="">Mercado Livre</a>` : ''}<a class="add" href="${url}" ${newTab} aria-label="Personalizar ${esc(p.name)} em nova aba" title="Ver produto em nova aba">${I('arrow')}</a>
      </div>
    </div>
  </article>`;
}

function openProduct(id) {
  window.open(productHref(id), '_blank', 'noopener');
}

function showHomeView() {
  $('checkoutPage').hidden = true;
  $('inicio').hidden = false;
  $('productPage').hidden = true;
  document.body.dataset.view = 'home';
  document.title = 'Quartzo Studio — Ideias que ganham forma';
}

function goHome(section = 'inicio') {
  closeAll();
  showHomeView();
  if (location.hash !== '#' + section) location.hash = '#' + section;
  requestAnimationFrame(() => $(section)?.scrollIntoView({behavior: 'smooth', block: 'start'}));
}

function renderRoute() {
  const hash = location.hash;
  const finalizar = hash.match(/^#\/finalizar(?:\/([\w-]+))?\/?$/);
  $('checkoutPage').hidden = !finalizar;
  if (finalizar) {
    closeAll();
    $('inicio').hidden = $('productPage').hidden = true;
    document.body.dataset.view = 'checkout';
    document.title = 'Finalizar compra | Quartzo Studio';
    window.scrollTo({top: 0, behavior: 'instant'});
    renderCheckout(finalizar[1]);
    return;
  }
  if (hash.startsWith('#/produto')) {
    const match = hash.match(/^#\/produto\/(\d+)(?:\/[^/?#]+)?\/?$/);
    const p = match && products.find(p => p.id === Number(match[1]));
    closeAll();
    $('inicio').hidden = true;
    $('productPage').hidden = false;
    document.body.dataset.view = 'product';
    if (!p) {
      selected = null;
      $('productPage').dataset.productId = '';
      $('productPage').innerHTML = `<div class="pdp-not-found"><h1>Produto não encontrado</h1><p>Escolha outro item no catálogo da Quartzo.</p><a class="btn primary" href="#catalogo">Voltar ao catálogo ${I('arrow')}</a></div>`;
      document.title = 'Produto não encontrado | Quartzo Studio';
    } else {
      if ($('productPage').dataset.productId !== String(p.id)) renderProductPage(p);
      document.title = p.name + ' | Quartzo Studio';
    }
    window.scrollTo({top: 0, behavior: 'instant'});
    return;
  }
  showHomeView();
  const destination = hash === '#catalogo' || hash === '#servicos' ? hash.slice(1) : 'inicio';
  if (hash) requestAnimationFrame(() => $(destination)?.scrollIntoView({block: 'start'}));
}

const productFonts = [
  {value: 'Georgia', name: 'Clássica', sample: 'Aa'},
  {value: 'cursive', name: 'Manuscrita', sample: 'Aa'},
  {value: 'Arial', name: 'Moderna', sample: 'Aa'},
  {value: 'monospace', name: 'Type', sample: 'Aa'}
];
const productTextColors = [
  ['#171717', 'Preto'], ['#b0175b', 'Magenta'], ['#046d99', 'Azul'], ['#98651c', 'Dourado'], ['#ffffff', 'Branco']
];

function renderProductPage(p) {
  selected = p;
  chosenColor = p.colors[0] || '';
  detailQty = 1;
  $('productPage').dataset.productId = p.id;
  $('productPage').innerHTML = `
    <nav class="pdp-crumb" aria-label="Navegação do produto">
      <a class="pdp-back" href="#catalogo">${I('arrow').replace('<svg ', '<svg style="transform:rotate(180deg)" ')} Voltar à loja</a>
      <span aria-hidden="true">/</span><a href="#inicio">Início</a><span aria-hidden="true">/</span>
      <a href="#catalogo" onclick="setCategory(selected.cat)">${esc(p.cat)}</a><span aria-hidden="true">/</span>
      <span aria-current="page">${esc(p.name)}</span>
    </nav>
    <div class="pdp-layout">
      <div class="pdp-gallery">
        <div class="pdp-image">
          <img id="pdpPhoto" src="${assets[p.img]}" alt="${esc(p.name)} — foto de referência">
          <span class="pdp-photo-label">${I('box')} ${esc(p.cat)}</span>
          <button id="productFavorite" class="pdp-favorite icon-btn" onclick="toggleFavorite(${p.id})" aria-label="Favoritar ${esc(p.name)}">${I('heart')}</button>
          <div id="previewName" class="pdp-preview" hidden></div>
        </div>
        ${p.photos ? `<div class="pdp-thumbs" role="group" aria-label="Fotos do produto">${p.photos.map((src, i) => `<button class="pdp-thumb ${i ? '' : 'is-selected'}" aria-label="Foto ${i + 1} de ${p.photos.length}" aria-pressed="${!i}" onclick="choosePhoto(${i})"><img src="${src}" alt="" loading="lazy"></button>`).join('')}</div>` : !p.colors.length ? '' : `<div class="pdp-gallery-caption"><span id="galleryColorDot" class="swatch" style="--c:${chosenColor}"></span><span>Cor escolhida: <b id="gallerySelectedColor">${colors[chosenColor] || chosenColor}</b></span><span class="pdp-image-count">1 foto</span></div>
        <p class="pdp-gallery-note">Foto de referência. A cor escolhida será registrada no pedido.</p>`}
        <div class="pdp-gallery-meta">
          <div class="pdp-meta-item">${I('palette')}<span><b>Do seu jeito</b>Cores e personalização</span></div>
          <div class="pdp-meta-item">${I('box')}<span><b>Feito com cuidado</b>Produção da Quartzo</span></div>
          <div class="pdp-meta-item">${I('message')}<span><b>Atendimento direto</b>Converse com a equipe</span></div>
        </div>
      </div>
      <div class="pdp-info">
        <div class="pdp-kicker"><span>${esc(p.cat)}</span>${p.tag ? `<span>${esc(p.tag)}</span>` : ''}</div>
        <h1 class="pdp-title">${esc(p.name)}</h1>
        <p class="pdp-description">${esc(p.desc)}</p>
        <div class="pdp-price">${p.discount ? `<s class="pdp-price-old">${money(p.oldPrice)}</s>` : ''}<span class="pdp-price-value">${money(p.price)}</span>${p.discount ? `<span class="pdp-price-off">-${p.discount}%</span>` : ''}<span class="pdp-price-note">Valor inicial por ${p.unit || 'unidade'}</span></div>
        <div class="pdp-availability">${I('check')} ${p.stock}</div>
        ${p.colors.length ? `<div class="pdp-option-heading">COR DO PRODUTO <b id="colorName">${colors[chosenColor] || chosenColor}</b></div>
        <div id="detailColors" class="pdp-color-options" role="group" aria-label="Cor do produto">${p.colors.map(c => productColorButton(c)).join('')}</div>` : ''}
        ${(p.customizable ?? p.colors.length > 0) ? `<section class="pdp-customize" aria-labelledby="customizeTitle">
          <div class="pdp-customize-heading"><span class="pdp-customize-icon">${I('spark')}</span><div><h2 id="customizeTitle">Personalize do seu jeito</h2><p class="pdp-customize-subtitle">Adicione um nome ou uma frase. É opcional.</p></div></div>
          <label class="field" for="customName">Nome ou frase
            <span class="pdp-name-row"><input id="customName" maxlength="45" placeholder="Digite seu nome ou uma frase" oninput="previewText()" aria-describedby="customTextHelp"></span>
          </label>
          <span id="customCount" class="pdp-text-count">0/45 caracteres</span>
          <div class="pdp-text-controls">
            <div><div class="pdp-option-heading">COR DO TEXTO</div><input id="textColor" type="hidden" value="#171717"><div id="textColorChoices" class="pdp-text-swatches" role="group" aria-label="Cor do texto">${productTextColors.map(([c, name]) => `<button class="pdp-text-swatch ${c === '#171717' ? 'is-selected' : ''}" style="--c:${c}" data-text-color="${c}" aria-label="Texto ${name.toLowerCase()}" aria-pressed="${c === '#171717'}" title="${name}" onclick="chooseTextColor('${c}')"></button>`).join('')}</div></div>
            <div><div class="pdp-option-heading">ESTILO DA LETRA</div><input id="fontStyle" type="hidden" value="Georgia"><div id="fontChoices" class="pdp-font-options" role="group" aria-label="Estilo da letra">${productFonts.map(f => `<button class="pdp-font-btn ${f.value === 'Georgia' ? 'is-selected' : ''}" data-font="${f.value}" style="font-family:${f.value}" aria-label="Fonte ${f.name.toLowerCase()}" title="${f.name}" aria-pressed="${f.value === 'Georgia'}" onclick="chooseFont('${f.value}')">${f.sample}</button>`).join('')}</div></div>
          </div>
          <p id="customTextHelp" class="pdp-preview-help">Veja o texto na imagem. A posição, o acabamento e o valor final são confirmados no atendimento.</p>
        </section>` : ''}

        <details class="pdp-extra"><summary>${p.variants ? 'Escolher outro personagem ou adicionar observações' : 'Adicionar arte ou observações'}</summary>${p.variants ? `<p class="pdp-preview-help">Personagens no Mercado Livre: ${esc(p.variants)}. Escreva nas observações o que prefere; a disponibilidade e o valor são confirmados no atendimento.</p>` : ''}
          <label class="field">Arquivo de referência<input id="customFile" type="file" accept="image/*,.pdf,.stl,.obj,.3mf" onchange="productFileChanged()"><span id="productFileState" class="pdp-file-state">Selecione uma referência e anexe o arquivo na conversa pelo WhatsApp.</span></label>
          <label class="field">Observações<textarea id="customNote" maxlength="1000" placeholder="Tamanho, acabamento ou outros detalhes do seu pedido..."></textarea></label>
        </details>
        <div class="pdp-buy-row">
          <div class="pdp-quantity" role="group" aria-label="Quantidade"><button id="detailMinus" onclick="adjustDetail(-1)" aria-label="Diminuir quantidade" disabled>−</button><output id="detailQty" aria-live="polite">1</output><button id="detailPlus" onclick="adjustDetail(1)" aria-label="Aumentar quantidade">+</button></div>
          <div class="pdp-total"><span>Subtotal estimado</span><output id="pdpLineTotal" class="pdp-total-value">${money(p.price)}</output></div>
        </div>
        ${cupomBox('pdp')}
        <div data-cupom-total="pdp">${cupomTotalHTML('pdp')}</div>
        <button class="btn comprar full so-simulacao" onclick="comprarAgora()">${I('card')} Comprar agora</button>
        <button class="btn primary full pdp-buy-button" onclick="addToCart()">${I('bag')} Adicionar ao carrinho</button>
        <button class="btn wa-soft pdp-whatsapp" onclick="productWhatsApp()">${I('whats')} Consultar pelo WhatsApp</button>
        ${mlButton(p)}
        <div class="pdp-summary">
          <div class="pdp-summary-item">${I('box')}<span><b>Produção e entrega</b>Prazo e frete confirmados no atendimento.</span></div>
          <div class="pdp-summary-item">${I('shield')}<span><b>Pedido acompanhado</b>Revise os detalhes com nossa equipe.</span></div>
        </div>
      </div>
    </div>

    <section class="pdp-info-tabs" aria-label="Informações do produto">
      <div class="pdp-tab-list" role="tablist" aria-label="Detalhes e produção">
        <button class="pdp-tab is-active" id="infoTabDetails" role="tab" aria-selected="true" aria-controls="infoPanelDetails" onclick="productInfoTab('Details')" onkeydown="productTabKey(event)">Detalhes do produto</button>
        <button class="pdp-tab" id="infoTabCustom" role="tab" aria-selected="false" aria-controls="infoPanelCustom" tabindex="-1" onclick="productInfoTab('Custom')" onkeydown="productTabKey(event)">Personalização</button>
        <button class="pdp-tab" id="infoTabDelivery" role="tab" aria-selected="false" aria-controls="infoPanelDelivery" tabindex="-1" onclick="productInfoTab('Delivery')" onkeydown="productTabKey(event)">Produção e entrega</button>
      </div>
      <div class="pdp-tab-panel" id="infoPanelDetails" role="tabpanel" aria-labelledby="infoTabDetails" tabindex="0"><h3>Sobre este produto</h3><p>${esc(p.desc)}</p>${p.spec ? `<p>Medidas aproximadas: ${esc(p.spec)}</p>` : ''}<dl class="pdp-details-grid"><div><dt>Categoria</dt><dd>${p.cat}</dd></div><div><dt>Disponibilidade</dt><dd>${p.stock}</dd></div>${p.colors.length ? `<div><dt>Cor escolhida</dt><dd id="specColor">${colors[chosenColor] || chosenColor}</dd></div>` : ''}<div><dt>Código do produto</dt><dd>QT-${String(p.id).padStart(3, '0')}</dd></div></dl></div>
      <div class="pdp-tab-panel" id="infoPanelCustom" role="tabpanel" aria-labelledby="infoTabCustom" tabindex="0" hidden><h3>Uma peça com a sua identidade</h3><p>Escolha a cor do produto e, se desejar, adicione um nome, frase ou arte. As escolhas de texto e estilo acompanham o item no carrinho e na mensagem para a equipe.</p><p>Envie a arte de referência pelo WhatsApp para confirmar a aplicação, as dimensões, o acabamento e o valor final antes da produção.</p></div>
      <div class="pdp-tab-panel" id="infoPanelDelivery" role="tabpanel" aria-labelledby="infoTabDelivery" tabindex="0" hidden><h3>Vamos combinar os detalhes</h3><p>Disponibilidade deste item: <b>${p.stock}</b>. O prazo depende da quantidade e da personalização escolhidas. Ao encaminhar o pedido, confirme com a equipe as opções de entrega ou retirada e o frete.</p><p>${p.ml ? 'Valor do anúncio no Mercado Livre em 02/12/2026. Frete e condições de lá podem ser diferentes.' : 'Os valores deste catálogo são demonstrativos.'}</p></div>
    </section>
    <section class="pdp-related"><div class="section-head"><div><div class="eyebrow">Continue explorando</div><h2>Você também pode gostar</h2></div><a href="#catalogo">Ver catálogo ${I('arrow')}</a></div><div id="relatedProducts" class="pdp-related-grid"></div></section>
  `;
  renderRelatedProducts();
  updateProductFavorite();
}

function productColorButton(c) {
  return `<button class="pdp-color-card ${c === chosenColor ? 'is-selected' : ''}" data-product-color="${c}" aria-pressed="${c === chosenColor}" aria-label="Cor ${colors[c] || c}" onclick="chooseColor('${c}')"><span class="pdp-color-sample" style="--c:${c}"></span><span class="pdp-color-label">${colors[c] || c}</span><span class="pdp-selected-mark" aria-hidden="true">${I('check')}</span></button>`;
}

function choosePhoto(i) {
  $('pdpPhoto').src = selected.photos[i];
  document.querySelectorAll('.pdp-thumb').forEach((button, n) => {
    button.classList.toggle('is-selected', n === i);
    button.setAttribute('aria-pressed', String(n === i));
  });
}

function chooseColor(c) {
  if (!selected?.colors.includes(c)) return;
  chosenColor = c;
  ['colorName', 'gallerySelectedColor', 'specColor'].forEach(id => { if ($(id)) $(id).textContent = colors[c] || c; });
  $('galleryColorDot')?.style.setProperty('--c', c);
  document.querySelectorAll('[data-product-color]').forEach(button => {
    const active = button.dataset.productColor === c;
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function chooseTextColor(c) {
  if (!productTextColors.some(([value]) => value === c)) return;
  $('textColor').value = c;
  document.querySelectorAll('[data-text-color]').forEach(button => {
    const active = button.dataset.textColor === c;
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
  previewText();
}

function chooseFont(font) {
  if (!productFonts.some(f => f.value === font)) return;
  $('fontStyle').value = font;
  document.querySelectorAll('[data-font]').forEach(button => {
    const active = button.dataset.font === font;
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
  previewText();
}

function previewText() {
  if (!$('customName')) return;
  const value = $('customName').value;
  const preview = $('previewName');
  preview.textContent = value;
  preview.hidden = !value.trim();
  preview.style.fontFamily = $('fontStyle').value;
  preview.style.color = $('textColor').value;
  preview.style.background = $('textColor').value === '#ffffff' ? '#171717ee' : '#fffffff0';
  $('customCount').textContent = value.length + '/45 caracteres';
}

function productFileChanged() {
  const file = $('customFile').files[0];
  $('productFileState').textContent = file ? 'Selecionado: ' + file.name + '. Anexe este arquivo na conversa pelo WhatsApp.' : 'Selecione uma referência e anexe o arquivo na conversa pelo WhatsApp.';
}

function adjustDetail(change) {
  detailQty = Math.max(1, Math.min(99, detailQty + change));
  $('detailQty').textContent = detailQty;
  $('detailMinus').disabled = detailQty <= 1;
  $('detailPlus').disabled = detailQty >= 99;
  $('pdpLineTotal').textContent = money(selected.price * detailQty);
  renderCupom();
}

function itemData() {
  return {id: selected.id, color: chosenColor, qty: detailQty, name: $('customName')?.value.trim() || '', note: $('customNote').value.trim(), file: $('customFile').files[0]?.name || '', font: $('fontStyle')?.value || '', textColor: $('textColor')?.value || ''};
}

function cartEntryKey(item) {
  return JSON.stringify([item.id, item.color, item.name || '', item.note || '', item.file || '', item.font || '', item.textColor || '']);
}

function addToCart() {
  if (!selected) return;
  const item = itemData();
  cart = read('cart', cart);
  const existing = cart.find(x => cartEntryKey(x) === cartEntryKey(item));
  if (existing) existing.qty += item.qty;
  else cart.push(item);
  save('cart', cart);
  updateCount();
  toast('Produto adicionado ao carrinho!');
  openCart();
}

function renderRelatedProducts() {
  if (!selected || !$('relatedProducts')) return;
  const same = products.filter(p => p.id !== selected.id && p.cat === selected.cat);
  const other = products.filter(p => p.id !== selected.id && p.cat !== selected.cat);
  $('relatedProducts').innerHTML = [...same, ...other].slice(0, 4).map(productCard).join('');
}

function updateProductFavorite() {
  if (!selected || !$('productFavorite')) return;
  const active = favorites.includes(selected.id);
  $('productFavorite').classList.toggle('saved', active);
  $('productFavorite').setAttribute('aria-pressed', String(active));
  $('productFavorite').title = active ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
}

function productInfoTab(name) {
  ['Details', 'Custom', 'Delivery'].forEach(id => {
    const active = id === name;
    $('infoTab' + id).classList.toggle('is-active', active);
    $('infoTab' + id).setAttribute('aria-selected', String(active));
    $('infoTab' + id).tabIndex = active ? 0 : -1;
    $('infoPanel' + id).hidden = !active;
  });
}

function productTabKey(event) {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  event.preventDefault();
  const tabs = ['Details', 'Custom', 'Delivery'];
  const current = tabs.indexOf(event.target.id.replace('infoTab', ''));
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (current + (event.key === 'ArrowRight' ? 1 : -1) + 3) % 3;
  productInfoTab(tabs[index]);
  $('infoTab' + tabs[index]).focus();
}

function syncSharedState() {
  const nextCart = read('cart', cart).filter(x => products.some(p => p.id === x.id));
  const nextAccount = read('account', null);
  // Entrou ou saiu da conta em outra aba: recarrega para a página inteira acompanhar.
  if ((nextAccount?.email || '') !== (account?.email || '')) { location.reload(); return; }
  const before = favorites;
  loadFavorites();
  const nextTheme = read('theme', theme);
  if (JSON.stringify(nextCart) !== JSON.stringify(cart)) {
    cart = nextCart;
    updateCount();
    if ($('drawer').classList.contains('open')) renderCart();
  }
  if (JSON.stringify(before) !== JSON.stringify(favorites)) {
    renderProducts();
    renderRelatedProducts();
    updateProductFavorite();
  }
  if (JSON.stringify(nextAccount) !== JSON.stringify(account)) {
    account = nextAccount;
    updateAccount();
  }
  if (nextTheme !== theme && ['light', 'dark'].includes(nextTheme)) {
    theme = nextTheme;
    applyTheme();
  }
}

window.addEventListener('hashchange', renderRoute);
window.addEventListener('storage', event => {
  if (!event.key || event.key.startsWith('quartzo-')) syncSharedState();
});
window.addEventListener('focus', syncSharedState);
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncSharedState(); });

function updateCount(){$('cartCount').textContent=cart.reduce((a,x)=>a+x.qty,0)}function openCart() {
  cart = read('cart', cart);
  $('modal').style.display = 'none';
  $('overlay').classList.add('open');
  $('drawer').classList.add('open');
  document.body.style.overflow = 'hidden';
  renderCart();
}
function renderCart(){let count=cart.reduce((a,x)=>a+x.qty,0);$('drawerCount').textContent=`(${count})`;$('cartItems').innerHTML=cart.length?cart.map((x,i)=>{let p=products.find(p=>p.id===x.id);return `<div class="cart-item"><img src="${assets[p.img]}" alt=""><div style="flex:1"><h4>${esc(p.name)}</h4><p>${[colors[x.color]||x.color,x.name,x.file].filter(Boolean).map(esc).join(' · ')}</p><div class="qty"><button onclick="changeCart(${i},-1)">−</button>${x.qty}<button onclick="changeCart(${i},1)">+</button></div> <button class="remove" onclick="removeCart(${i})">Remover</button></div><b>${money(p.price*x.qty)}</b></div>`}).join(''):`<div class="empty">${I('bag')}<h3 style="margin-top:15px">Seu carrinho está vazio</h3><p>Explore nosso catálogo para começar.</p></div>`;let total=cart.reduce((a,x)=>a+products.find(p=>p.id===x.id).price*x.qty,0);$('cartFooter').innerHTML=cart.length?`${cupomBox('cart')}<div class="total"><span>Subtotal estimado</span><span>${money(total)}</span></div><div data-cupom-total="cart">${cupomTotalHTML('cart')}</div><p class="muted" style="font-size:11px;margin-bottom:14px">Frete, prazo e personalização serão confirmados no atendimento.</p><button class="btn comprar full so-simulacao" style="margin-bottom:8px" onclick="openCheckout()">${I('card')} Comprar pelo site</button><button class="btn wa-btn full" onclick="checkout()">${I('whats')} Finalizar pelo WhatsApp</button><button class="btn outline full" style="margin-top:8px" onclick="closeAll()">Continuar comprando</button>`:`<button class="btn primary full" onclick="closeAll();scrollCatalog()">Explorar produtos</button>`;updateCount()}function changeCart(index, change) {
  const current = cart[index];
  if (!current) return;
  const key = cartEntryKey(current);
  cart = read('cart', cart);
  const item = cart.find(x => cartEntryKey(x) === key);
  if (item) { item.qty = Math.max(1, item.qty + change); save('cart', cart); }
  renderCart();
}
function removeCart(index) {
  const current = cart[index];
  if (!current) return;
  const key = cartEntryKey(current);
  cart = read('cart', cart).filter(x => cartEntryKey(x) !== key);
  save('cart', cart);
  renderCart();
}
function describeItem(x){let p=products.find(p=>p.id===x.id);return `${x.qty}x ${p.name}${x.color?' — '+(colors[x.color]||x.color):''} — ${money(p.price*x.qty)}${x.name?' | Texto: '+x.name:''}${x.name?' | Fonte: '+x.font+' | Cor do texto: '+x.textColor:''}${x.note?' | Obs: '+x.note:''}${x.file?' | Arquivo a anexar: '+x.file:''}`}function checkout() {
  if (staffBlocked()) return;
  cart = read('cart', cart);
  if (!cart.length) { openCart(); return; }
  const total = cart.reduce((sum, item) => sum + products.find(p => p.id === item.id).price * item.qty, 0);
  openWhatsApp('Olá, Quartzo! Gostaria de confirmar este pedido:\n\n' + cart.map(describeItem).join('\n') + '\n\nSubtotal estimado: ' + money(total) + cupomMensagem(total) + (account ? '\nCliente: ' + account.name : ''));
  // Cliente logado recebe o resumo por e-mail quando abre a conversa (sendWhatsApp).
  if (account) pendingOrder = {codigo: 'WEB-' + String(Date.now()).slice(-6), data: new Date().toISOString(), desconto: cupomDesconto(total), cupomCodigo: cupomValido(total)?.code || '', cupom: cupomValido(total) ? cupomValido(total).code + (cupomValido(total).kind === 'free_shipping' ? ' (frete grátis)' : '') : '', itens: cart.map(item => {
    const p = products.find(p => p.id === item.id);
    return {id: p.id, item, nome: p.name, qtd: item.qty, preco: p.price, detalhe: [colors[item.color] || item.color, item.name].filter(Boolean).join(' · ')};
  })};
}
let pendingOrder = null;
function sendOrderEmail() {
  const pedido = pendingOrder;
  pendingOrder = null;
  if (!pedido) return;
  window.QuartzoConta?.enviarPedido(pedido).then(({email, code}) => {
    if (code) {
      $('waMessage')?.closest('label').insertAdjacentHTML('beforebegin', `<div class="notice notice-strong">Pedido ${esc(code)} registrado na sua conta.</div>`);
      save('cart', cart = []);
      updateCount();
    }
    if (email) $('waMessage')?.closest('label').insertAdjacentHTML('beforebegin', `<div class="notice notice-strong">Enviamos o resumo do pedido para ${esc(email)}.</div>`);
  }).catch(e => toast('O pedido não foi registrado: ' + e.message));
}
function productWhatsApp(){openWhatsApp('Olá, Quartzo! Gostaria de saber mais sobre:\n'+describeItem(itemData())+cupomMensagem(selected.price*detailQty))}function openWhatsApp(msg=LOJA.mensagem,note=''){pendingOrder=null;modal(`<div class="wa-head"><span class="wa-icon">${I('whats')}</span><div><h2>Conversar pelo WhatsApp</h2><p>Revise a mensagem e continue para o atendimento.</p></div></div>${note?`<div class="notice notice-strong">${esc(note)}</div>`:''}<input id="waNumber" type="hidden" value="${esc(LOJA.whatsapp)}"><label class="field wa-field">Sua mensagem<textarea id="waMessage" rows="6">${esc(msg)}</textarea></label><button class="btn wa-btn full" onclick="sendWhatsApp()">${I('whats')} Abrir WhatsApp</button><button class="btn outline full" style="margin-top:8px" onclick="copyMessage()">${I('copy')} Copiar mensagem</button>`)}function sendWhatsApp(){sendOrderEmail();let n=$('waNumber').value.replace(/\D/g,'');if(n.length<10){copyMessage();window.open('https://ig.me/m/'+LOJA.instagram,'_blank','noopener,noreferrer');toast('Mensagem copiada: cole no Direct do Instagram.');return}if(n.length===10||n.length===11)n='55'+n;window.open('https://wa.me/'+n+'?text='+encodeURIComponent($('waMessage').value),'_blank','noopener,noreferrer')}async function copyMessage(){try{await navigator.clipboard.writeText($('waMessage').value);toast('Mensagem copiada.')}catch{$('waMessage').select();document.execCommand('copy');toast('Mensagem copiada.')}}function updateAccount(){$('welcome').textContent=account?'Olá, '+account.name.split(' ')[0]+'!':'Olá, bem-vindo!';$('accountLabel').textContent=account?(account.staff?'Painel da loja':'Minha conta'):'Entrar ou criar conta'}function openAccount(){if(account){location.href=account.staff?'/admin/':'/conta/';return;modal(`<h2>Minha conta</h2><div class="account-head">${account.avatar?`<img src="${esc(account.avatar)}" alt="" referrerpolicy="no-referrer">`:''}<div><b>${esc(account.name)}</b><small>${esc(account.email)}</small></div></div><button class="btn outline full" style="margin-top:18px" onclick="closeAll();showFavorites()">${I('heart')} Meus favoritos</button><button class="btn outline full" style="margin-top:9px" onclick="openCart()">${I('bag')} Meu carrinho</button><button class="btn primary full" style="margin-top:15px" onclick="sairDaConta()">Sair</button>`);return}location.href='/entrar/?voltar='+encodeURIComponent(location.hash.startsWith('#/produto')?'/'+location.hash:'/#inicio')}function entrarComGoogle(voltar){const c=window.QuartzoConta;if(!c||!c.configured){toast('Login com Google ainda não ativado.');return}c.entrar(voltar).catch(e=>toast('Não foi possível entrar: '+e.message))}function sairDaConta(){const c=window.QuartzoConta;const fim=()=>{setContaQuartzo(null);closeAll();toast('Você saiu da conta.')};c&&c.configured?c.sair().then(fim,fim):fim()}function setContaQuartzo(a){account=a;save('account',a);updateAccount();loadFavorites();renderProducts();renderRelatedProducts();updateProductFavorite();carregarCupons();if(location.hash.startsWith('#/finalizar'))renderRoute()}function openInfo(t){let info={'Como comprar':'Escolha o produto, selecione a cor e personalize se desejar. Adicione ao carrinho e encaminhe o pedido pelo WhatsApp para confirmar preço, prazo e pagamento.','Produção e entrega':'Os itens podem estar disponíveis para pronta entrega ou sob encomenda. Prazos, disponibilidade, retirada e envio devem ser combinados no atendimento.','Privacidade':'Este mock não utiliza servidor. Preferências, perfil fictício, favoritos e carrinho ficam no armazenamento local do navegador. O WhatsApp é aberto apenas por sua ação.'};modal(`<h2>${esc(t)}</h2><p>${info[t]}</p><button class="btn primary full" style="margin-top:20px" onclick="closeAll()">Entendi</button>`)}function toggleChat(v){let open=v??!$('chat').classList.contains('open');$('chat').classList.toggle('open',open);if(open)$('chatInput').focus()}function chatSend(text){text=text.trim();if(!text)return;let m=$('messages');m.insertAdjacentHTML('beforeend',`<div class="msg user">${esc(text)}</div>`);$('chatInput').value='';let q=normalize(text),answer='',action='';if(/orcamento|projeto|arquivo|stl/.test(q)){answer='Para um orçamento, informe o tipo de serviço, quantidade, dimensões e prazo. Se tiver uma arte ou arquivo 3D, poderá anexar na conversa com a equipe.';action='<button class="btn outline" style="margin-top:8px;padding:7px 10px;min-height:0" onclick="openQuote()">Solicitar orçamento</button>'}else if(/3d|filamento|impressao/.test(q)){answer='Temos peças decorativas, chaveiros e itens em impressão 3D. Você pode escolher as cores disponíveis e pedir um projeto sob medida.';action='<button class="btn outline" style="margin-top:8px;padding:7px 10px;min-height:0" onclick="setCategory(\'Impressão 3D\')">Ver impressão 3D</button>'}else if(/personaliz|cor|nome|presente/.test(q)){answer='Abra um produto, selecione a cor e preencha o campo de personalização com seu nome, frase ou observações. A equipe confirma a viabilidade e o valor final.';action='<button class="btn outline" style="margin-top:8px;padding:7px 10px;min-height:0" onclick="setCategory(\'Personalizados\')">Ver personalizados</button>'}else if(/prazo|frete|entrega|pagamento/.test(q)){answer='Prazo, frete e pagamento são confirmados com a equipe pelo WhatsApp. Os produtos de pronta entrega estão identificados no catálogo.';action='<button class="btn outline" style="margin-top:8px;padding:7px 10px;min-height:0" onclick="openWhatsApp()">Falar com a equipe</button>'}else if(/preco|valor|quanto|barato/.test(q)){answer='Os valores iniciais aparecem em cada produto. Você pode ordenar pelo menor preço ou usar o filtro de faixa de preço.';action='<button class="btn outline" style="margin-top:8px;padding:7px 10px;min-height:0" onclick="setCategory(\'Todos\');$(\'sort\').value=\'low\';renderProducts()">Ver menores preços</button>'}else{answer='Posso orientar sobre impressão 3D, personalização, produtos gráficos, preços e orçamentos. Para uma resposta específica, fale com a equipe da Quartzo.';action='<button class="btn outline" style="margin-top:8px;padding:7px 10px;min-height:0" onclick="openWhatsApp()">Atendimento humano</button>'}m.insertAdjacentHTML('beforeend',`<div class="msg">${esc(answer)}${action}</div>`);m.scrollTop=m.scrollHeight}// Carrinho salvo com produto que saiu do catálogo
cart=cart.filter(x=>products.some(p=>p.id===x.id));save('cart',cart);loadFavorites();
applyTheme();updateAccount();updateCount();renderProducts();renderRoute();

// ---------- Dados da loja vindos do painel (Configurações) ----------
function mostrarDadosLoja() {
  const c = CONFIG;
  if (!c.storeName) return; // nada salvo no painel: fica o texto da página
  const raiz = document.documentElement.classList;
  raiz.toggle('sem-whats', c.showWhatsApp === false);
  raiz.toggle('sem-insta', c.showInstagram === false);
  if (c.tagline || c.description) $('footerDesc').textContent = [c.tagline, c.description].filter(Boolean).join(' ');
  $('footerInsta').href = 'https://www.instagram.com/' + LOJA.instagram + '/';
  $('footerInsta').textContent = '@' + LOJA.instagram;
  $('footerNome').textContent = '© 2026 ' + c.storeName;
  const rua = [c.street, c.number].filter(Boolean).join(', '), endereco = [rua, c.complement, c.district, [c.city, c.state].filter(Boolean).join('/')].filter(Boolean).join(' · ');
  const mapa = c.mapUrl || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(endereco);
  const abertos = (c.hours || []).filter(h => h.enabled), grupos = [];
  abertos.forEach(h => {
    const ultimo = grupos.at(-1), n = c.hours.indexOf(h);
    if (ultimo && ultimo.fim === n - 1 && ultimo.hora === h.open + '–' + h.close) ultimo.fim = n;
    else grupos.push({ini: n, fim: n, hora: h.open + '–' + h.close});
  });
  const dia = n => c.hours[n].day.replace('-feira', '');
  $('footerLoja').innerHTML = [
    c.email && `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`,
    c.showAddress && c.street && c.city && `<a href="${esc(mapa)}" target="_blank" rel="noopener">${esc(endereco)}</a>`,
    grupos.length && `<p>${grupos.map(g => esc(g.ini === g.fim ? dia(g.ini) : dia(g.ini) + ' a ' + dia(g.fim).toLowerCase()) + ': ' + esc(g.hora)).join('<br>')}</p>`,
  ].filter(Boolean).join('');
}
mostrarDadosLoja();
