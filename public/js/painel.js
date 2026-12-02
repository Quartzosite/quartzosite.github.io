// Código da página (veio de docs/mocks).
const assets={"logo":"/img/marca/simbolo.webp","tree":"/img/tree.webp","kit":"/img/kit.webp","surprise":"/img/surprise.webp","tray":"/img/tray.webp","candy":"/img/candy.webp","brown":"/img/brown.webp","black":"/img/black.webp","cookie":"/img/cookie.webp","snow":"/img/snow.webp","key":"/img/key.webp","fidget":"/img/fidget.webp","santa":"/img/santa.webp","penguin":"/img/penguin.webp","sign":"/img/sign.webp","printer":"/img/printer.webp","filament":"/img/filament.webp","cat":"/img/cat.webp","mug":"/img/mug.webp","notebook":"/img/notebook.webp","crystal":"/img/crystal.webp","shirt":"/img/shirt.webp","pack":"/img/pack.webp","bag":"/img/bag.webp","cards":"/img/cards.webp","stamp":"/img/stamp.webp","banner":"/img/banner.webp","plot":"/img/plot.webp","heroPrint":"/img/heroPrint.webp","hero3d":"/img/hero3d.webp"};
const STORE_PRODUCTS=[...PRODUTOS_ML];
// Produtos de exemplo do mock, já removidos: saem também do que o painel salvou neste navegador.
const EXEMPLOS_REMOVIDOS={"1":"Árvore de Natal Tricô","2":"Caneca personalizada 325 ml","3":"Gato geométrico decorativo","4":"Cartões de visita premium","5":"Bandeja de doces Vila de Natal","6":"Chaveiro personalizado","7":"Camiseta personalizada","8":"Caderno personalizado","9":"Árvore surpresa","10":"Biscoito Tricô","11":"Boneco de Neve Tricô","12":"Bandeja decorativa","13":"Kit árvores de Natal","14":"Chaveiro cristal geométrico","15":"Fidget lápis sensorial","16":"Carimbo personalizado","17":"Banner personalizado","18":"Bolsa personalizada","19":"Papai Noel Tricô","20":"Pinguim Tricô"};
PRODUTOS_ML.forEach(p=>{assets[p.img]=p.photos[0]});
const STORAGE_KEY = 'quartzo-admin-v1';
let state;
let ui = {route: 'visao-geral', theme: 'light', orderSearch: '', orderSort: 'priority', orderFilters: {status:'active',priority:'all',deadline:'all',payment:'all',category:'all',assignee:'all',delivery:'all',from:'',to:''}, selectedOrders: new Set(), orderPage: 1, orderPageSize: 10};
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = number => Number(number || 0).toLocaleString('pt-BR', {style:'currency',currency:'BRL'});
const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const uid = prefix => prefix + '_' + (globalThis.crypto?.randomUUID ? crypto.randomUUID().slice(0,8) : Date.now().toString(36) + Math.random().toString(36).slice(2,6));
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function dayISO(offset = 0) { const d = new Date(todayISO() + 'T12:00:00'); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function parsedDate(value) { return new Date(String(value).length === 10 ? value + 'T12:00:00' : value); }
function fmtDate(value) { if (!value) return 'Não definido'; const d=parsedDate(value); return isNaN(d) ? 'Não definido' : d.toLocaleDateString('pt-BR'); }
function fmtDateTime(value) { if (!value) return '—'; const d=parsedDate(value); return isNaN(d) ? '—' : d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
function initials(name) { return String(name || 'Q').split(' ').filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase(); }
function currentUser() { return state.users.find(user=>user.id===state.currentUserId) || state.users.find(user=>user.role==='admin'); }
function avatar(name) { const n=[...String(name||'')].reduce((s,c)=>s+c.charCodeAt(0),0)%6; return `<span class="avatar av${n}">${esc(initials(name))}</span>`; }
function productImage(product) { return product?.image || assets[product?.img] || assets.logo; }
function statusBadge(label, tone = 'neutral') { return `<span class="badge ${tone}">${esc(label)}</span>`; }
function emptyState(title, description, button = '') { return `<div class="empty-state"><span class="empty-cristal"><img src="${assets.logo}" alt=""></span><h3>${esc(title)}</h3><p>${esc(description)}</p>${button}</div>`; }
function attrChecked(value) { return value ? 'checked' : ''; }
function attrSelected(a,b) { return a===b ? 'selected' : ''; }

const ICONS = {
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  orders:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h6"/>',
  box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10M7 5l10 4"/>',
  filter:'<path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/>',
  users:'<path d="M3 21v-2a6 6 0 0 1 12 0v2m2-15a4 4 0 0 1 0 8m1 2a5 5 0 0 1 4 5"/><circle cx="9" cy="7" r="4"/>',
  settings:'<path d="m9 3-.7 2.4-2 .9L4 5.8l-2 3.4 1.7 1.8v2L2 14.8l2 3.4 2.3-.5 2 .9L9 21h4l.7-2.4 2-.9 2.3.5 2-3.4-1.7-1.8v-2L20 9.2l-2-3.4-2.3.5-2-.9L13 3Z"/><circle cx="11" cy="12" r="3"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m5 12 4 4 10-10"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',chevronLeft:'<path d="m15 5-7 7 7 7"/>',chevronRight:'<path d="m9 5 7 7-7 7"/>',arrowUp:'<path d="M12 20V4m-6 6 6-6 6 6"/>',arrowDown:'<path d="M12 4v16m-6-6 6 6 6-6"/>',
  edit:'<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',dots:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',moon:'<path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2"/>',flag:'<path d="M5 21V3m0 1h7l2 3h6l-2 7h-6l-2-3H5"/>',
  alert:'<path d="m12 3 10 18H2zM12 9v4m0 4h.01"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',phone:'<path d="m8 3-5 1c0 10 7 17 17 17l1-5-5-2-2 3c-3-1-6-4-7-7l3-2z"/>',
  message:'<path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-4.7A9 9 0 1 1 21 11.5Z"/><path d="M8 10h8m-8 4h5"/>',instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m21 15-6-6L3 21"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.7 1.7 0 0 1 1-3.3h2a4 4 0 0 0 4-4c0-4-4-7-9-7Z"/><circle cx="7.5" cy="10" r=".8"/><circle cx="11" cy="6.8" r=".8"/><circle cx="15.8" cy="8" r=".8"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',external:'<path d="M14 3h7v7m0-7L10 14M10 3H3v18h18v-7"/>',
  refresh:'<path d="M20 7a9 9 0 0 0-15-2L2 8m0-5v5h5m-3 9a9 9 0 0 0 15 2l3-3m0 5v-5h-5"/>',lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>',shield:'<path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-5"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  save:'<path d="M3 3h15l3 3v15H3V3Zm4 0v6h10V3M7 21v-8h10v8"/>',logout:'<path d="M9 4H3v16h6m4-13 5 5-5 5m-7-5h12"/>',spark:'<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Zm7-1v4m-2-2h4"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  bag:'<path d="M5 8h14l2 13H3L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',printer:'<path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1"/>',cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5M3 7l9 5v10M7 4.8l10 5.5"/>',tag:'<path d="M3 3h8l10 10-8 8L3 11V3Z"/><circle cx="7.5" cy="7.5" r="1"/>',file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',checkCircle:'<circle cx="12" cy="12" r="9"/><path d="m7 12 3 3 7-7"/>',link:'<path d="m10 13 4-4m-6 7-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 2 2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"/>'
};
function ic(name, size=20) { return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.box}</svg>`; }

let toastTimer, confirmCallback, returnFocus;
function toast(message, kind='success') { const el=$('toast'); el.innerHTML=ic(kind==='error'?'alert':'checkCircle',18)+`<span>${esc(message)}</span>`; el.className='toast show '+kind; clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),3600); }
function saveState(message='') { if(message)toast(message); updateShell(); publishProducts(); publishOrders(); return true; }
// Os produtos salvos aqui vão para a loja (por enquanto pelo servidor local de testes; só o administrador publica).
let publishedProducts='',publishQueue=Promise.resolve(),productsReady=false;
function publishProducts() {
  if(!window.QuartzoLocal||!productsReady||!pode('produtos')||JSON.stringify(state.products)===publishedProducts)return;
  publishedProducts=JSON.stringify(state.products);
  publishQueue=publishQueue.then(async()=>{
    for(const p of state.products)if(/^data:/.test(p.image||''))p.image=(await window.QuartzoLocal('produto-foto',{id:p.id,imagem:p.image})).url;
    publishedProducts=JSON.stringify(state.products);
    await window.QuartzoLocal('produtos-salvar',{produtos:state.products});
    if(Object.keys(state.settings.promos||{}).length)await publishPromos();
  }).catch(e=>{publishedProducts='';toast('Os produtos não foram para a loja: '+e.message,'error');});
}
// Pedidos: o que mudou aqui vai para o servidor (e para a conta do cliente).
let publishedOrders={},ordersReady=false;
function publishOrders() {
  if(!window.QuartzoLocal||!ordersReady)return;
  state.orders.forEach(o=>{
    const patch=pedidoParaServidor(o),key=JSON.stringify(patch);
    if(publishedOrders[o.id]===key&&!o.novos.length)return;
    publishedOrders[o.id]=key;
    const log=o.novos.splice(0);gravando++;
    window.QuartzoLocal('pedido-atualizar',{...patch,log}).catch(e=>toast('O pedido '+o.id+' não foi salvo: '+e.message,'error')).finally(async()=>{
      gravando--;ultimoPainel='';
      try{if(!gravando&&await carregarPainel()&&!editandoAgora())render();}catch{}
    });
  });
}
// Ao abrir: usa os produtos da loja e, na primeira vez, soma os que só existiam neste navegador.
async function syncProducts() {
  try {
    const {produtos}=await window.QuartzoLocal('produtos-listar');
    const isAd=p=>PRODUTOS_ML.some(m=>m.id===p.id);
    if(produtos){
      const merged=[...produtos];
      state.products.filter(p=>!isAd(p)).forEach(p=>{
        const same=produtos.find(x=>x.id===p.id);
        if(!same)merged.unshift(p);
        else if(same.createdAt!==p.createdAt&&!produtos.some(x=>x.sku===p.sku))merged.unshift({...p,id:Math.max(...merged.map(x=>x.id))+1});
      });
      state.products=merged;publishedProducts=JSON.stringify(produtos);
    }else{
      const key=list=>JSON.stringify(list.map(p=>[p.id,p.name,p.price,p.description,p.status,p.image,p.img,p.tag,p.category,p.availability]).sort((a,b)=>a[0]-b[0]));
      if(key(state.products)===key(getSeedProducts()))publishedProducts=JSON.stringify(state.products);
    }
    productsReady=true;saveState();publishQueue.then(()=>{if(publishedProducts)localStorage.setItem('quartzo-admin-importado','1');});
    if(!editandoAgora())render();
  } catch(e) { toast('Não foi possível ler os produtos da loja: '+e.message,'error'); }
}
function addActivity(text, kind='system') { window.QuartzoLocal?.('atividade',{text,kind}).catch(()=>{}); }
function updateShell() {
  if(!state) return;
  $('openOrderCount').textContent=state.orders.filter(isActiveOrder).length;
  const count=pendencias().length;
  document.querySelectorAll('.nav-count').forEach(el=>el.closest('.sidebar')&&setTimeout(()=>el.classList.toggle('tem',el.textContent!=='0')));
  $('newQuoteCount').textContent=state.quotes.filter(q=>q.status==='new').length;
  $('openTicketCount').textContent=state.tickets.filter(t=>t.status==='open').length;
  $('notificationCount').textContent=count;
  $('notificationCount').hidden=!count;
  $('profileInitials').textContent=initials(currentUser()?.name);
  $('profileName').textContent=currentUser()?.name||'Equipe Quartzo';
  $('storeDisplayName').textContent=getStoreName();
}
function openModal({title,subtitle='',body,footer='',size='md'}) {
  returnFocus=document.activeElement;
  closeDrawer(false);
  $('modalBox').className='modal-box '+size;
  $('modalTitle').textContent=title;
  $('modalSubtitle').textContent=subtitle;
  $('modalSubtitle').hidden=!subtitle;
  $('modalBody').innerHTML=body;
  $('modalFooter').innerHTML=footer;
  $('modalFooter').hidden=!footer;
  $('modalOverlay').hidden=false;
  document.body.classList.add('overlay-open');
  requestAnimationFrame(()=> { const target=$('modalBody').querySelector('[autofocus],input:not([type=hidden]),select,textarea,button')||$('modalClose'); target?.focus(); });
}
function closeModal(restore=true) { $('modalOverlay').hidden=true; $('modalBody').innerHTML=''; $('modalFooter').innerHTML=''; if($('drawerBackdrop').hidden)document.body.classList.remove('overlay-open'); if(restore&&returnFocus?.isConnected)returnFocus.focus(); }
function openDrawer({title,subtitle='',body,footer=''}) {
  returnFocus=document.activeElement;
  closeModal(false);
  $('drawerTitle').textContent=title; $('drawerSubtitle').textContent=subtitle;
  $('drawerBody').innerHTML=body; $('drawerFooter').innerHTML=footer;
  $('drawerFooter').hidden=!footer; $('drawerBackdrop').hidden=false;
  document.body.classList.add('overlay-open'); requestAnimationFrame(()=>$('drawerClose').focus());
}
function closeDrawer(restore=true) { $('drawerBackdrop').hidden=true; if($('modalOverlay').hidden)document.body.classList.remove('overlay-open'); if(restore&&returnFocus?.isConnected)returnFocus.focus(); }
function confirmAction({title,body,label='Confirmar',danger=false,onConfirm}) {
  confirmCallback=onConfirm;
  openModal({title,body:`<div class="confirmation-copy">${body}</div>`,size:'sm',footer:`<button class="btn secondary" onclick="closeModal()">Voltar</button><button class="btn ${danger?'danger':'primary'}" onclick="runConfirmation()">${esc(label)}</button>`});
}
function runConfirmation() { const callback=confirmCallback; confirmCallback=null; closeModal(); callback?.(); }
function setTheme(value) { ui.theme=value; document.documentElement.dataset.theme=value; $('themeButton').innerHTML=ic(value==='dark'?'sun':'moon')+`<span>${value==='dark'?'Tema claro':'Tema escuro'}</span>`; $('themeButton').setAttribute('aria-label',value==='dark'?'Ativar tema claro':'Ativar tema escuro'); try{localStorage.setItem('quartzo-admin-theme',value);}catch{} }
function toggleTheme() { setTheme(ui.theme==='dark'?'light':'dark'); }
function toggleSidebar(force) { const open=force??!document.body.classList.contains('sidebar-open'); document.body.classList.toggle('sidebar-open',open); $('sidebarVeil').hidden=!open; }
function go(route) { const next=String(route||'visao-geral').replace(/^#?\/?/,''); closeModal(false); closeDrawer(false); toggleSidebar(false); if(location.hash==='#/'+next){ui.route=next;render();window.scrollTo({top:0,behavior:'instant'});}else location.hash='#/'+next; }
function render() {
  const route=ui.route.split('/');
  let markup, title;
  if(!podeVer(route[0])){route[0]='visao-geral';}
  if(route[0]==='visao-geral'){markup=renderDashboard();title='Visão geral';}
  else if(route[0]==='pedidos'&&route[1]){markup=renderOrderDetail(route[1]);title='Detalhes da compra';}
  else if(route[0]==='pedidos'){markup=renderOrders();title='Compras';}
  else if(route[0]==='orcamentos'&&route[1]){markup=renderOrcamento(route[1]);title='Orçamento';}
  else if(route[0]==='orcamentos'){markup=renderOrcamentos();title='Orçamentos';}
  else if(route[0]==='suporte'){markup=renderSuporte(route[1]);title='Suporte';}
  else if(route[0]==='equipe'){markup=renderEquipe();title='Equipe';}
  else if(route[0]==='cupons'){markup=renderCupons();title='Cupons';}
  else if(route[0]==='produtos'&&route[1]){markup=renderProductEditor(route[1]);title=route[1]==='novo'?'Novo produto':'Editar produto';}
  else if(route[0]==='produtos'){markup=renderProductsAdmin();title='Produtos';}
  else if(route[0]==='filtros'){markup=renderCatalogFilters();title='Filtros do catálogo';}
  else if(route[0]==='usuarios'){markup=renderUsersAdmin();title='Usuários';}
  else if(route[0]==='configuracoes'){markup=renderSettings(route[1]||'geral');title='Configurações da loja';}
  else {markup=emptyState('Página não encontrada','Escolha uma das seções do painel.',`<button class="btn primary" onclick="go('visao-geral')">Ir para a visão geral</button>`);title='Página não encontrada';}
  fecharSeletor(false);
  $('page').innerHTML=markup;
  const titulo=$('page').querySelector('.page-heading > div'),icone=document.querySelector(`[data-nav="${route[0]}"] [data-icon]`)?.dataset.icon;
  if(titulo&&icone)titulo.insertAdjacentHTML('beforebegin',`<span class="ph-ic ph-${route[0]}">${ic(icone,24)}</span>`);
  $('pageTitle').textContent=title;
  document.title=title+' | Quartzo Admin';
  document.querySelectorAll('[data-nav]').forEach(el=>{const active=el.dataset.nav===route[0];el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  updateShell();
  if(route[0]==='suporte')afterSuporteRender();
  if(['configuracoes','usuarios'].includes(route[0])&&typeof afterSettingsRender==='function')afterSettingsRender();
}
function navigateFromHash() { ui.route=location.hash.replace(/^#\/?/,'')||'visao-geral'; render();window.scrollTo({top:0,behavior:'instant'}); }

function openAdminProfile() { const u=currentUser(); openModal({title:'Sua conta no painel',subtitle:suRole(u.role).label,body:`<div class="user-meta">${avatar(u.name)}<div><h3>${esc(u.name)}</h3><p class="muted">${esc(u.email)}</p></div></div><p class="help">${esc(suRole(u.role).description)}</p>`,footer:`<button class="btn secondary" onclick="closeModal()">Fechar</button>${ehAdmin()?`<button class="btn primary" onclick="openUserEditor('${esc(u.id)}')">Editar meus dados</button>`:''}`}); }
function openHelp() { openModal({title:'Como usar o painel',body:`<div class="help-sections"><h3>Comece pelas compras</h3><p>As compras feitas na loja entram sozinhas. Abra uma para mudar a etapa, o prazo, o pagamento e o código de rastreio: o cliente acompanha em Minha conta.</p><h3>Responda os clientes</h3><p>Os pedidos de orçamento e os chamados de suporte chegam nas próprias abas. A resposta do orçamento vai por e-mail; a do chamado aparece na conta do cliente.</p><h3>Cuide da loja</h3><p>Produtos, cupons, filtros, promoções e configurações valem na loja assim que você salva.</p></div>`,footer:`<button class="btn primary" onclick="closeModal()">Entendi</button>`}); }
function searchResultsHTML(query) {
  const q=normalize(query.trim()); if(!q)return '<p class="muted">Busque pelo número do pedido, nome do produto ou cliente.</p>';
  const orders=state.orders.filter(o=>normalize(o.id+' '+customerFor(o).name+' '+o.items.map(i=>i.productName).join(' ')).includes(q)).slice(0,5);
  const products=state.products.filter(p=>normalize(p.name+' '+p.sku).includes(q)).slice(0,4);
  const users=state.users.filter(u=>normalize(u.name+' '+u.email).includes(q)).slice(0,4);
  if(!orders.length&&!products.length&&!users.length)return emptyState('Nenhum resultado','Tente outro nome ou número.');
  return (orders.length?`<h4 class="search-group-title">Pedidos</h4>${orders.map(o=>`<button class="search-result" onclick="go('pedidos/${o.id}')">${ic('orders')}<span><b>${esc(o.id)}</b><small>${esc(customerFor(o).name)} · ${money(orderTotal(o))}</small></span>${ic('chevronRight',16)}</button>`).join('')}`:'')+(products.length?`<h4 class="search-group-title">Produtos</h4>${products.map(p=>`<button class="search-result" onclick="go('produtos/${p.id}')"><img class="product-thumb" src="${productImage(p)}" alt=""><span><b>${esc(p.name)}</b><small>${esc(p.sku)} · ${money(p.price)}</small></span>${ic('chevronRight',16)}</button>`).join('')}`:'')+(users.length?`<h4 class="search-group-title">Usuários</h4>${users.map(u=>`<button class="search-result" onclick="go('usuarios');openSearchedUser('${u.id}')">${avatar(u.name)}<span><b>${esc(u.name)}</b><small>${esc(u.email)}</small></span>${ic('chevronRight',16)}</button>`).join('')}`:'');
}
function openGlobalSearch(query='') { openModal({title:'Buscar no painel',body:`<div class="search-field">${ic('search')}<input id="modalGlobalSearch" autofocus value="${esc(query)}" placeholder="Pedido, produto ou cliente" oninput="$('globalResults').innerHTML=searchResultsHTML(this.value)"></div><div id="globalResults">${searchResultsHTML(query)}</div>`,size:'lg'}); }
function openSearchedUser(id) { requestAnimationFrame(()=>{if(typeof openUserDetails==='function')openUserDetails(id);else if(typeof openUserDetail==='function')openUserDetail(id);}); }
function downloadText(filename, content, type='text/plain;charset=utf-8') { const blob=new Blob([content],{type}); const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000); }

document.addEventListener('keydown', event=>{
  if(event.key==='Escape'){closeModal();closeDrawer();toggleSidebar(false);}
  if(event.key==='Tab'){
    const overlay=!$('modalOverlay').hidden?$('modalBox'):!$('drawerBackdrop').hidden?$('drawerPanel'):null;
    if(!overlay)return;
    const elements=[...overlay.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')].filter(el=>el.offsetParent!==null);
    if(!elements.length)return; const first=elements[0],last=elements.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
});
window.addEventListener('hashchange',()=>{if(state.me)navigateFromHash();});

// Catalog management: products, publication and customer-facing filter preview.
const CATALOG_STATUS = {active: ['Publicado', 'green'], draft: ['Rascunho', 'amber'], archived: ['Arquivado', 'neutral']};
const CATALOG_COLORS = {'#ffffff':'Branco','#171717':'Preto','#fff6e6':'Creme','#ffc8d9':'Rosa claro','#ff007a':'Magenta','#00c8ff':'Ciano','#ffd600':'Amarelo','#188a45':'Verde','#d73f50':'Vermelho','#f2eee5':'Off-white','#bc8d65':'Caramelo','#355840':'Verde escuro','#9d503a':'Marrom'};
let catalogView = {query:'',category:'',status:'all',sort:'name',page:1};
let catalogDraft = null, catalogDraftKey = '', catalogDraftDirty = false;

function getSeedProducts() {
  return STORE_PRODUCTS.map((p, index) => ({id:p.id,name:p.name,category:p.cat,description:p.desc,price:p.price,sku:'QT-'+String(p.id).padStart(3,'0'),status:'active',availability:p.stock==='Pronta entrega'?'ready':'made_to_order',stock:0,img:p.img,image:'',colors:[...p.colors],tag:p.tag,featured:index<4,customizable:!p.ml&&p.cat!=='Gráfica',leadDays:0,createdAt:'2026-12-02T12:00:00.000Z'}));
}
function catalogNormalize(value) { return String(value||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function catalogClone(value) { return JSON.parse(JSON.stringify(value)); }
function catalogArg(value) { return esc(JSON.stringify(value)); }
function catalogImage(product) {
  if (product.image && /^(data:image\/(png|jpeg|webp|gif);base64,|\/fotos-produtos\/)/i.test(product.image)) return product.image;
  return assets[product.img] || '';
}
function catalogImageMarkup(product, css='product-thumb') {
  const src=catalogImage(product);
  return src?`<img class="${css}" src="${src}" alt="${esc(product.name)}">`:`<span class="${css} catalog-image-empty">${ic('image')}</span>`;
}
function getProductCategories() {
  return [...new Set(['Gráfica','Impressão 3D','Personalizados','Papelaria',...(state?.products||[]).map(p=>p.category)].filter(Boolean))];
}
function getCatalogList() {
  const query=catalogNormalize(catalogView.query);
  let list=state.products.filter(p=>(catalogView.status==='all'||p.status===catalogView.status)&&(!catalogView.category||p.category===catalogView.category)&&(!query||catalogNormalize(p.name+' '+p.sku+' '+p.category).includes(query)));
  const sorts={name:(a,b)=>a.name.localeCompare(b.name,'pt-BR'),newest:(a,b)=>new Date(b.createdAt)-new Date(a.createdAt),price_up:(a,b)=>a.price-b.price,price_down:(a,b)=>b.price-a.price};
  return list.sort(sorts[catalogView.sort]||sorts.name);
}
function renderProductsAdmin() {
  const stats=[['all','Todos os produtos',state.products.length,'box'],['active','Publicados',state.products.filter(p=>p.status==='active').length,'checkCircle'],['draft','Rascunhos',state.products.filter(p=>p.status==='draft').length,'file'],['archived','Arquivados',state.products.filter(p=>p.status==='archived').length,'lock']];
  return `<div class="page-heading"><div><div class="eyebrow">Catálogo</div><h1>Produtos</h1><p>Cuide dos produtos, das variações e da disponibilidade da loja.</p></div><div class="page-actions"><button class="btn secondary" onclick="go('filtros')">${ic('filter')} Gerenciar filtros</button><button class="btn primary" onclick="newCatalogProduct()">${ic('plus')} Novo produto</button></div></div>
    <div class="stats-grid catalog-stats">${stats.map(([key,label,value,icon])=>`<button class="stat-card ${catalogView.status===key?'catalog-stat-active':''}" onclick="setCatalogStatus('${key}')"><span class="stat-label">${label}</span><span class="stat-icon">${ic(icon)}</span><strong class="stat-value">${value}</strong><span class="stat-note">${key==='active'?'Disponíveis no catálogo':key==='draft'?'Aguardam publicação':key==='archived'?'Histórico preservado':'Produtos cadastrados'}</span></button>`).join('')}</div>
    <section class="panel"><div class="panel-head"><div><h2>Seu catálogo</h2><p class="muted">${state.products.filter(p=>p.status==='active').length} produtos publicados</p></div>${window.QuartzoLocal?statusBadge('Publicados aparecem na loja','green'):statusBadge('Atualização local','neutral')}</div>
      <div class="toolbar"><div class="search-field catalog-search">${ic('search')}<input id="catalog-search" aria-label="Buscar produtos" placeholder="Buscar por nome, SKU ou categoria" value="${esc(catalogView.query)}" oninput="catalogView.query=this.value;catalogView.page=1;updateCatalogResults()"></div><label class="catalog-select"><span class="sr-only">Categoria</span><select aria-label="Filtrar categoria" onchange="catalogView.category=this.value;catalogView.page=1;updateCatalogResults()"><option value="">Todas as categorias</option>${getProductCategories().map(c=>`<option ${c===catalogView.category?'selected':''} value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><label class="catalog-select"><span class="sr-only">Ordenação</span><select aria-label="Ordenar produtos" onchange="catalogView.sort=this.value;updateCatalogResults()">${[['name','Nome A–Z'],['newest','Mais recentes'],['price_up','Menor preço'],['price_down','Maior preço']].map(([v,l])=>`<option value="${v}" ${catalogView.sort===v?'selected':''}>${l}</option>`).join('')}</select></label></div>
      <div id="catalog-results">${renderCatalogResults()}</div></section>`;
}
function setCatalogStatus(status) {catalogView.status=status;catalogView.page=1;render();}
function updateCatalogResults() {if($('catalog-results'))$('catalog-results').innerHTML=renderCatalogResults();}
function renderCatalogResults() {
  const list=getCatalogList(), perPage=8, pages=Math.max(1,Math.ceil(list.length/perPage));
  catalogView.page=Math.max(1,Math.min(catalogView.page,pages));
  const visible=list.slice((catalogView.page-1)*perPage,catalogView.page*perPage);
  if(!list.length)return emptyState('Nenhum produto encontrado','Ajuste os filtros ou cadastre um novo produto.',`<button class="btn secondary" onclick="resetCatalogFilters()">Limpar filtros</button>`);
  return `<div class="table-wrap"><table class="data-table catalog-table"><thead><tr><th>Produto</th><th>Categoria</th><th>Preço inicial</th><th>Disponibilidade</th><th>Publicação</th><th class="text-right">Ações</th></tr></thead><tbody>${visible.map(p=>`<tr><td><button class="catalog-product-link" onclick="go('produtos/${p.id}')">${catalogImageMarkup(p)}<span><span class="row-main">${esc(p.name)}</span><span class="row-sub">${esc(p.sku)}${p.featured?' · Em destaque':''}</span></span></button></td><td>${esc(p.category)}</td><td><strong>${money(p.price)}</strong></td><td>${p.availability==='ready'?`<span class="row-main ${p.stock<5?'catalog-stock-low':''}">${p.stock} em estoque</span><span class="row-sub">Pronta entrega</span>`:`<span class="row-main">Sob encomenda</span><span class="row-sub">${p.leadDays} ${p.leadDays===1?'dia':'dias'} de produção</span>`}</td><td>${statusBadge(...(CATALOG_STATUS[p.status]||CATALOG_STATUS.draft))}</td><td><div class="row-actions"><button class="icon-btn" title="Editar produto" aria-label="Editar ${esc(p.name)}" onclick="go('produtos/${p.id}')">${ic('edit',17)}</button><button class="icon-btn" title="Duplicar produto" aria-label="Duplicar ${esc(p.name)}" onclick="duplicateCatalogProduct(${p.id})">${ic('copy',17)}</button><button class="icon-btn" title="${p.status==='archived'?'Republicar':'Arquivar'} produto" aria-label="${p.status==='archived'?'Republicar':'Arquivar'} ${esc(p.name)}" onclick="toggleCatalogArchive(${p.id})">${ic(p.status==='archived'?'refresh':'lock',17)}</button></div></td></tr>`).join('')}</tbody></table></div><div class="pagination"><span>${(catalogView.page-1)*perPage+1}–${Math.min(catalogView.page*perPage,list.length)} de ${list.length} produtos</span><div class="row-actions"><button class="btn secondary small" ${catalogView.page===1?'disabled':''} onclick="catalogView.page--;updateCatalogResults()">${ic('chevronLeft',16)} Anterior</button><span class="muted">${catalogView.page} / ${pages}</span><button class="btn secondary small" ${catalogView.page===pages?'disabled':''} onclick="catalogView.page++;updateCatalogResults()">Próxima ${ic('chevronRight',16)}</button></div></div>`;
}
function resetCatalogFilters(){catalogView={query:'',category:'',status:'all',sort:'name',page:1};render();}
function nextCatalogId(){return Math.max(0,...state.products.map(p=>Number(p.id)||0))+1;}
function newCatalogProduct(){catalogDraft=null;catalogDraftKey='';go('produtos/novo');}
function duplicateCatalogProduct(id){const original=state.products.find(p=>p.id===Number(id));if(!original)return;const next=nextCatalogId();catalogDraft={...catalogClone(original),id:next,name:original.name+' — cópia',sku:'QT-'+String(next).padStart(3,'0'),status:'draft',createdAt:new Date().toISOString()};catalogDraftKey='novo';catalogDraftDirty=true;go('produtos/novo');}
function renderProductEditor(id) {
  const key=String(id||'novo'), isNew=key==='novo';
  const original=isNew?null:state.products.find(p=>p.id===Number(id));
  if(!isNew&&!original)return emptyState('Produto não encontrado','Volte ao catálogo para escolher outro produto.',`<button class="btn primary" onclick="go('produtos')">Ver produtos</button>`);
  if(!catalogDraft||catalogDraftKey!==key){const next=nextCatalogId();catalogDraft=isNew?{id:next,name:'',category:getProductCategories()[0]||'Gráfica',description:'',price:0,sku:'QT-'+String(next).padStart(3,'0'),status:'draft',availability:'made_to_order',stock:0,img:'',image:'',colors:['#ff007a'],tag:'',featured:false,customizable:true,leadDays:3,createdAt:new Date().toISOString()}:catalogClone(original);catalogDraftKey=key;catalogDraftDirty=isNew;}
  const p=catalogDraft;
  return `<div class="breadcrumbs"><button class="btn ghost small" onclick="leaveCatalogEditor()">${ic('chevronLeft',16)} Produtos</button><span>/</span><span>${isNew?'Novo produto':esc(p.name)}</span></div><div class="page-heading"><div><div class="eyebrow">Catálogo</div><h1>${isNew?'Novo produto':'Editar produto'}</h1><p>${isNew?'Preencha as informações e escolha quando publicar.':'Atualize os dados e as opções de personalização.'}</p></div><div class="page-actions"><button class="btn secondary" onclick="leaveCatalogEditor()">Cancelar</button><button class="btn primary" type="submit" form="catalog-editor">${ic('save')} Salvar produto</button></div></div>
    <form id="catalog-editor" onsubmit="saveCatalogProduct(event);return false"><div class="editor-layout"><div class="catalog-editor-main">
      <section class="panel"><div class="panel-head"><h2>Informações do produto</h2></div><div class="panel-body"><div class="form-grid"><label class="field full">Nome do produto<input id="catalog-name" required maxlength="100" value="${esc(p.name)}" placeholder="Ex.: Caneca personalizada 325 ml" oninput="updateProductDraft('name',this.value)"></label><label class="field">Categoria<select required onchange="updateProductDraft('category',this.value)">${getProductCategories().map(c=>`<option value="${esc(c)}" ${p.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label class="field">Código / SKU<input required maxlength="30" value="${esc(p.sku)}" oninput="updateProductDraft('sku',this.value)"></label><label class="field full">Descrição<textarea rows="4" maxlength="1500" placeholder="Descreva o produto, o acabamento e os detalhes importantes." oninput="updateProductDraft('description',this.value)">${esc(p.description)}</textarea></label><label class="field full">Coleção ou etiqueta<input maxlength="50" value="${esc(p.tag)}" placeholder="Ex.: Natal, Presentes, Empresas" oninput="updateProductDraft('tag',this.value)"><span class="help">Use para organizar campanhas e coleções da loja.</span></label></div></div></section>
      <section class="panel"><div class="panel-head"><h2>Imagem do produto</h2></div><div class="panel-body"><div class="catalog-image-editor"><div id="catalog-image-preview" class="catalog-image-preview">${catalogImageMarkup(p,'catalog-large-image')}</div><div><h3>Uma boa imagem faz diferença</h3><p class="help">JPG, PNG, WebP ou GIF. Até 1,5 MB.</p><label class="btn secondary catalog-upload">${ic('upload',17)} Escolher imagem<input id="catalog-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="uploadCatalogImage(this)"></label><button class="btn ghost small" type="button" onclick="removeCatalogImage()">Remover imagem</button><label class="field catalog-reference-field">Ou usar a foto de um anúncio<select onchange="useCatalogReference(this.value)"><option value="">Selecione uma imagem</option>${STORE_PRODUCTS.map(r=>`<option value="${r.img}" ${p.img===r.img&&!p.image?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label></div></div></div></section>
      <section class="panel"><div class="panel-head"><h2>Preço e produção</h2></div><div class="panel-body"><div class="form-grid"><label class="field">Preço inicial (R$)<input required type="number" min="0" max="999999" step="0.01" value="${p.price}" oninput="updateProductDraft('price',Number(this.value))"></label><label class="field">Disponibilidade<select onchange="updateProductDraft('availability',this.value)"><option value="made_to_order" ${p.availability==='made_to_order'?'selected':''}>Sob encomenda</option><option value="ready" ${p.availability==='ready'?'selected':''}>Pronta entrega</option></select></label><label class="field">Quantidade em estoque<input id="catalog-stock" type="number" min="0" step="1" max="999999" value="${p.stock}" ${p.availability!=='ready'?'disabled':''} oninput="updateProductDraft('stock',Number(this.value))"><span class="help">Usada para produtos de pronta entrega.</span></label><label class="field">Prazo de produção (dias)<input required type="number" min="0" max="365" step="1" value="${p.leadDays}" oninput="updateProductDraft('leadDays',Number(this.value))"><span class="help">O prazo final é confirmado no pedido.</span></label></div></div></section>
      <section class="panel"><div class="panel-head"><div><h2>Cores e personalização</h2><p class="help">Defina as opções que o cliente poderá escolher.</p></div>${ic('palette')}</div><div class="panel-body"><div id="catalog-color-list" class="catalog-color-list">${renderProductColorTokens()}</div><div class="catalog-add-color"><input id="catalog-new-color" type="color" value="#00c8ff" aria-label="Nova cor do produto"><button type="button" class="btn secondary small" onclick="addCatalogColor()">${ic('plus',16)} Adicionar cor</button></div><label class="check-row"><input type="checkbox" ${p.customizable?'checked':''} onchange="updateProductDraft('customizable',this.checked)"><span><strong>Permitir personalização</strong><small class="help">Nome, frase, cor do texto e observações do cliente.</small></span></label></div></section>
    </div><aside class="catalog-editor-aside"><section class="panel sticky-card"><div class="panel-head"><h2>Publicação</h2></div><div class="panel-body"><label class="field">Situação<select onchange="updateProductDraft('status',this.value)">${Object.entries(CATALOG_STATUS).map(([key,v])=>`<option value="${key}" ${p.status===key?'selected':''}>${v[0]}</option>`).join('')}</select></label><label class="check-row"><input type="checkbox" ${p.featured?'checked':''} onchange="updateProductDraft('featured',this.checked)"><span><strong>Destacar na loja</strong><small class="help">Identificar como produto em destaque.</small></span></label><div class="catalog-preview-heading">Prévia do produto</div><div id="catalog-product-preview">${renderCatalogProductPreview()}</div></div></section></aside></div><div class="save-bar"><span id="catalog-dirty-note">${catalogDraftDirty?'Alterações não salvas':'Todas as alterações estão salvas'}</span><div class="row-actions"><button type="button" class="btn secondary" onclick="discardCatalogChanges()">Descartar alterações</button><button type="submit" class="btn primary">${ic('save',18)} Salvar produto</button></div></div></form>`;
}
function renderProductColorTokens(){return catalogDraft.colors.length?catalogDraft.colors.map((c,i)=>`<span class="catalog-color-token"><i style="background:${/^#[a-f0-9]{6}$/i.test(c)?c:'#888888'}"></i><span>${esc(CATALOG_COLORS[c]||c.toUpperCase())}</span><button type="button" aria-label="Remover cor ${esc(CATALOG_COLORS[c]||c)}" onclick="removeCatalogColor(${i})">${ic('x',13)}</button></span>`).join(''):'<span class="help">Nenhuma cor cadastrada.</span>';}
function renderCatalogProductPreview(){const p=catalogDraft;return `<div class="catalog-product-preview">${catalogImageMarkup(p,'catalog-preview-image')}<div class="catalog-preview-body"><span class="row-sub">${esc(p.category||'Categoria')}</span><h3>${esc(p.name||'Nome do produto')}</h3><div class="color-list">${p.colors.map(c=>`<i class="color-dot" style="background:${/^#[a-f0-9]{6}$/i.test(c)?c:'#888888'}" title="${esc(CATALOG_COLORS[c]||c)}"></i>`).join('')}</div><strong>${money(Number(p.price)||0)}</strong><span class="row-sub">${p.availability==='ready'?'Pronta entrega':'Sob encomenda'}</span></div></div><p class="help catalog-preview-foot">${p.status==='active'?'Produto publicado na loja.':p.status==='draft'?'Rascunho: disponível para continuar a edição.':'Produto arquivado.'}</p>`;}
function markCatalogDirty(){catalogDraftDirty=true;if($('catalog-dirty-note'))$('catalog-dirty-note').textContent='Alterações não salvas';}
function updateProductDraft(key,value){if(!catalogDraft)return;catalogDraft[key]=value;markCatalogDirty();if(key==='availability'&&$('catalog-stock'))$('catalog-stock').disabled=value!=='ready';if($('catalog-product-preview'))$('catalog-product-preview').innerHTML=renderCatalogProductPreview();}
function addCatalogColor(){const c=$('catalog-new-color').value.toLowerCase();if(catalogDraft.colors.includes(c))return toast('Essa cor já foi adicionada.','info');if(catalogDraft.colors.length>=12)return toast('Use até 12 cores por produto.','warning');catalogDraft.colors.push(c);refreshCatalogColors();}
function removeCatalogColor(index){catalogDraft.colors.splice(index,1);refreshCatalogColors();}
function refreshCatalogColors(){markCatalogDirty();$('catalog-color-list').innerHTML=renderProductColorTokens();$('catalog-product-preview').innerHTML=renderCatalogProductPreview();}
function useCatalogReference(key){if(key&&!assets[key])return;catalogDraft.img=key;catalogDraft.image='';refreshCatalogImage();}
function removeCatalogImage(){catalogDraft.img='';catalogDraft.image='';refreshCatalogImage();}
function refreshCatalogImage(){markCatalogDirty();if($('catalog-image-preview'))$('catalog-image-preview').innerHTML=catalogImageMarkup(catalogDraft,'catalog-large-image');if($('catalog-product-preview'))$('catalog-product-preview').innerHTML=renderCatalogProductPreview();}
function uploadCatalogImage(input){const file=input.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>1.5*1024*1024){toast('Escolha uma imagem JPG, PNG, WebP ou GIF de até 1,5 MB.','warning');input.value='';return;}const draftRef=catalogDraft;const reader=new FileReader();reader.onload=()=>{if(!catalogDraft||catalogDraft!==draftRef)return;catalogDraft.image=String(reader.result);catalogDraft.img='';refreshCatalogImage();};reader.onerror=()=>toast('Não foi possível ler a imagem. Tente outro arquivo.','error');reader.readAsDataURL(file);}
function leaveCatalogEditor(){if(!catalogDraftDirty){catalogDraft=null;go('produtos');return;}confirmAction({title:'Sair da edição?',body:'Existem alterações que ainda não foram salvas neste produto.',label:'Sair sem salvar',onConfirm:()=>{catalogDraft=null;catalogDraftKey='';catalogDraftDirty=false;go('produtos');}});}
function discardCatalogChanges(){confirmAction({title:'Descartar alterações?',body:'Os campos voltarão à última versão salva do produto.',label:'Descartar',onConfirm:()=>{catalogDraft=null;catalogDraftKey='';catalogDraftDirty=false;render();}});}
function saveCatalogProduct(event){event?.preventDefault();if(!catalogDraft)return;const p=catalogClone(catalogDraft);p.name=p.name.trim();p.sku=p.sku.trim();p.description=p.description.trim();p.tag=p.tag.trim();if(!p.name||!p.sku||!p.category)return toast('Preencha nome, categoria e código do produto.','warning');if(!Number.isFinite(p.price)||p.price<0||p.price>999999||!Number.isInteger(p.stock)||p.stock<0||!Number.isInteger(p.leadDays)||p.leadDays<0||p.leadDays>365)return toast('Confira o preço, o estoque e o prazo de produção.','warning');if(state.products.some(other=>other.id!==p.id&&catalogNormalize(other.sku)===catalogNormalize(p.sku)))return toast('Esse código já está em uso por outro produto.','warning');p.colors=p.colors.filter(c=>/^#[a-f0-9]{6}$/i.test(c));const before=state.products,activityBefore=catalogClone(state.activity||[]),exists=before.some(x=>x.id===p.id);state.products=exists?before.map(x=>x.id===p.id?p:x):[p,...before];addActivity(`${exists?'Produto atualizado':'Produto cadastrado'}: ${p.name}`,'catalog');if(saveState('Produto salvo.')){catalogDraft=null;catalogDraftKey='';catalogDraftDirty=false;go('produtos');}else{state.products=before;state.activity=activityBefore;}}
function toggleCatalogArchive(id){const p=state.products.find(x=>x.id===Number(id));if(!p)return;const archived=p.status==='archived';const apply=()=>{const previous=p.status;p.status=archived?'active':'archived';addActivity(`${archived?'Produto republicado':'Produto arquivado'}: ${p.name}`,'catalog');if(saveState(archived?'Produto republicado.':'Produto arquivado.'))render();else p.status=previous;};if(archived)apply();else confirmAction({title:'Arquivar produto?',body:`${esc(p.name)} deixará de aparecer no catálogo. O histórico dos pedidos será preservado.`,label:'Arquivar produto',onConfirm:apply});}

// Filter definitions, editing, ordering, and an interactive catalog preview.

const QZ_USER_ROLES = {
  admin: {label: 'Administrador', tone: 'pink', description: 'Gerencia pedidos, catálogo, equipe e configurações.'},
  atendimento: {label: 'Atendimento', tone: 'blue', description: 'Acompanha pedidos e o atendimento aos clientes.'},
  producao: {label: 'Produção', tone: 'amber', description: 'Acompanha a fila, as especificações e a produção.'},
  cliente: {label: 'Cliente', tone: 'neutral', description: 'Consulta a própria conta e os próprios pedidos na loja.'}
};
const QZ_SETTINGS_TABS = [
  ['geral', 'globe', 'Informações da loja'],
  ['compras', 'bag', 'Compras pelo site'],
  ['contato', 'message', 'Contato e redes sociais'],
  ['localizacao', 'map', 'Localização e retirada'],
  ['horarios', 'clock', 'Horários de atendimento'],
  ['promocoes', 'tag', 'Promoções']
];
let settingsDraft = null;

function getDefaultSettings() {
  return {
    storeName:'Quartzo Gráfica & Studio', tagline:'Ideias que ganham forma.',
    description:'Impressão gráfica, presentes personalizados e criações em 3D.',
    email:'', whatsapp:'', whatsappMessage:'Olá, Quartzo! Gostaria de saber mais sobre os produtos e serviços.',
    instagram:'quartzostudio_3d', showWhatsApp:true, showInstagram:true,
    street:'', number:'', complement:'', district:'', city:'', state:'MG', zip:'', mapUrl:'',
    promos:{...window.PROMOCOES}, showAddress:false, pickupEnabled:true, pickupInstructions:'', allowPurchases:true,
    hours:['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'].map((day,i)=>({day,enabled:i<5,open:'09:00',close:'18:00'}))
  };
}

function suNormalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); }
function suClone(value) { return JSON.parse(JSON.stringify(value)); }
function suRole(role) { return QZ_USER_ROLES[role] || QZ_USER_ROLES.cliente; }
function suUserOrders(id) { return state.orders.filter(o=>o.customerId === id); }
function usersListState() { if (!ui.userList) ui.userList={search:'',role:'all',status:'all',page:1}; return ui.userList; }

function setUsersFilter(key,value) {
  const filters=usersListState(), input=$('usersSearch');
  const cursor=key==='search'&&input?input.selectionStart:null;
  filters[key]=value; filters.page=1; render();
  if(key==='search'&&$('usersSearch')) { $('usersSearch').focus(); $('usersSearch').setSelectionRange(cursor??value.length,cursor??value.length); }
}
function resetUserFilters() { ui.userList={search:'',role:'all',status:'all',page:1};render(); }
function changeUsersPage(change) { usersListState().page+=change;render(); }

function openUserDetails(id) { viewUserDetails(id); }
function settingsMerged() { const defaults=getDefaultSettings(),stored=state.settings||{};return {...defaults,...stored,hours:Array.isArray(stored.hours)&&stored.hours.length===7?suClone(stored.hours):defaults.hours}; }
function ensureSettingsDraft() { if(!settingsDraft)settingsDraft=suClone(settingsMerged());return settingsDraft; }
function hasSettingsChanges() { return !!settingsDraft&&JSON.stringify(settingsDraft)!==JSON.stringify(settingsMerged()); }
function getStoreName() { return String(state?.settings?.storeName||'Quartzo Gráfica & Studio'); }
function suWhatsAppDigits(value) { let digits=String(value||'').replace(/\D/g,'');if(digits.length===10||digits.length===11)digits='55'+digits;return digits; }
function getConfiguredWhatsApp() { const digits=suWhatsAppDigits(state?.settings?.whatsapp);return digits.length>=12&&digits.length<=15?digits:''; }
function suInstagramHandle(value) {
  let text=String(value||'').trim();if(!text)return '';
  if(/^https?:\/\//i.test(text)||/^www\./i.test(text)||/^instagram\.com\//i.test(text)){
    try{const url=new URL(/^https?:\/\//i.test(text)?text:'https://'+text);if(url.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(url.hostname)||url.pathname.split('/').filter(Boolean).length!==1)return null;text=url.pathname.split('/').filter(Boolean)[0];}catch{return null;}
  }
  text=text.replace(/^@/,'');return /^[A-Za-z0-9._]{1,30}$/.test(text)?text:null;
}
function suMapUrl(value) {
  if(!String(value||'').trim())return '';
  try{const url=new URL(String(value).trim());const host=url.hostname.toLowerCase();const validHost=host==='maps.app.goo.gl'||host==='maps.google.com'||host==='maps.google.com.br'||((host==='google.com'||host==='www.google.com'||host==='google.com.br'||host==='www.google.com.br')&&url.pathname.startsWith('/maps'))||(host==='goo.gl'&&url.pathname.startsWith('/maps'));return url.protocol==='https:'&&validHost&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
function suAddress(s) { return [s.street&&[s.street,s.number].filter(Boolean).join(', '),s.complement,s.district,[s.city,s.state].filter(Boolean).join(' / '),s.zip].filter(Boolean).join(' · '); }
function suPhoneLabel(value) { const d=suWhatsAppDigits(value);if(d.startsWith('55')&&d.length===13)return `+55 (${d.slice(2,4)}) ${d.slice(4,9)}-${d.slice(9)}`;if(d.startsWith('55')&&d.length===12)return `+55 (${d.slice(2,4)}) ${d.slice(4,8)}-${d.slice(8)}`;return d?'+'+d:''; }

function renderSettings(tab='geral') {
  if(!QZ_SETTINGS_TABS.some(t=>t[0]===tab))tab='geral';
  const s=ensureSettingsDraft();
  return `<div class="page-heading"><div><div class="eyebrow">ADMINISTRAÇÃO</div><h1>Configurações da loja</h1><p>Gerencie as informações que seus clientes encontram na Quartzo.</p></div><div class="page-actions"><button class="btn secondary" onclick="openStorePreview()">${ic('eye')} Prévia da loja</button></div></div>
    <div class="settings-layout"><nav class="settings-nav" aria-label="Seções de configuração">${QZ_SETTINGS_TABS.map(([id,icon,label])=>`<a class="${id===tab?'active':''}" href="#/configuracoes/${id}" ${id===tab?'aria-current="page"':''}>${ic(icon)}<span>${label}</span>${ic('chevronRight',16)}</a>`).join('')}<div class="su-settings-nav-note">${ic('shield',17)}<p>Tudo o que você salva aqui aparece na loja.</p></div></nav>
      <div class="settings-content"><form id="settingsForm" onsubmit="saveSettings(event)"><section class="panel"><div class="panel-head"><div><h2>${QZ_SETTINGS_TABS.find(t=>t[0]===tab)[2]}</h2><p class="muted">${suSettingsSubtitle(tab)}</p></div></div><div class="panel-body">${tab==='compras'?renderSettingsPurchases(s):tab==='contato'?renderSettingsContact(s):tab==='localizacao'?renderSettingsLocation(s):tab==='horarios'?renderSettingsHours(s):tab==='promocoes'?renderSettingsPromos(s):renderSettingsGeneral(s)}</div></section>
      <div class="save-bar"><span id="settingsSaveStatus">${hasSettingsChanges()?'Há alterações não salvas.':'Todas as alterações estão salvas.'}</span><div class="row-actions"><button id="settingsRevertBtn" class="btn secondary" type="button" onclick="revertSettings()" ${hasSettingsChanges()?'':'disabled'}>Descartar alterações</button><button id="settingsSaveBtn" class="btn primary" type="submit" ${hasSettingsChanges()?'':'disabled'}>${ic('save')} Salvar alterações</button></div></div></form></div>
      ${tab==='promocoes'?renderPromoEmailCard(s):`<aside class="settings-preview sticky-card"><div class="su-preview-heading"><span>${ic('eye',17)} Como aparece para o cliente</span><span id="settingsPreviewState" class="badge neutral">${hasSettingsChanges()?'Prévia não salva':'Configuração salva'}</span></div><div id="settingsLivePreview">${renderStorePreview(s,true)}</div></aside>`}
    </div>`;
}
function suSettingsSubtitle(tab) { return {geral:'Identidade e apresentação da sua loja.',compras:'Escolha se o cliente pode comprar direto na loja.',contato:'Configure os canais de contato e seus links.',localizacao:'Defina o endereço e as orientações de retirada.',horarios:'Informe os dias e os horários de atendimento.',promocoes:'Defina o desconto (%) de cada item da loja.'}[tab]; }
function renderSettingsGeneral(s) {
  return `<div class="su-brand-overview"><div class="su-brand-symbol"><img src="${assets.logo}" alt="Quartzo"></div><div><h3>Identidade Quartzo</h3><p class="muted">Gráfica, personalizados e impressão 3D.</p></div></div><label class="field">Nome da loja<input id="settings-storeName" required maxlength="80" value="${esc(s.storeName)}" oninput="updateSettingsField('storeName',this.value)" placeholder="Quartzo Gráfica & Studio"></label><label class="field">Frase de apresentação<input id="settings-tagline" maxlength="120" value="${esc(s.tagline)}" oninput="updateSettingsField('tagline',this.value)" placeholder="Uma frase curta sobre sua loja"></label><label class="field">Descrição<textarea id="settings-description" rows="4" maxlength="400" oninput="updateSettingsField('description',this.value)" placeholder="Conte o que a Quartzo faz">${esc(s.description)}</textarea><span class="help">Uma descrição objetiva dos produtos e serviços oferecidos.</span></label><div class="info-callout">${ic('globe')}<span>O nome, a frase e a descrição aparecem no rodapé da loja.</span></div>`;
}
function renderSettingsPurchases(s) {
  const op=(valor,titulo,texto,botoes)=>`<button type="button" class="modo-op" data-modo="${valor}" aria-pressed="${s.allowPurchases===valor}" onclick="escolherCompras(${valor})"><span class="modo-tela"><i></i><u></u><u></u>${botoes}</span><b>${titulo}</b><small>${texto}</small><em>${ic('check',16)}</em></button>`;
  return `<div class="modo-ops" role="group" aria-label="Permitir compras direto pelo site">${op(true,'Permitir compras pelo site','O cliente compra e paga na loja. O WhatsApp continua disponível.','<s class="m-compra">Comprar agora</s><s class="m-whats">WhatsApp</s>')}${op(false,'Só pelo WhatsApp','A loja vira vitrine: o pedido é combinado com a equipe.','<s class="m-whats">WhatsApp</s>')}</div><div class="info-callout" id="comprasAviso">${comprasAviso(s.allowPurchases)}</div>`;
}
function escolherCompras(valor) {
  updateSettingsField('allowPurchases',valor);
  document.querySelectorAll('[data-modo]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.modo===String(valor))));
  $('comprasAviso').innerHTML=comprasAviso(valor);
}
function comprasAviso(ligado) { return ic(ligado?'bag':'message',17)+`<span>${ligado?'O cliente escolhe, paga e acompanha tudo pelo site. Ele ainda pode preferir o WhatsApp. Por enquanto o pagamento é simulado.':'Os botões de compra somem e o pedido é fechado pelo WhatsApp. Depois de combinar, cadastre em Compras › Novo pedido e vincule à conta da pessoa. Pedidos já feitos no site continuam podendo ser pagos.'}</span>`; }
function renderSettingsContact(s) {
  return `<div class="su-setting-group"><div class="su-setting-title">${ic('message')}<div><h3>WhatsApp</h3><p class="muted">Canal para pedidos, dúvidas e orçamentos.</p></div></div><label class="field">Número de atendimento<input id="settings-whatsapp" type="tel" maxlength="24" value="${esc(s.whatsapp)}" placeholder="Ex.: (31) 99999-9999" oninput="updateSettingsField('whatsapp',this.value)"><span class="help">Informe o DDD e o número. O DDI do Brasil é incluído automaticamente.</span></label><label class="field">Mensagem inicial<textarea id="settings-whatsappMessage" rows="3" maxlength="400" oninput="updateSettingsField('whatsappMessage',this.value)">${esc(s.whatsappMessage)}</textarea></label><label class="check-row"><input type="checkbox" class="toggle" ${s.showWhatsApp?'checked':''} onchange="updateSettingsField('showWhatsApp',this.checked)"><span><b>Exibir botão do WhatsApp</b><small>Disponível quando um número válido estiver cadastrado.</small></span></label></div>
      <div class="su-setting-group"><div class="su-setting-title">${ic('instagram')}<div><h3>Instagram</h3><p class="muted">Mostre seu perfil e seus trabalhos.</p></div></div><label class="field">Perfil do Instagram<input id="settings-instagram" maxlength="160" value="${esc(s.instagram)}" placeholder="@sualoja ou https://www.instagram.com/sualoja" oninput="updateSettingsField('instagram',this.value)"></label><label class="check-row"><input type="checkbox" class="toggle" ${s.showInstagram?'checked':''} onchange="updateSettingsField('showInstagram',this.checked)"><span><b>Exibir link do Instagram</b><small>O perfil abre em uma nova aba.</small></span></label></div>
      <div class="su-setting-group"><div class="su-setting-title">${ic('mail')}<div><h3>E-mail</h3><p class="muted">Contato alternativo para seus clientes.</p></div></div><label class="field">E-mail de atendimento<input id="settings-email" type="email" maxlength="120" value="${esc(s.email)}" placeholder="contato@sualoja.com.br" oninput="updateSettingsField('email',this.value)"></label></div>`;
}
function renderSettingsLocation(s) {
  const states=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
  return `<div class="form-grid"><label class="field">CEP<input id="settings-zip" inputmode="numeric" maxlength="9" value="${esc(s.zip)}" placeholder="00000-000" oninput="updateSettingsField('zip',this.value)"></label><label class="field">Estado<select id="settings-state" onchange="updateSettingsField('state',this.value)">${states.map(uf=>`<option ${uf===s.state?'selected':''}>${uf}</option>`).join('')}</select></label><label class="field full">Endereço<input id="settings-street" maxlength="140" value="${esc(s.street)}" placeholder="Rua, avenida ou logradouro" oninput="updateSettingsField('street',this.value)"></label><label class="field">Número<input id="settings-number" maxlength="20" value="${esc(s.number)}" placeholder="Número ou S/N" oninput="updateSettingsField('number',this.value)"></label><label class="field">Complemento<input id="settings-complement" maxlength="80" value="${esc(s.complement)}" placeholder="Loja, sala, bloco…" oninput="updateSettingsField('complement',this.value)"></label><label class="field">Bairro<input id="settings-district" maxlength="80" value="${esc(s.district)}" placeholder="Bairro" oninput="updateSettingsField('district',this.value)"></label><label class="field">Cidade<input id="settings-city" maxlength="80" value="${esc(s.city)}" placeholder="Cidade" oninput="updateSettingsField('city',this.value)"></label></div><label class="field">Link do Google Maps<input id="settings-mapUrl" type="url" maxlength="1000" value="${esc(s.mapUrl)}" placeholder="https://maps.app.goo.gl/..." oninput="updateSettingsField('mapUrl',this.value)"><span class="help">Cole o link de compartilhamento do local. Se ficar vazio, a busca será feita pelo endereço.</span></label><label class="check-row"><input type="checkbox" class="toggle" ${s.showAddress?'checked':''} onchange="updateSettingsField('showAddress',this.checked)"><span><b>Exibir endereço na loja</b><small>O endereço e o link do mapa aparecem para os clientes.</small></span></label><label class="check-row"><input type="checkbox" class="toggle" ${s.pickupEnabled?'checked':''} onchange="updateSettingsField('pickupEnabled',this.checked)"><span><b>Permitir retirada no local</b><small>Indique as orientações para combinar a retirada.</small></span></label><label class="field">Orientações de retirada<textarea id="settings-pickupInstructions" rows="3" maxlength="400" placeholder="Ex.: Aguarde a confirmação de que seu pedido está pronto." oninput="updateSettingsField('pickupInstructions',this.value)">${esc(s.pickupInstructions)}</textarea></label>`;
}
function renderSettingsHours(s) {
  return `<p class="muted su-hours-intro">Selecione os dias em que a loja atende e informe o intervalo de horário.</p><div class="su-hours-list">${s.hours.map((day,index)=>`<div class="su-hours-row"><label class="check-row"><input class="toggle" type="checkbox" ${day.enabled?'checked':''} onchange="updateSettingsHour(${index},'enabled',this.checked)"><span>${esc(day.day)}</span></label><div class="su-hours-fields"><input id="hourOpen${index}" type="time" value="${esc(day.open)}" aria-label="Abertura ${esc(day.day)}" ${day.enabled?'':'disabled'} onchange="updateSettingsHour(${index},'open',this.value)"><span>às</span><input id="hourClose${index}" type="time" value="${esc(day.close)}" aria-label="Fechamento ${esc(day.day)}" ${day.enabled?'':'disabled'} onchange="updateSettingsHour(${index},'close',this.value)"></div></div>`).join('')}</div><p class="help">Dias desativados aparecem como “Fechado”. Os horários não agendam mensagens ou pedidos automaticamente.</p>`;
}
// ---------- Promoções: desconto por item e e-mail para quem aceitou receber ----------
function promoProducts() { return state.products.filter(p=>p.status==='active'); }
function promoPrice(p,pct) { return Math.round(p.price*(100-pct))/100; }
function promoPriceHTML(p,pct) { return pct>=1&&pct<=90?`<s>${money(p.price)}</s> <b>${money(promoPrice(p,pct))}</b>`:`<b>${money(p.price)}</b>`; }
function renderSettingsPromos(s) {
  return `${window.QuartzoLocal?'':`<div class="info-callout">${ic('alert',17)} A loja publicada ainda não está ligada ao banco de dados: por enquanto os descontos só funcionam no computador, com o npm run dev.</div>`}
    <p class="muted su-hours-intro">Deixe em branco ou 0 para vender sem desconto. O preço novo aparece na loja depois de salvar.</p>
    <div class="su-promo-list">${promoProducts().map(p=>`<div class="su-promo-row"><img src="${esc(productImage(p))}" alt="" loading="lazy"><div class="su-promo-name"><b>${esc(p.name)}</b><small>${esc(p.category)}${PRODUTOS_ML.some(m=>m.id===p.id)?' · também no Mercado Livre':''}</small></div><span class="su-promo-price" id="promo-price-${p.id}">${promoPriceHTML(p,s.promos[p.id]||0)}</span><label class="su-promo-input"><input id="promo-${p.id}" type="number" min="0" max="90" step="1" inputmode="numeric" placeholder="0" value="${s.promos[p.id]||''}" aria-label="Desconto em % de ${esc(p.name)}" oninput="updatePromo(${p.id},this.value)"><span>%</span></label></div>`).join('')}</div>
    <p class="help">O desconto vale só na loja da Quartzo. Os anúncios do Mercado Livre não mudam.</p>`;
}
function updatePromo(id,value) {
  const s=ensureSettingsDraft(),pct=value===''?0:Number(value);
  if(pct)s.promos[id]=pct;else delete s.promos[id];
  $('promo-price-'+id).innerHTML=promoPriceHTML(state.products.find(p=>p.id===id),pct);
  updateSettingsPreview();
}
function renderPromoEmailCard(s) {
  const total=Object.keys(settingsMerged().promos).length;
  if(window.QuartzoLocal)window.QuartzoLocal('promocoes-inscritos').then(r=>{if($('promoSubscribers'))$('promoSubscribers').textContent=r.total;}).catch(()=>{});
  return `<aside class="settings-preview sticky-card su-promo-email"><div class="su-preview-heading"><span>${ic('mail',17)} E-mail de promoções</span></div><div class="details-list"><div><span>Itens em promoção</span><b>${total}</b></div><div><span>Clientes que aceitaram</span><b id="promoSubscribers">—</b></div></div><p class="help">Vai só para quem marcou “Quero receber promoções e novidades por e-mail” e confirmou o e-mail. Quem cria a conta agora recebe os itens em promoção logo depois de confirmar.</p><button id="promoSendBtn" class="btn primary full" type="button" onclick="sendPromoEmail()" ${total&&window.QuartzoLocal?'':'disabled'}>${ic('mail',16)} Enviar e-mail agora</button>${window.QuartzoLocal?'<a class="btn secondary full" style="margin-top:8px" href="/emails/" target="_blank">Ver caixa de teste</a>':''}</aside>`;
}
async function publishPromos() {
  if(!window.QuartzoLocal)return;
  const mapa=state.settings.promos;
  const itens=promoProducts().filter(p=>mapa[p.id]).map(p=>({id:p.id,nome:p.name,imagem:productImage(p),preco:p.price,precoPromo:promoPrice(p,mapa[p.id]),desconto:mapa[p.id]}));
  try{await window.QuartzoLocal('promocoes-salvar',{mapa,itens});window.PROMOCOES={...mapa};}
  catch(e){toast('As promoções não foram para a loja: '+e.message,'error');}
}
function sendPromoEmail() {
  if(hasSettingsChanges())return toast('Salve as alterações antes de enviar.','warning');
  confirmAction({title:'Enviar e-mail de promoções?',body:'Os itens em promoção serão enviados para todos os clientes que aceitaram receber.',label:'Enviar',onConfirm:async()=>{
    try{const {enviados}=await window.QuartzoLocal('promocoes-enviar');addActivity('E-mail de promoções enviado para '+enviados+(enviados===1?' cliente.':' clientes.'),'settings');saveState(enviados?'E-mail enviado para '+enviados+(enviados===1?' cliente.':' clientes.'):'Nenhum cliente aceitou receber promoções.');}
    catch(e){toast(e.message,'error');}
  }});
}

function updateSettingsField(key,value) {
  const allowed=Object.keys(getDefaultSettings()).filter(k=>k!=='hours'&&k!=='promos');if(!allowed.includes(key))return;
  ensureSettingsDraft()[key]=value;updateSettingsPreview();
}
function updateSettingsHour(index,key,value) {
  if(!['enabled','open','close'].includes(key)||index<0||index>6)return;
  const s=ensureSettingsDraft();s.hours[index][key]=value;
  if(key==='enabled') { if($('hourOpen'+index))$('hourOpen'+index).disabled=!value;if($('hourClose'+index))$('hourClose'+index).disabled=!value; }
  updateSettingsPreview();
}
function updateSettingsPreview() {
  const dirty=hasSettingsChanges();
  if($('settingsLivePreview'))$('settingsLivePreview').innerHTML=renderStorePreview(ensureSettingsDraft(),true);
  if($('settingsSaveStatus'))$('settingsSaveStatus').textContent=dirty?'Há alterações não salvas.':'Todas as alterações estão salvas.';
  if($('settingsSaveBtn'))$('settingsSaveBtn').disabled=!dirty;
  if($('settingsRevertBtn'))$('settingsRevertBtn').disabled=!dirty;
  if($('settingsPreviewState'))$('settingsPreviewState').textContent=dirty?'Prévia não salva':'Configuração salva';
}
function afterSettingsRender() { if(String(ui.route).startsWith('configuracoes'))updateSettingsPreview(); }
function suSettingsError(message,tab,field) {
  toast(message,'error');
  if(ui.route!=='configuracoes/'+tab)go('configuracoes/'+tab);
  setTimeout(()=>$(field)?.focus(),0);
}
function saveSettings(event) {
  if(event)event.preventDefault();
  const candidate=suClone(ensureSettingsDraft());
  Object.keys(candidate).forEach(key=>{if(typeof candidate[key]==='string')candidate[key]=candidate[key].trim();});
  if(candidate.storeName.length<2){suSettingsError('Informe o nome da loja.','geral','settings-storeName');return;}
  if(candidate.whatsapp){const digits=suWhatsAppDigits(candidate.whatsapp);if(digits.length<12||digits.length>15){suSettingsError('Informe um WhatsApp válido com DDD.','contato','settings-whatsapp');return;}candidate.whatsapp=digits;}
  const handle=suInstagramHandle(candidate.instagram);if(handle===null){suSettingsError('Informe um @perfil ou um link HTTPS válido do Instagram.','contato','settings-instagram');return;}candidate.instagram=handle;
  if(candidate.email&&!/^\S+@\S+\.\S+$/.test(candidate.email)){suSettingsError('Informe um e-mail válido.','contato','settings-email');return;}
  if(candidate.zip&&candidate.zip.replace(/\D/g,'').length!==8){suSettingsError('O CEP deve ter 8 dígitos.','localizacao','settings-zip');return;}
  const map=suMapUrl(candidate.mapUrl);if(map===null){suSettingsError('Use um link HTTPS de compartilhamento do Google Maps.','localizacao','settings-mapUrl');return;}candidate.mapUrl=map;
  if(candidate.showAddress&&(!candidate.street||!candidate.number||!candidate.city)){suSettingsError('Preencha endereço, número e cidade para exibir o local.','localizacao','settings-street');return;}
  for(const day of candidate.hours){if(day.enabled&&(!/^\d{2}:\d{2}$/.test(day.open)||!/^\d{2}:\d{2}$/.test(day.close)||day.open>=day.close)){suSettingsError('Confira o intervalo de atendimento de '+day.day+'.','horarios','hourOpen'+candidate.hours.indexOf(day));return;}}
  const wrong=Object.entries(candidate.promos).find(([,pct])=>!Number.isInteger(pct)||pct<1||pct>90);if(wrong){suSettingsError('Use de 1% a 90% de desconto, sem casas decimais.','promocoes','promo-'+wrong[0]);return;}
  const {promos,...config}=candidate;
  if(window.QuartzoLocal)window.QuartzoLocal('config-salvar',{config}).then(async()=>{
    state.settings=candidate;settingsDraft=suClone(candidate);await publishPromos();ultimoPainel='';await carregarPainel();render();toast('Configurações salvas na loja.');
  }).catch(e=>toast(e.message,'error'));
}
function revertSettings() {
  if(!hasSettingsChanges())return;
  confirmAction({title:'Descartar alterações?',body:'Os campos voltarão à última configuração salva da loja.',label:'Descartar alterações',onConfirm:()=>{settingsDraft=suClone(settingsMerged());render();toast('Alterações descartadas.');}});
}

function renderStorePreview(source=null,compact=false) {
  const s=source||settingsMerged();
  const wa=suWhatsAppDigits(s.whatsapp),validWa=wa.length>=12&&wa.length<=15;
  const ig=suInstagramHandle(s.instagram);
  const address=suAddress(s),validAddress=!!(s.street&&s.city);
  const map=suMapUrl(s.mapUrl)||(validAddress?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address):'');
  const email=/^\S+@\S+\.\S+$/.test(s.email||'')?s.email:'';
  return `<div class="su-store-preview ${compact?'compact':''}"><div class="su-preview-brand"><img src="${assets.logo}" alt="Símbolo Quartzo"><div><b>${esc(s.storeName||'Nome da loja')}</b><span>${esc(s.tagline||'Sua frase de apresentação')}</span></div></div><p class="su-preview-description">${esc(s.description||'A descrição da sua loja aparecerá aqui.')}</p><div class="su-preview-contact-list">
    ${s.showWhatsApp?validWa?`<a href="https://wa.me/${wa}?text=${encodeURIComponent(s.whatsappMessage||'Olá!') }" target="_blank" rel="noopener noreferrer" class="su-preview-contact">${ic('message')}<span><small>WhatsApp</small><b>${esc(suPhoneLabel(wa))}</b></span>${ic('external',14)}</a>`:`<div class="su-preview-contact placeholder">${ic('message')}<span><small>WhatsApp</small><b>Cadastre o número de atendimento</b></span></div>`:''}
    ${s.showInstagram?ig?`<a href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener noreferrer" class="su-preview-contact">${ic('instagram')}<span><small>Instagram</small><b>@${esc(ig)}</b></span>${ic('external',14)}</a>`:`<div class="su-preview-contact placeholder">${ic('instagram')}<span><small>Instagram</small><b>Adicione seu perfil</b></span></div>`:''}
    ${email?`<a href="mailto:${esc(email)}" class="su-preview-contact">${ic('mail')}<span><small>E-mail</small><b>${esc(email)}</b></span></a>`:''}
    ${s.showAddress?validAddress?`<a href="${esc(map)}" target="_blank" rel="noopener noreferrer" class="su-preview-contact">${ic('map')}<span><small>Encontre a Quartzo</small><b>${esc(address)}</b></span>${ic('external',14)}</a>`:`<div class="su-preview-contact placeholder">${ic('map')}<span><small>Localização</small><b>Preencha o endereço completo</b></span></div>`:`<div class="su-preview-contact placeholder">${ic('map')}<span><small>Localização</small><b>Endereço não exibido</b></span></div>`}
    </div>${s.pickupEnabled?`<div class="su-preview-pickup">${ic('bag',17)}<span><b>Retirada no local</b><small>${esc(s.pickupInstructions||'Combine a retirada no atendimento.')}</small></span></div>`:''}<div class="su-preview-hours"><h4>${ic('clock',15)} Atendimento</h4>${s.hours.map(day=>`<div><span>${esc(day.day.replace('-feira',''))}</span><b>${day.enabled?esc(day.open)+'–'+esc(day.close):'Fechado'}</b></div>`).join('')}</div></div>`;
}
function openStorePreview() {
  openModal({title:'Prévia das informações da loja',subtitle:'Contatos e dados conforme a configuração salva.',size:'md',body:renderStorePreview(settingsMerged(),false),footer:'<button class="btn secondary" onclick="closeModal();go(\'configuracoes/geral\')">Editar configurações</button><button class="btn primary" onclick="closeModal()">Fechar prévia</button>'});
}

const ORDER_STATUS = {
  new:{label:'Novo pedido',tone:'blue',icon:'bag'}, waiting_art:{label:'Aguardando arte',tone:'amber',icon:'image'},
  approved:{label:'Aprovado',tone:'neutral',icon:'check'}, production:{label:'Em produção',tone:'pink',icon:'printer'},
  ready:{label:'Pronto',tone:'green',icon:'box'}, delivered:{label:'Entregue',tone:'green',icon:'checkCircle'}, cancelled:{label:'Cancelado',tone:'neutral',icon:'x'}
};
const PRIORITY = {urgent:{label:'Urgente',rank:0,tone:'red'},high:{label:'Alta',rank:1,tone:'amber'},normal:{label:'Normal',rank:2,tone:'blue'},low:{label:'Baixa',rank:3,tone:'neutral'}};
const PAYMENT = {paid:{label:'Pago',tone:'green'},partial:{label:'Parcial',tone:'amber'},pending:{label:'Pendente',tone:'amber'},refunded:{label:'Estornado',tone:'neutral'}};
function orderTotal(order) { return Math.max(0,order.items.reduce((sum,item)=>sum+Number(item.qty)*Number(item.unitPrice),0)+Number(order.shipping||0)-Number(order.discount||0)); }
function isActiveOrder(order) { return !['delivered','cancelled'].includes(order.status); }
function isOverdue(order) { return isActiveOrder(order) && !!order.dueDate && order.dueDate < todayISO(); }
function customerFor(order) { return state.users.find(user=>user.id===order.customerId)||{id:'',name:'Cliente não localizado',email:'',phone:'',...order.customer}; }
function remainingAmount(order) { if(['paid','refunded'].includes(order.payment)||order.status==='cancelled')return 0; return Math.max(0,orderTotal(order)-Number(order.paidAmount||0)); }
function prioritySort(a,b) {
  return Number(isActiveOrder(b))-Number(isActiveOrder(a)) || Number(isOverdue(b))-Number(isOverdue(a)) || PRIORITY[a.priority].rank-PRIORITY[b.priority].rank || (a.dueDate||'9999').localeCompare(b.dueDate||'9999') || a.createdAt.localeCompare(b.createdAt);
}
function priorityBadge(priority) { return `<span class="badge ${PRIORITY[priority].tone} priority-${priority}">${ic('flag',12)}${PRIORITY[priority].label}</span>`; }
function orderStatusBadge(status) { return statusBadge(ORDER_STATUS[status].label,ORDER_STATUS[status].tone); }
function paymentBadge(payment) { return statusBadge(PAYMENT[payment].label,PAYMENT[payment].tone); }
function dateDifference(date) { return Math.round((new Date(date+'T12:00:00')-new Date(todayISO()+'T12:00:00'))/86400000); }
function deadlineLabel(order) {
  if(!order.dueDate)return '<span class="row-sub">Prazo não definido</span>';
  const delta=dateDifference(order.dueDate);
  if(isOverdue(order))return `<span class="deadline-badge overdue">${ic('clock',13)}${Math.abs(delta)} ${delta===-1?'dia':'dias'} em atraso</span>`;
  if(isActiveOrder(order)&&delta===0)return '<span class="deadline-badge today">Entrega hoje</span>';
  if(isActiveOrder(order)&&delta===1)return '<span class="deadline-badge soon">Amanhã</span>';
  return `<span class="row-sub">${isActiveOrder(order)&&delta>1?'Em '+delta+' dias':isActiveOrder(order)?fmtDate(order.dueDate):'Concluído'}</span>`;
}
function productCategoryFor(item) { return state.products.find(p=>Number(p.id)===Number(item.productId))?.category||'Outros'; }

function createInitialState(saved) {
  return {currentUserId:'',me:null,products:getSeedProducts(),catalogFilters:[],users:[],orders:[],coupons:[],tickets:[],quotes:[],activity:[],settings:{...getDefaultSettings(),...(saved?.settings||{}),instagram:saved?.settings?.instagram||'quartzostudio_3d'}};
}

function filterOrdersQuick(filter={}) { ui.orderFilters={status:'active',priority:'all',deadline:'all',payment:'all',category:'all',assignee:'all',delivery:'all',from:'',to:'',...filter};ui.orderSearch='';ui.orderSort='priority';ui.orderPage=1;ui.selectedOrders.clear();go('pedidos'); }
function renderStat(icon,label,value,note,action='',tone='neutral') { return `<button class="stat-card ${tone}" onclick="${action}"><div class="stat-label"><span>${label}</span><span class="stat-icon">${ic(icon)}</span></div><strong class="stat-value">${value}</strong><span class="stat-note">${note}</span></button>`; }
function queueCard(order,index) { return `<button class="queue-item" onclick="go('pedidos/${order.id}')"><span class="priority-indicator priority-${order.priority}"></span><span class="queue-position">${String(index).padStart(2,'0')}</span><span class="queue-main"><span class="queue-id"><b>${order.id}</b>${priorityBadge(order.priority)}</span><span class="queue-product">${esc(order.items[0]?.productName||'')}${order.items.length>1?' + '+(order.items.length-1):''}</span><span class="queue-meta">${esc(customerFor(order).name)}<span>·</span>${order.items.reduce((s,i)=>s+i.qty,0)} un.</span></span><span class="queue-status">${orderStatusBadge(order.status)}${deadlineLabel(order)}</span>${ic('chevronRight',17)}</button>`; }
function openQueueRules() { openModal({title:'Como a fila é organizada',body:`<div class="rule-list"><div><span class="rule-icon">${ic('alert')}</span><div><h3>Pedidos atrasados vêm primeiro</h3><p>Um pedido em aberto com prazo anterior a hoje ganha destaque no início da fila.</p></div></div><div><span class="rule-icon">${ic('flag')}</span><div><h3>Depois, a prioridade que você definiu</h3><p>Urgente, alta, normal e baixa. Altere a prioridade na lista ou nos detalhes do pedido.</p></div></div><div><span class="rule-icon">${ic('calendar')}</span><div><h3>Prazo mais próximo e pedido mais antigo</h3><p>Quando a prioridade é igual, o prazo decide. Se ainda houver empate, o pedido recebido primeiro aparece antes.</p></div></div></div><div class="info-callout">Pedidos entregues e cancelados saem da fila em aberto. Eles continuam disponíveis no filtro “Todos os pedidos”.</div>`,footer:`<button class="btn primary" onclick="closeModal()">Entendi</button>`}); }

function filteredOrders() {
  const f=ui.orderFilters,q=normalize(ui.orderSearch);
  let orders=state.orders.filter(o=>{
    if(f.status==='active'&&!isActiveOrder(o))return false;
    if(!['all','active'].includes(f.status)&&o.status!==f.status)return false;
    if(f.priority!=='all'&&o.priority!==f.priority)return false;
    if(f.payment!=='all'&&o.payment!==f.payment)return false;
    if(f.assignee!=='all'&&o.assigneeId!==f.assignee)return false;
    if(f.delivery!=='all'&&o.deliveryType!==f.delivery)return false;
    if(f.category!=='all'&&!o.items.some(i=>productCategoryFor(i)===f.category))return false;
    if(f.deadline==='overdue'&&!isOverdue(o))return false;
    if(f.deadline==='today'&&o.dueDate!==todayISO())return false;
    if(f.deadline==='week'&&(!o.dueDate||o.dueDate<todayISO()||o.dueDate>dayISO(7)))return false;
    if(f.from&&o.dueDate<f.from)return false;
    if(f.to&&o.dueDate>f.to)return false;
    if(q&&!normalize(o.id+' '+customerFor(o).name+' '+o.items.map(i=>i.productName).join(' ')).includes(q))return false;
    return true;
  });
  if(ui.orderSort==='priority')orders.sort(prioritySort);
  else if(ui.orderSort==='deadline')orders.sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  else if(ui.orderSort==='recent')orders.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  else if(ui.orderSort==='value')orders.sort((a,b)=>orderTotal(b)-orderTotal(a));
  return orders;
}
function activeOrderFilterCount() { const f=ui.orderFilters;return ['priority','deadline','payment','category','assignee','delivery'].filter(k=>f[k]!=='all').length+Number(!!f.from)+Number(!!f.to); }
function renderOrders() {
  const list=filteredOrders();const maxPage=Math.max(1,Math.ceil(list.length/ui.orderPageSize));ui.orderPage=Math.max(1,Math.min(ui.orderPage,maxPage));
  const visible=list.slice((ui.orderPage-1)*ui.orderPageSize,ui.orderPage*ui.orderPageSize);
  const count=activeOrderFilterCount();
  return `<div class="page-heading"><div><div class="eyebrow">Operação da loja</div><h1>Compras</h1><p>Tudo o que foi comprado na loja ou cadastrado no atendimento.</p></div><div class="page-actions"><button class="btn secondary" onclick="exportOrdersCSV()">${ic('download')}Exportar</button><button class="btn primary" onclick="openNewOrder()">${ic('plus')}Novo pedido</button></div></div>
  <div class="order-overview-strip"><button class="${ui.orderFilters.status==='active'?'active':''}" onclick="setOrderFilter('status','active')"><b>${state.orders.filter(isActiveOrder).length}</b>Em aberto</button><button class="${ui.orderFilters.deadline==='overdue'?'active red':''}" onclick="setOrderFilter('deadline',ui.orderFilters.deadline==='overdue'?'all':'overdue')"><b>${state.orders.filter(isOverdue).length}</b>Atrasados</button><button class="${ui.orderFilters.deadline==='today'?'active':''}" onclick="setOrderFilter('deadline',ui.orderFilters.deadline==='today'?'all':'today')"><b>${state.orders.filter(o=>isActiveOrder(o)&&o.dueDate===todayISO()).length}</b>Para hoje</button><button class="${ui.orderFilters.status==='ready'?'active':''}" onclick="setOrderFilter('status','ready')"><b>${state.orders.filter(o=>o.status==='ready').length}</b>Prontos</button></div>
  <section class="panel orders-panel"><div class="toolbar"><div class="search-field order-search">${ic('search')}<input id="ordersSearch" value="${esc(ui.orderSearch)}" placeholder="Buscar pedido, cliente ou produto" oninput="searchOrders(this)"></div><button class="btn secondary" onclick="openOrderFilters()">${ic('filter')}Filtros${count?`<span class="button-count">${count}</span>`:''}</button><label class="sort-control">Ordenar por<select aria-label="Ordenar pedidos" onchange="ui.orderSort=this.value;ui.orderPage=1;render()"><option value="priority" ${attrSelected(ui.orderSort,'priority')}>Prioridade e prazo</option><option value="deadline" ${attrSelected(ui.orderSort,'deadline')}>Prazo de entrega</option><option value="recent" ${attrSelected(ui.orderSort,'recent')}>Mais recentes</option><option value="value" ${attrSelected(ui.orderSort,'value')}>Maior valor</option></select></label></div>
  <div class="tabs order-tabs">${[['active','Em aberto'],['all','Todos'],['new','Novos'],['waiting_art','Aguardando arte'],['production','Em produção'],['ready','Prontos'],['delivered','Entregues'],['cancelled','Canceladas']].map(([key,label])=>`<button class="tab ${ui.orderFilters.status===key?'active':''}" onclick="setOrderFilter('status','${key}')">${label}</button>`).join('')}</div>
  ${renderActiveOrderFilters()}
  <div class="priority-note">${ic('flag',16)}<span>${ui.orderSort==='priority'?'Fila priorizada: atrasados, prioridade, prazo e ordem de chegada.':'A fila está usando a ordenação selecionada.'}</span><button onclick="openQueueRules()">Entender a fila</button></div>
  ${ui.selectedOrders.size?renderBatchBar():''}
  ${list.length?`<div class="table-wrap"><table class="data-table orders-table"><thead><tr><th class="select-cell"><input type="checkbox" aria-label="Selecionar pedidos desta página" ${visible.length&&visible.every(o=>ui.selectedOrders.has(o.id))?'checked':''} onchange="selectVisibleOrders(this.checked)"></th><th>Pedido / produtos</th><th>Cliente</th><th>Entrega</th><th>Prioridade</th><th>Status</th><th class="align-right">Total</th><th></th></tr></thead><tbody>${visible.map(orderRow).join('')}</tbody></table></div>`:emptyState(state.orders.length?'Nenhuma compra encontrada':'Nenhuma compra ainda',state.orders.length?'Ajuste os filtros para ver outras compras.':'Quando alguém comprar na loja, a compra aparece aqui.',state.orders.length?`<button class="btn secondary" onclick="clearOrderFilters()">Limpar filtros</button>`:'')}
  <div class="pagination"><span>${list.length?`${(ui.orderPage-1)*ui.orderPageSize+1}–${Math.min(ui.orderPage*ui.orderPageSize,list.length)} de ${list.length} pedidos`:'0 pedidos'}</span><div><button class="icon-btn" ${ui.orderPage===1?'disabled':''} aria-label="Página anterior" onclick="changeOrderPage(-1)">${ic('chevronLeft',17)}</button><span>Página ${ui.orderPage} de ${maxPage}</span><button class="icon-btn" ${ui.orderPage===maxPage?'disabled':''} aria-label="Próxima página" onclick="changeOrderPage(1)">${ic('chevronRight',17)}</button></div></div></section>`;
}
function orderRow(order) { const c=customerFor(order),p=order.items[0];return `<tr class="${isOverdue(order)?'overdue-row':''}"><td class="select-cell"><input type="checkbox" aria-label="Selecionar ${order.id}" ${ui.selectedOrders.has(order.id)?'checked':''} onchange="toggleOrderSelection('${order.id}',this.checked)"></td><td><a class="row-main order-link" href="#/pedidos/${order.id}">${order.id}</a><span class="row-sub truncated" title="${esc(p.productName)}">${esc(p.productName)}${order.items.length>1?' + '+(order.items.length-1):''}</span></td><td><div class="cell-person">${avatar(c.name)}<span><span class="row-main">${esc(c.name)}</span><span class="row-sub">${ORIGEM[order.source]} · ${order.deliveryType==='pickup'?'retirada':'entrega'}</span>${order.customerId?'':'<span class="row-sub sem-conta">Sem conta vinculada</span>'}</span></div></td><td><span class="row-main">${fmtDate(order.dueDate)}</span>${deadlineLabel(order)}</td><td><select class="priority-select priority-${order.priority}" aria-label="Prioridade do pedido ${order.id}" onchange="updateOrderField('${order.id}','priority',this.value)">${Object.entries(PRIORITY).map(([key,p])=>`<option value="${key}" ${attrSelected(order.priority,key)}>${p.label}</option>`).join('')}</select></td><td>${orderStatusBadge(order.status)}<span class="row-sub payment-sub">${PAYMENT[order.payment].label}</span></td><td class="align-right"><b class="order-total">${money(orderTotal(order))}</b><span class="row-sub">${order.items.reduce((s,i)=>s+i.qty,0)} un.</span></td><td><a class="icon-btn" href="#/pedidos/${order.id}" aria-label="Ver pedido ${order.id}">${ic('chevronRight',17)}</a></td></tr>`; }
function searchOrders(input) { const pos=input.selectionStart;ui.orderSearch=input.value;ui.orderPage=1;ui.selectedOrders.clear();render();const next=$('ordersSearch');next.focus();next.setSelectionRange(pos,pos); }
function setOrderFilter(key,value) { ui.orderFilters[key]=value;if(key==='deadline'&&value!=='all')ui.orderFilters.status='active';ui.orderPage=1;ui.selectedOrders.clear();render(); }
function clearOrderFilters() { ui.orderFilters={status:'active',priority:'all',deadline:'all',payment:'all',category:'all',assignee:'all',delivery:'all',from:'',to:''};ui.orderSearch='';ui.orderPage=1;ui.selectedOrders.clear();render(); }
function changeOrderPage(change) { ui.orderPage+=change;render(); }
function toggleOrderSelection(id,checked) { checked?ui.selectedOrders.add(id):ui.selectedOrders.delete(id);render(); }
function selectVisibleOrders(checked) { const list=filteredOrders().slice((ui.orderPage-1)*ui.orderPageSize,ui.orderPage*ui.orderPageSize);list.forEach(o=>checked?ui.selectedOrders.add(o.id):ui.selectedOrders.delete(o.id));render(); }
function renderBatchBar() { return `<div class="batch-bar"><b>${ui.selectedOrders.size} ${ui.selectedOrders.size===1?'pedido selecionado':'pedidos selecionados'}</b><select id="bulkPriority" aria-label="Definir prioridade dos selecionados"><option value="">Alterar prioridade</option>${Object.entries(PRIORITY).map(([key,p])=>`<option value="${key}">${p.label}</option>`).join('')}</select><button class="btn small primary" onclick="applyBulkPriority()">Aplicar</button><button class="btn small ghost" onclick="ui.selectedOrders.clear();render()">Limpar seleção</button></div>`; }
function applyBulkPriority() { const priority=$('bulkPriority').value;if(!PRIORITY[priority])return toast('Escolha uma prioridade.','error');let count=0;state.orders.forEach(order=>{if(ui.selectedOrders.has(order.id)){order.priority=priority;orderLog(order,'Prioridade alterada para '+PRIORITY[priority].label.toLowerCase()+'.');count++;}});ui.selectedOrders.clear();saveState('Prioridades atualizadas.');render(); }
function renderActiveOrderFilters() {
  const f=ui.orderFilters,labels={priority:f.priority!=='all'?PRIORITY[f.priority]?.label:'',deadline:{overdue:'Atrasados',today:'Entrega hoje',week:'Próximos 7 dias'}[f.deadline],payment:f.payment!=='all'?PAYMENT[f.payment]?.label:'',category:f.category!=='all'?f.category:'',assignee:f.assignee!=='all'?state.users.find(u=>u.id===f.assignee)?.name:'',delivery:{pickup:'Retirada',delivery:'Entrega'}[f.delivery],from:f.from?'A partir de '+fmtDate(f.from):'',to:f.to?'Até '+fmtDate(f.to):''};
  const keys=Object.keys(labels).filter(key=>labels[key]);if(!keys.length)return '';
  return `<div class="active-filters">${keys.map(key=>`<button class="filter-chip" onclick="setOrderFilter('${key}','${['from','to'].includes(key)?'':'all'}')">${esc(labels[key])}${ic('x',12)}</button>`).join('')}<button class="text-button" onclick="clearOrderFilters()">Limpar todos</button></div>`;
}
function openOrderFilters() { const f=ui.orderFilters;openDrawer({title:'Filtrar pedidos',subtitle:'Combine critérios para encontrar o que precisa.',body:`<form id="orderFiltersForm" onsubmit="applyOrderFilters(event)"><div class="form-grid"><label class="field full">Status<select name="status"><option value="all" ${attrSelected(f.status,'all')}>Todos os pedidos</option><option value="active" ${attrSelected(f.status,'active')}>Todos em aberto</option>${Object.entries(ORDER_STATUS).map(([k,s])=>`<option value="${k}" ${attrSelected(f.status,k)}>${s.label}</option>`).join('')}</select></label><label class="field">Prioridade<select name="priority"><option value="all">Todas</option>${Object.entries(PRIORITY).map(([k,p])=>`<option value="${k}" ${attrSelected(f.priority,k)}>${p.label}</option>`).join('')}</select></label><label class="field">Prazo<select name="deadline">${[['all','Qualquer prazo'],['overdue','Atrasados'],['today','Para hoje'],['week','Próximos 7 dias']].map(([k,l])=>`<option value="${k}" ${attrSelected(f.deadline,k)}>${l}</option>`).join('')}</select></label><label class="field">Pagamento<select name="payment"><option value="all">Todos</option>${Object.entries(PAYMENT).map(([k,p])=>`<option value="${k}" ${attrSelected(f.payment,k)}>${p.label}</option>`).join('')}</select></label><label class="field">Categoria<select name="category"><option value="all">Todas</option>${getProductCategories().map(c=>`<option ${attrSelected(f.category,c)}>${esc(c)}</option>`).join('')}</select></label><label class="field">Responsável<select name="assignee"><option value="all">Todos</option>${state.users.filter(u=>u.role!=='cliente').map(u=>`<option value="${u.id}" ${attrSelected(f.assignee,u.id)}>${esc(u.name)}</option>`).join('')}</select></label><label class="field">Recebimento<select name="delivery"><option value="all">Todos</option><option value="pickup" ${attrSelected(f.delivery,'pickup')}>Retirada</option><option value="delivery" ${attrSelected(f.delivery,'delivery')}>Entrega</option></select></label><label class="field">Entrega a partir de<input type="date" name="from" value="${f.from}"></label><label class="field">Entrega até<input type="date" name="to" value="${f.to}"></label></div></form>`,footer:`<button class="btn secondary" onclick="closeDrawer();clearOrderFilters()">Limpar filtros</button><button class="btn primary" type="submit" form="orderFiltersForm">Aplicar filtros</button>`}); }
function applyOrderFilters(event) { event.preventDefault();const data=Object.fromEntries(new FormData(event.target));if(data.from&&data.to&&data.from>data.to)return toast('A data final deve ser igual ou posterior à inicial.','error');ui.orderFilters=data;ui.orderPage=1;ui.selectedOrders.clear();closeDrawer();render(); }

function renderOrderDetail(id) {
  const order=state.orders.find(o=>o.id===id);if(!order)return emptyState('Pedido não encontrado','Este pedido não está disponível no painel.',`<button class="btn primary" onclick="go('pedidos')">Voltar aos pedidos</button>`);
  const c=customerFor(order),total=orderTotal(order),assignee=state.users.find(u=>u.id===order.assigneeId);
  return `<div class="breadcrumbs"><a href="#/pedidos">Compras</a>${ic('chevronRight',14)}<span>${order.id}</span></div><div class="page-heading"><div><div class="eyebrow">Recebido em ${fmtDateTime(order.createdAt)}</div><h1>Pedido ${order.id}</h1><div class="heading-badges">${orderStatusBadge(order.status)}${priorityBadge(order.priority)}${isOverdue(order)?statusBadge('Prazo ultrapassado','red'):''}</div></div><div class="page-actions"><button class="btn secondary" onclick="go('pedidos')">Voltar às compras</button><button class="btn primary" onclick="openOrderContact('${id}')">${ic('message')}Falar com cliente</button></div></div>
  ${renderTrilha(order)}
  ${isOverdue(order)?`<div class="overdue-callout">${ic('alert')}<div><b>Este pedido está atrasado.</b><p>A entrega estava prevista para ${fmtDate(order.dueDate)}. Revise o prazo e alinhe a próxima etapa com o cliente.</p></div><button class="btn small secondary" onclick="$('orderDueDate').focus()">Revisar prazo</button></div>`:''}
  <div class="order-detail-grid"><div class="order-detail-main"><section class="panel"><div class="panel-head"><div><h2>Itens do pedido</h2><p>${plural(order.items.reduce((s,i)=>s+i.qty,0),'unidade','unidades')} · ${order.items.length} ${order.items.length===1?'produto':'produtos'}</p></div>${!pode('vendas')?'':`<button class="btn ghost small" onclick="openOrderItems('${id}')">${ic('edit',16)}Editar itens</button>`}</div><div class="order-items">${order.items.map(item=>{const p=state.products.find(p=>p.id===item.productId);return `<article class="order-item"><img src="${esc(item.image||productImage(p))}" alt="${esc(item.productName)}"><div class="order-item-info"><b>${esc(item.productName)}</b><div class="order-item-options">${item.color?`<span><i style="background:${/^#[0-9a-f]{6}$/i.test(item.color)?item.color:'#888'}"></i>${colorLabel(item.color)}</span>`:''}${item.text?`<span>Texto: <strong>${esc(item.text)}</strong></span>`:''}${item.font?`<span>Fonte: ${esc(item.font)}</span>`:''}</div>${item.fileName?`<span class="file-note">${ic('file',13)}${esc(item.fileName)} <small>referência do pedido</small></span>`:''}${item.notes?`<p class="muted">${esc(item.notes)}</p>`:''}<small>${item.qty} × ${money(item.unitPrice)}</small></div><b>${money(item.qty*item.unitPrice)}</b></article>`;}).join('')}</div><div class="order-pricing"><div class="summary-line"><span>Produtos</span><b>${money(order.items.reduce((s,i)=>s+i.qty*i.unitPrice,0))}</b></div><div class="summary-line"><span>Frete</span><b>${money(order.shipping)}</b></div>${order.discount?`<div class="summary-line"><span>${order.coupon?'Cupom '+esc(order.coupon):'Desconto'}</span><b>− ${money(order.discount)}</b></div>`:''}<div class="summary-line total-line"><span>Total do pedido</span><b>${money(total)}</b></div></div></section>
  <section class="panel"><div class="panel-head"><div><h2>Observações e produção</h2><p>Informações para quem vai preparar o pedido</p></div></div><form class="panel-body" onsubmit="saveOrderNotes(event,'${id}')"><label class="field">Observação interna<textarea id="orderNotes" rows="3" maxlength="2000" placeholder="Registre os detalhes importantes para a equipe...">${esc(order.notes)}</textarea><span class="help">Estas observações ficam no painel.</span></label><button class="btn secondary" type="submit">${ic('save',16)}Salvar observação</button></form></section>
  <section class="panel"><div class="panel-head"><div><h2>Histórico do pedido</h2><p>Alterações registradas pela equipe</p></div></div><div class="timeline">${order.timeline.map(t=>`<div class="timeline-item"><span class="timeline-dot"></span><div><p>${esc(t.text)}</p><time>${fmtDateTime(t.at)}</time></div></div>`).join('')}</div></section></div>
  <aside class="order-detail-side"><section class="panel"><div class="panel-head"><h2>Gerenciar pedido</h2>${ic('settings',18)}</div><div class="panel-body"><label class="field">Etapa do pedido<select aria-label="Etapa do pedido" onchange="updateOrderField('${id}','status',this.value)">${Object.entries(ORDER_STATUS).map(([key,s])=>`<option value="${key}" ${attrSelected(order.status,key)}>${s.label}</option>`).join('')}</select></label><label class="field">Prioridade<select aria-label="Prioridade do pedido" onchange="updateOrderField('${id}','priority',this.value)">${Object.entries(PRIORITY).map(([key,p])=>`<option value="${key}" ${attrSelected(order.priority,key)}>${p.label}</option>`).join('')}</select></label><label class="field">Prazo de entrega<input id="orderDueDate" type="date" value="${order.dueDate}" onchange="updateOrderField('${id}','dueDate',this.value)"></label><div class="field">Responsável${seletorEquipe('responsavel',order.assigneeId,'compras',v=>updateOrderField(id,'assigneeId',v))}</div><label class="field">Código de rastreio<input maxlength="40" value="${esc(order.trackingCode)}" placeholder="Aparece para o cliente" onchange="updateOrderField('${id}','trackingCode',this.value.trim())"></label><div class="info-callout compact">Etapa, prazo, pagamento e rastreio aparecem na conta do cliente.</div></div></section>
  <section class="panel"><div class="panel-head"><h2>Cliente</h2>${ic('user',18)}</div><div class="panel-body"><div class="user-meta">${avatar(c.name)}<div><b>${esc(c.name)}</b><small>${esc(c.email||'E-mail não informado')}</small></div></div><div class="details-list"><div><span>Contato</span><b>${esc(suPhoneLabel(c.phone)||'Não informado')}</b></div><div><span>Origem</span><b>${ORIGEM[order.source]}</b></div><div><span>Recebimento</span><b>${order.deliveryType==='pickup'?'Retirada na loja':'Entrega'+(order.shippingMethod?' · '+esc(order.shippingMethod):'')}</b></div></div>${order.address?`<p class="su-address">${esc(enderecoTexto(order.address))}</p>`:''}${vinculoHTML(order,c)}</div></section>
  <section class="panel"><div class="panel-head"><h2>Pagamento</h2>${paymentBadge(order.payment)}</div><div class="panel-body"><div class="details-list"><div><span>Forma</span><b>${{pix:'Pix',cartao:'Cartão'+(order.installments>1?' em '+order.installments+'x':''),boleto:'Boleto'}[order.method]||'Combinada no atendimento'}</b></div>${order.coupon?`<div><span>Cupom</span><b>${esc(order.coupon)}</b></div>`:''}</div><label class="field">Situação do pagamento<select aria-label="Situação do pagamento" ${!pode('vendas')?'disabled':''} onchange="updateOrderField('${id}','payment',this.value)">${Object.entries(PAYMENT).map(([key,p])=>`<option value="${key}" ${attrSelected(order.payment,key)}>${p.label}</option>`).join('')}</select></label><div class="summary-line"><span>Valor registrado</span><b>${money(order.paidAmount||0)}</b></div><div class="summary-line"><span>A receber</span><b>${money(remainingAmount(order))}</b></div>${order.payment==='paid'&&pode('vendas')?`<button class="btn secondary full" type="button" onclick="sendReceipt('${id}')">${ic('mail',16)}Enviar comprovante por e-mail</button>`:''}${order.site?'<p class="help">Compra simulada: nenhum valor foi cobrado.</p>':''}</div></section>
  ${!pode('vendas')?'':`<button class="btn secondary full" onclick="duplicateOrder('${id}')">${ic('copy',16)}Duplicar como novo pedido</button>`}
  ${order.status!=='cancelled'?`<button class="btn ghost danger-text full" onclick="cancelOrder('${id}')">${ic('x',16)}Cancelar pedido</button>`:`<button class="btn secondary full" onclick="updateOrderField('${id}','status','new')">${ic('refresh',16)}Reabrir pedido</button>`}</aside></div>`;
}
/** Etapas do pedido no topo: clicar muda a etapa. */
function renderTrilha(order) {
  if(order.status==='cancelled')return '';
  const etapas=['new','waiting_art','approved','production','ready','delivered'],atual=etapas.indexOf(order.status);
  return `<div class="trilha" role="group" aria-label="Etapas do pedido">${etapas.map((s,i)=>`<button type="button" class="${i<atual?'feita':i===atual?'atual':''}" ${i===atual?'aria-current="step"':''} onclick="updateOrderField('${order.id}','status','${s}')"><span>${i<atual?ic('check',18):ic(ORDER_STATUS[s].icon,18)}</span>${ORDER_STATUS[s].label}</button>`).join('')}</div>`;
}
function orderLog(order,text) { order.timeline.unshift({at:new Date().toISOString(),text});order.novos.push(text); }
function updateOrderField(id,field,value) {
  const order=state.orders.find(o=>o.id===id);if(!order)return;
  if(field==='status'&&!ORDER_STATUS[value]||field==='priority'&&!PRIORITY[value]||field==='payment'&&!PAYMENT[value])return;
  if(field==='dueDate'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||isNaN(parsedDate(value))))return toast('Informe uma data válida.','error');
  if(field==='assigneeId'&&value&&!state.users.some(u=>u.id===value&&u.role!=='cliente'&&u.status==='active'))return;
  if(!['status','priority','payment','dueDate','assigneeId','trackingCode'].includes(field))return;
  if(order[field]===value)return;
  if(field==='status'&&value==='cancelled'){
    const statusSelect=document.querySelector('[aria-label="Etapa do pedido"]');
    if(statusSelect)statusSelect.value=order.status;
    cancelOrder(id);return;
  }
  order[field]=value;
  let text;
  if(field==='priority')text='Prioridade alterada para '+PRIORITY[value].label.toLowerCase()+'.';
  if(field==='status')text='Etapa alterada para '+ORDER_STATUS[value].label.toLowerCase()+'.';
  if(field==='payment'){order.paidAmount=value==='paid'?orderTotal(order):value==='partial'?Number((orderTotal(order)/2).toFixed(2)):0;text='Pagamento registrado como '+PAYMENT[value].label.toLowerCase()+'.';}
  if(field==='dueDate')text='Prazo de entrega atualizado para '+fmtDate(value)+'.';
  if(field==='assigneeId')text=value?'Responsável alterado para '+state.users.find(u=>u.id===value).name+'.':'Responsável removido.';
  if(field==='trackingCode')text=value?'Código de rastreio: '+value+'.':'Código de rastreio removido.';
  orderLog(order,text);saveState('Pedido atualizado.');render();
  if(field==='payment'&&value==='paid'&&customerFor(order).email)sendReceipt(id);
}
// Comprovante de compra por e-mail (pedido pago).
async function sendReceipt(id) {
  const order=state.orders.find(o=>o.id===id);if(!order)return;
  if(!window.QuartzoLocal)return toast('O envio de e-mails ainda não está ativado.','warning');
  const c=customerFor(order);
  try{
    const {email}=await window.QuartzoLocal('comprovante',{para:c.email,nome:c.name,pedido:{codigo:order.id,data:order.createdAt,frete:Number(order.shipping||0),desconto:Number(order.discount||0),itens:order.items.map(i=>({nome:i.productName,qtd:Number(i.qty),preco:Number(i.unitPrice),detalhe:[i.color&&colorLabel(i.color),i.text].filter(Boolean).join(' · ')})),simulado:Boolean(order.site)}});
    orderLog(order,'Comprovante enviado para '+email+'.');saveState('Comprovante enviado para '+email+'.');render();
  }catch(e){toast('O comprovante não foi enviado: '+e.message,'error');}
}
function saveOrderNotes(event,id) { event.preventDefault();const order=state.orders.find(o=>o.id===id);order.notes=$('orderNotes').value.trim();orderLog(order,'Observação interna atualizada.');saveState('Observação salva.');render(); }
function cancelOrder(id) { const order=state.orders.find(o=>o.id===id);confirmAction({title:'Cancelar '+id+'?',body:`O pedido sairá da fila de produção e ficará disponível no histórico. Você poderá reabri-lo pelo painel.`,label:'Cancelar pedido',danger:true,onConfirm:()=>{order.status='cancelled';orderLog(order,'Pedido cancelado pela equipe.');saveState('Pedido cancelado.');render();}}); }
function duplicateOrder(id) { const original=state.orders.find(o=>o.id===id);openNewOrder(original); }
function openOrderContact(id) {
  const order=state.orders.find(o=>o.id===id),c=customerFor(order);
  const message=`Olá, ${c.name.split(' ')[0]}! Aqui é da Quartzo. Sobre seu pedido ${order.id}: ${ORDER_STATUS[order.status].label.toLowerCase()}. Prazo previsto: ${fmtDate(order.dueDate)}. Podemos confirmar os detalhes?`;
  openModal({title:'Conversar com o cliente',subtitle:order.id+' · '+c.name,body:`<form id="orderContactForm" onsubmit="openCustomerWhatsApp(event)"><label class="field">WhatsApp do cliente<input name="number" id="customerWhatsApp" type="tel" required value="${esc(c.phone||'')}" placeholder="DDD e número"></label><label class="field">Mensagem<textarea name="message" rows="5" required>${esc(message)}</textarea></label><p class="help">Revise o número e a mensagem antes de abrir a conversa. Este painel não envia mensagens automaticamente.</p></form>`,footer:`<button class="btn secondary" onclick="closeModal()">Voltar</button><button class="btn primary" type="submit" form="orderContactForm">${ic('message')}Abrir WhatsApp</button>`});
}
function openCustomerWhatsApp(event) { event.preventDefault();const f=new FormData(event.target);let phone=String(f.get('number')).replace(/\D/g,'');if(phone.length===10||phone.length===11)phone='55'+phone;if(!/^\d{12,15}$/.test(phone))return toast('Informe o WhatsApp com DDD e número.','error');window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(f.get('message')),'_blank','noopener,noreferrer'); }

function colorLabel(c) { return {'#ffffff':'Branco','#171717':'Preto','#fff6e6':'Creme','#ffc8d9':'Rosa claro','#ff007a':'Magenta','#00c8ff':'Ciano','#ffd600':'Amarelo','#188a45':'Verde','#d73f50':'Vermelho','#f2eee5':'Off-white','#bc8d65':'Caramelo','#355840':'Verde escuro','#9d503a':'Marrom'}[c]||esc(c)||'A definir'; }
function openOrderItems(id) { const order=state.orders.find(o=>o.id===id);openModal({title:'Editar itens de '+id,size:'lg',body:`<form id="orderItemsForm" onsubmit="saveOrderItems(event,'${id}')">${order.items.map((item,i)=>`<div class="edit-order-item"><h3>${esc(item.productName)}</h3><div class="form-grid three"><label class="field">Quantidade<input name="qty_${i}" type="number" required min="1" max="10000" value="${item.qty}"></label><label class="field">Valor unitário (R$)<input name="price_${i}" type="number" required min="0" step="0.01" value="${item.unitPrice}"></label><label class="field">Cor<select name="color_${i}">${[...new Set([item.color,...(state.products.find(p=>p.id===item.productId)?.colors||[])])].map(c=>`<option value="${c}" ${attrSelected(item.color,c)}>${colorLabel(c)}</option>`).join('')}</select></label></div><label class="field">Texto de personalização<input name="text_${i}" maxlength="45" value="${esc(item.text)}"></label></div>`).join('')}<div class="form-grid"><label class="field">Frete (R$)<input type="number" name="shipping" min="0" step="0.01" required value="${order.shipping}"></label><label class="field">Desconto (R$)<input type="number" name="discount" min="0" step="0.01" required value="${order.discount}"></label></div></form>`,footer:`<button class="btn secondary" onclick="closeModal()">Cancelar</button><button class="btn primary" type="submit" form="orderItemsForm">Salvar itens</button>`}); }
function saveOrderItems(event,id) { event.preventDefault();const order=state.orders.find(o=>o.id===id),f=new FormData(event.target);const items=order.items.map((item,i)=>({...item,qty:Number(f.get('qty_'+i)),unitPrice:Number(f.get('price_'+i)),color:String(f.get('color_'+i)),text:String(f.get('text_'+i)).trim()}));const shipping=Number(f.get('shipping')),discount=Number(f.get('discount'));if(items.some(i=>!Number.isInteger(i.qty)||i.qty<1||!Number.isFinite(i.unitPrice)||i.unitPrice<0)||discount>items.reduce((s,i)=>s+i.qty*i.unitPrice,0)+shipping)return toast('Confira os valores. O desconto não pode superar o total.','error');order.items=items;order.shipping=shipping;order.discount=discount;if(order.payment==='paid')order.paidAmount=orderTotal(order);else if(order.payment==='partial')order.paidAmount=Math.min(order.paidAmount,orderTotal(order));orderLog(order,'Itens e valores do pedido atualizados.');saveState('Itens atualizados.');closeModal();render(); }
function exportOrdersCSV() { const orders=filteredOrders();const safe=value=>{let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const rows=[['Pedido','Cliente','Origem','Criado em','Entrega','Prioridade','Status','Pagamento','Total'],...orders.map(o=>[o.id,customerFor(o).name,ORIGEM[o.source],fmtDateTime(o.createdAt),fmtDate(o.dueDate),PRIORITY[o.priority].label,ORDER_STATUS[o.status].label,PAYMENT[o.payment].label,orderTotal(o).toFixed(2).replace('.',',')])];downloadText('Quartzo_Pedidos_'+todayISO()+'.csv','\ufeff'+rows.map(row=>row.map(safe).join(';')).join('\r\n'),'text/csv;charset=utf-8');toast(orders.length+' pedidos preparados para exportação.'); }
// Tudo o que espera alguém da equipe.
function pendencias() {
  return [
    ...state.orders.filter(o=>isOverdue(o)||['new','waiting_art'].includes(o.status)).sort(prioritySort).map(o=>({icone:isOverdue(o)?'alert':o.status==='new'?'bag':'image',titulo:o.id+' · '+customerFor(o).name,texto:isOverdue(o)?'Prazo ultrapassado.':o.status==='new'?'Compra nova para conferir.':'O cliente ainda precisa enviar ou aprovar a arte.',rodape:ORDER_STATUS[o.status].label+' · '+PAYMENT[o.payment].label,rota:'pedidos/'+o.id})),
    ...state.quotes.filter(q=>q.status==='new').map(q=>({icone:'file',titulo:q.code+' · '+q.name,texto:'Orçamento esperando resposta.',rodape:q.service+' · '+fmtDateTime(q.created_at),rota:'orcamentos/'+q.code})),
    ...state.tickets.filter(t=>t.status==='open').map(t=>({icone:'message',titulo:t.code+' · '+contaDe(t.conta).name,texto:t.subject,rodape:'Chamado · '+fmtDateTime(t.updated_at),rota:'suporte/'+t.id})),
  ];
}
function openNotifications() { const lista=pendencias();openDrawer({title:'Precisa de atenção',subtitle:lista.length===1?'1 pendência':lista.length+' pendências',body:lista.length?`<div class="notification-list">${lista.map(n=>`<button class="notification-item" onclick="go('${esc(n.rota)}')"><span class="notification-icon">${ic(n.icone,19)}</span><span><b>${esc(n.titulo)}</b><p>${esc(n.texto)}</p><small>${esc(n.rodape)}</small></span>${ic('chevronRight',15)}</button>`).join('')}</div>`:emptyState('Tudo em dia','Nenhuma compra, orçamento ou chamado esperando.'),footer:`<button class="btn primary full" onclick="filterOrdersQuick();closeDrawer()">Ver compras</button>`}); }

function initializeAdmin() {
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=ic(el.dataset.icon));
  $('quartzoLogo').src=assets.logo;
  // Produtos e configurações que este navegador guardava antes de o painel usar o servidor (lidos uma única vez).
  let saved=null;
  if(!localStorage.getItem('quartzo-admin-importado'))try { saved=JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch {}
  state=createInitialState(saved);
  state.settings.promos=Object.fromEntries(Object.entries(window.PROMOCOES).filter(([id])=>!EXEMPLOS_REMOVIDOS[id]));
  if(Array.isArray(saved?.products)){
    state.products=saved.products.filter(p=>EXEMPLOS_REMOVIDOS[p.id]!==p.name);
    state.products.push(...getSeedProducts().filter(p=>!state.products.some(x=>x.id===p.id)));
  }
  let theme='light';try{const stored=localStorage.getItem('quartzo-admin-theme');if(['light','dark'].includes(stored))theme=stored;}catch{}
  setTheme(theme);
  $('page').innerHTML='<p class="muted">Carregando o painel…</p>';
}
initializeAdmin();

