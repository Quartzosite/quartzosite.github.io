// Painel: seletor de pessoa/produto, equipe com permissões e visão geral.
// Usa state, ui, $, esc, money, ic, openModal... de painel.js e os dados lidos em painel-gestao.js.

// ---------- permissões (o servidor confere de novo em cada rota: dev/rotas-painel.js) ----------
const AREAS_PAINEL = {
  compras: ['bag', 'Compras', 'Ver pedidos e mudar etapa, prazo e rastreio'],
  vendas: ['tag', 'Vendas e valores', 'Registrar vendas, mudar valores e pagamentos, ver faturamento'],
  orcamentos: ['file', 'Orçamentos', 'Ver e responder pedidos de orçamento'],
  suporte: ['message', 'Suporte', 'Responder e distribuir chamados'],
  clientes: ['users', 'Clientes', 'Ver e editar cadastros de clientes'],
  produtos: ['box', 'Produtos', 'Cadastrar e publicar produtos'],
  filtros: ['filter', 'Filtros do catálogo', 'Organizar os filtros da loja'],
  cupons: ['tag', 'Cupons', 'Criar e editar descontos'],
  configuracoes: ['settings', 'Configurações', 'Contatos, horários, compras pelo site e promoções'],
};
const PADRAO_CARGO = { admin: Object.keys(AREAS_PAINEL), atendimento: ['compras', 'vendas', 'orcamentos', 'suporte', 'clientes'], producao: ['compras'] };
const PAGINA_AREA = { pedidos: 'compras', orcamentos: 'orcamentos', suporte: 'suporte', usuarios: 'clientes', produtos: 'produtos', filtros: 'filtros', cupons: 'cupons', configuracoes: 'configuracoes', equipe: 'admin' };
const ehAdmin = () => state.me?.role === 'admin';
const pode = (area) => ehAdmin() || Boolean(state.me?.permissoes?.includes(area));
const podeVer = (pagina) => !PAGINA_AREA[pagina] || (PAGINA_AREA[pagina] === 'admin' ? ehAdmin() : pode(PAGINA_AREA[pagina]));
const equipe = () => state.users.filter((u) => u.role !== 'cliente').sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
const equipeAtiva = (area) => equipe().filter((u) => u.status === 'active' && (!area || u.permissoes.includes(area)));

// ---------- seletor (pessoa, produto...) ----------
// seletor('id', { valor, opcoes: () => [{ id, titulo, sub, avatar | img | icone, direita }], escolher: (id) => {}, vazio, buscar })
const seletores = {};
const figuraSeletor = (o) => o.img ? `<img src="${esc(o.img)}" alt="">` : o.icone ? `<span class="sel-ic">${ic(o.icone, 18)}</span>` : avatar(o.avatar || o.titulo);
function seletor(id, cfg) {
  seletores[id] = cfg;
  return `<div class="sel" id="sel-${id}">${botaoSeletor(id)}</div>`;
}
function botaoSeletor(id) {
  const cfg = seletores[id], o = cfg.opcoes().find((x) => String(x.id) === String(cfg.valor));
  return `<button type="button" class="sel-btn ${o ? '' : 'vazio'}" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(cfg.rotulo || 'Selecionar')}" ${cfg.desligado ? 'disabled' : ''} onclick="abrirSeletor('${id}')">${o ? figuraSeletor(o) : `<span class="sel-ic">${ic(cfg.icone || 'user', 18)}</span>`}<span class="sel-txt"><b>${esc(o ? o.titulo : cfg.vazio || 'Selecione')}</b>${o?.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o?.direita ? `<em>${esc(o.direita)}</em>` : ''}${ic('chevron', 16)}</button>`;
}
let seletorAberto = '', seletorFoco = 0;
function abrirSeletor(id) {
  if (seletorAberto === id) return fecharSeletor();
  fecharSeletor(false);
  seletorAberto = id;
  seletorFoco = 0;
  const cfg = seletores[id], pop = document.createElement('div');
  pop.className = 'sel-pop';
  pop.id = 'selPop';
  pop.innerHTML = `<label class="search-field">${ic('search')}<input id="selBusca" autocomplete="off" placeholder="${esc(cfg.buscar || 'Buscar')}" aria-label="${esc(cfg.buscar || 'Buscar')}"></label><div class="sel-lista" role="listbox" id="selLista"></div>`;
  document.body.append(pop);
  $('sel-' + id).querySelector('button').setAttribute('aria-expanded', 'true');
  desenharSeletor();
  posicionarSeletor();
  $('selBusca').addEventListener('input', () => { seletorFoco = 0; desenharSeletor(); posicionarSeletor(); });
  $('selBusca').focus();
}
function opcoesFiltradas() {
  const q = normalize($('selBusca').value.trim());
  return seletores[seletorAberto].opcoes().filter((o) => !q || normalize([o.titulo, o.sub, o.chave].join(' ')).includes(q));
}
function desenharSeletor() {
  const cfg = seletores[seletorAberto], lista = opcoesFiltradas();
  seletorFoco = Math.max(0, Math.min(seletorFoco, lista.length - 1));
  $('selLista').innerHTML = lista.length ? lista.map((o, i) => `<button type="button" role="option" class="sel-op ${i === seletorFoco ? 'foco' : ''}" aria-selected="${String(o.id) === String(cfg.valor)}" data-op="${esc(o.id)}">${figuraSeletor(o)}<span class="sel-txt"><b>${esc(o.titulo)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.direita ? `<em>${esc(o.direita)}</em>` : ''}${String(o.id) === String(cfg.valor) ? `<i>${ic('check', 17)}</i>` : ''}</button>`).join('') : '<p class="muted">Nada encontrado.</p>';
  $('selLista').querySelector('.foco')?.scrollIntoView({ block: 'nearest' });
}
function posicionarSeletor() {
  const b = $('sel-' + seletorAberto)?.getBoundingClientRect(), pop = $('selPop');
  if (!b || !pop) return;
  const largura = Math.min(Math.max(b.width, 300), innerWidth - 24), altura = Math.min(380, pop.scrollHeight || 380), abaixo = innerHeight - b.bottom - 14;
  pop.style.width = largura + 'px';
  pop.style.left = Math.max(12, Math.min(b.left, innerWidth - largura - 12)) + 'px';
  const emCima = abaixo < Math.min(altura, 260) && b.top > abaixo;
  pop.style.maxHeight = Math.min(380, emCima ? b.top - 14 : abaixo) + 'px';
  pop.style.top = emCima ? '' : b.bottom + 6 + 'px';
  pop.style.bottom = emCima ? innerHeight - b.top + 6 + 'px' : '';
}
function fecharSeletor(devolverFoco = true) {
  if (!seletorAberto) return;
  const botao = $('sel-' + seletorAberto)?.querySelector('button');
  $('selPop')?.remove();
  seletorAberto = '';
  botao?.setAttribute('aria-expanded', 'false');
  if (devolverFoco) botao?.focus();
}
function escolherSeletor(valor) {
  const id = seletorAberto, cfg = seletores[id];
  cfg.valor = valor;
  fecharSeletor();
  if ($('sel-' + id)) $('sel-' + id).innerHTML = botaoSeletor(id);
  cfg.escolher(valor);
}
document.addEventListener('click', (e) => {
  const op = e.target.closest?.('[data-op]');
  if (op && seletorAberto) return escolherSeletor(op.dataset.op);
  if (seletorAberto && !e.target.closest?.('#selPop,.sel')) fecharSeletor(false);
});
// Na captura: com a lista aberta, Esc e setas são dela (e não da janela por baixo).
document.addEventListener('keydown', (e) => {
  if (!seletorAberto) return;
  if (!['Escape', 'ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(e.key)) return;
  e.stopPropagation();
  if (e.key === 'Tab') return fecharSeletor();
  e.preventDefault();
  if (e.key === 'Escape') return fecharSeletor();
  if (e.key === 'Enter') { const o = opcoesFiltradas()[seletorFoco]; if (o) escolherSeletor(String(o.id)); return; }
  seletorFoco += e.key === 'ArrowDown' ? 1 : -1;
  desenharSeletor();
}, true);
addEventListener('resize', () => { if (seletorAberto) posicionarSeletor(); });
document.addEventListener('scroll', (e) => { if (seletorAberto && !e.target.closest?.('#selPop')) posicionarSeletor(); }, true);

const opcaoPessoa = (u) => ({ id: u.id, titulo: u.name, sub: u.role === 'cliente' ? u.email : suRole(u.role).label, chave: u.email + ' ' + u.phone, avatar: u.name });
const opcaoProduto = (p) => ({ id: p.id, titulo: p.name, sub: p.category, chave: p.sku, img: productImage(p), direita: money(promoPrice(p, state.settings.promos[p.id] || 0)) });
/** Responsável: pessoas da equipe com a área, mais "Sem responsável". */
function seletorEquipe(id, valor, area, escolher) {
  const atual = state.users.find((u) => u.id === valor), lista = equipeAtiva(area);
  return seletor(id, { valor: valor || '', rotulo: 'Responsável', buscar: 'Buscar na equipe', escolher, opcoes: () => [{ id: '', titulo: 'Sem responsável', icone: 'user' }, ...(atual && !lista.includes(atual) ? [atual] : []).concat(lista).map(opcaoPessoa)] });
}

// ---------- equipe ----------
const CARGO_ICONE = { admin: 'shield', atendimento: 'message', producao: 'printer' };
function renderEquipe() {
  const time = equipe();
  const cartao = (u) => {
    const own = u.id === state.currentUserId, id = esc(u.id), chamados = state.tickets.filter((t) => t.assignee === u.id && t.status !== 'closed').length, pedidos = state.orders.filter((o) => o.assigneeId === u.id && isActiveOrder(o)).length;
    return `<article class="eq-card ${u.status === 'blocked' ? 'off' : ''}"><header>${avatar(u.name)}<div><h3>${esc(u.name)}${own ? '<span class="su-own-label">Você</span>' : ''}</h3><p title="${esc(u.email)}">${esc(u.email)}</p>${u.status === 'active' && !u.confirmado ? statusBadge(window.QuartzoSemEmail ? 'Aguardando o cadastro' : 'Convite enviado', 'amber') : situacaoUsuario(u)}</div></header>
      <div class="eq-cargo cargo-${u.role}">${ic(CARGO_ICONE[u.role], 17)}<b>${suRole(u.role).label}</b>${u.personalizada ? '<small>permissões próprias</small>' : ''}</div>
      <div class="eq-areas">${u.role === 'admin' ? '<span>Acesso completo</span>' : u.permissoes.map((a) => `<span>${AREAS_PAINEL[a][1]}</span>`).join('')}</div>
      <dl><div><dt>Chamados</dt><dd>${chamados}</dd></div><div><dt>Pedidos</dt><dd>${pedidos}</dd></div><div><dt>Último acesso</dt><dd>${u.lastLogin ? fmtDate(u.lastLogin) : '—'}</dd></div></dl>
      <footer><button class="btn secondary" onclick="openFuncionario('${id}')">${ic('edit', 16)}Editar e permissões</button><button class="icon-btn" title="${own ? 'Sua própria conta' : u.status === 'active' ? 'Bloquear' : 'Reativar'}" aria-label="${u.status === 'active' ? 'Bloquear' : 'Reativar'} ${esc(u.name)}" ${own ? 'disabled' : ''} onclick="toggleUserAccess('${id}')">${ic(u.status === 'active' ? 'lock' : 'checkCircle', 17)}</button><button class="icon-btn" title="Excluir" aria-label="Excluir ${esc(u.name)}" ${own ? 'disabled' : ''} onclick="deleteUser('${id}')">${ic('trash', 17)}</button></footer></article>`;
  };
  return `<div class="page-heading"><div><div class="eyebrow">Gestão da loja</div><h1>Equipe</h1><p>Quem trabalha na Quartzo e o que cada pessoa pode fazer no painel.</p></div><div class="page-actions"><button class="btn primary" onclick="openFuncionario()">${ic('plus')}Adicionar funcionário</button></div></div>
    <div class="eq-grid">${time.map(cartao).join('')}<button class="eq-novo" onclick="openFuncionario()"><span>${ic('plus', 24)}</span><b>Adicionar funcionário</b><small>${window.QuartzoSemEmail ? 'A pessoa cria a conta com o e-mail convidado' : 'A pessoa recebe um convite por e-mail'}</small></button></div>`;
}
function openFuncionario(id = '') {
  const u = id ? state.users.find((x) => x.id === id) : { name: '', email: '', phone: '', role: 'atendimento', status: 'active', permissoes: [...PADRAO_CARGO.atendimento] };
  if (!u) return toast('Funcionário não encontrado.', 'error');
  ui.funcionario = { id, role: u.role, permissoes: new Set(u.permissoes) };
  const own = id && id === state.currentUserId;
  openModal({ title: id ? 'Editar funcionário' : 'Adicionar funcionário', subtitle: id ? u.email : 'A pessoa recebe um e-mail para criar a própria senha.', size: 'lg', body: `<form id="funcForm" onsubmit="salvarFuncionario(event)">
    <div class="form-grid"><label class="field">Nome completo<input id="fnNome" required minlength="2" maxlength="80" value="${esc(u.name)}"></label><label class="field">E-mail<input id="fnEmail" type="email" required maxlength="120" value="${esc(u.email)}" placeholder="nome@email.com" ${id ? 'disabled' : ''}></label><label class="field">WhatsApp (opcional)<input id="fnFone" type="tel" maxlength="20" value="${esc(u.phone)}" placeholder="DDD + número"></label>${id && !own ? `<label class="field">Situação<select id="fnStatus"><option value="active" ${attrSelected(u.status, 'active')}>Ativo</option><option value="blocked" ${attrSelected(u.status, 'blocked')}>Bloqueado</option></select></label>` : ''}</div>
    <h3 class="bloco-titulo">Cargo</h3><div class="cargo-ops">${['admin', 'atendimento', 'producao'].map((c) => `<button type="button" class="cargo-op cargo-${c}" data-cargo="${c}" ${own ? 'disabled' : ''} onclick="escolherCargo('${c}')"><span>${ic(CARGO_ICONE[c], 20)}</span><b>${suRole(c).label}</b><small>${suRole(c).description}</small></button>`).join('')}</div>
    <div class="bloco-titulo-linha"><h3 class="bloco-titulo">Permissões</h3><button type="button" class="text-button" id="fnPadrao" onclick="escolherCargo(ui.funcionario.role)">Usar o padrão do cargo</button></div><div class="perm-grid" id="fnPerms"></div></form>`,
  footer: `<button class="btn secondary" onclick="closeModal()">Cancelar</button><button class="btn primary" type="submit" form="funcForm">${ic(id ? 'save' : 'mail', 17)}${id ? 'Salvar' : window.QuartzoSemEmail ? 'Adicionar' : 'Adicionar e enviar convite'}</button>` });
  desenharPermissoes();
}
function escolherCargo(role) { Object.assign(ui.funcionario, { role, permissoes: new Set(PADRAO_CARGO[role]) }); desenharPermissoes(); }
function marcarPermissao(area, ligado) { ui.funcionario.permissoes[ligado ? 'add' : 'delete'](area); desenharPermissoes(); }
function desenharPermissoes() {
  const f = ui.funcionario, admin = f.role === 'admin';
  document.querySelectorAll('[data-cargo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cargo === f.role)));
  $('fnPadrao').hidden = admin || String([...f.permissoes].sort()) === String([...PADRAO_CARGO[f.role]].sort());
  $('fnPerms').innerHTML = Object.entries(AREAS_PAINEL).map(([a, [icone, nome, desc]]) => `<label class="perm ${admin || f.permissoes.has(a) ? 'on' : ''}"><span class="perm-ic">${ic(icone, 18)}</span><span><b>${nome}</b><small>${desc}</small></span><input type="checkbox" class="toggle" aria-label="${nome}" ${admin || f.permissoes.has(a) ? 'checked' : ''} ${admin ? 'disabled' : ''} onchange="marcarPermissao('${a}',this.checked)"></label>`).join('');
}
async function salvarFuncionario(event) {
  event.preventDefault();
  const f = ui.funcionario, perms = [...f.permissoes], padrao = String([...perms].sort()) === String([...PADRAO_CARGO[f.role]].sort());
  const r = await enviarPainel('funcionario-salvar', { id: f.id, name: $('fnNome').value, email: $('fnEmail').value, phone: $('fnFone').value, role: f.role, status: $('fnStatus')?.value || 'active', permissoes: f.role === 'admin' || padrao ? null : perms }, f.id ? 'Funcionário atualizado.' : window.QuartzoSemEmail ? 'Funcionário adicionado. A pessoa já pode criar a conta em /entrar/ com este e-mail.' : 'Funcionário adicionado. O convite foi enviado por e-mail.');
  if (r) closeModal();
}

// ---------- visão geral ----------
const diaLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const vendaValida = (o) => o.status !== 'cancelled' && ['paid', 'partial'].includes(o.payment);
const somaVendas = (lista) => lista.reduce((s, o) => s + (o.payment === 'paid' ? orderTotal(o) : Number(o.paidAmount || 0)), 0);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function renderDashboard() {
  const hoje = todayISO(), mes = hoje.slice(0, 7), valores = pode('vendas');
  const active = state.orders.filter(isActiveOrder), overdue = active.filter(isOverdue), dueToday = active.filter((o) => o.dueDate === hoje);
  const vendas = state.orders.filter(vendaValida), vendasMes = vendas.filter((o) => diaLocal(o.createdAt).startsWith(mes)), vendasHoje = vendas.filter((o) => diaLocal(o.createdAt) === hoje);
  const receber = state.orders.filter((o) => remainingAmount(o) > 0), queue = [...active].sort(prioritySort).slice(0, 5);
  const hora = new Date().getHours(), saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite', nomeMes = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const novosOrc = state.quotes.filter((q) => q.status === 'new').length, abertos = state.tickets.filter((t) => t.status === 'open').length;
  const clientesMes = state.users.filter((u) => u.role === 'cliente' && u.createdAt && diaLocal(u.createdAt).startsWith(mes)).length;
  const kpi = (icone, tom, rotulo, valor, nota, acao) => `<button class="kpi kpi-${tom}" onclick="${acao}"><span class="kpi-ic">${ic(icone, 22)}</span><span class="kpi-txt"><small>${rotulo}</small><b>${valor}</b><em>${nota}</em></span></button>`;
  const kpis = [
    pode('compras') && kpi('bag', 'ciano', 'Pedidos em aberto', active.length, dueToday.length ? plural(dueToday.length, 'para entregar hoje', 'para entregar hoje') : 'Nenhum para hoje', 'filterOrdersQuick()'),
    pode('compras') && kpi('alert', overdue.length ? 'vermelho' : 'cinza', 'Atrasados', overdue.length, overdue.length ? 'Precisam de atenção' : 'Tudo no prazo', "filterOrdersQuick({deadline:'overdue'})"),
    pode('orcamentos') && kpi('file', 'magenta', 'Orçamentos novos', novosOrc, novosOrc ? 'Esperando resposta' : 'Nenhum esperando', "go('orcamentos')"),
    pode('suporte') && kpi('message', 'amarelo', 'Chamados abertos', abertos, abertos ? 'Esperando resposta' : 'Nenhum esperando', "go('suporte')"),
  ].filter(Boolean);
  return `<section class="heroi"><span class="heroi-pontos" aria-hidden="true"></span><img class="heroi-cristal" src="${assets.logo}" alt="">
    <div class="heroi-txt"><p>${esc(new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</p><h1>${saudacao}, ${esc(state.me.name)}<i>.</i></h1>
    ${valores ? `<div class="heroi-num"><span>Vendas em ${nomeMes}</span><b>${money(somaVendas(vendasMes))}</b></div><dl><div><dt>Hoje</dt><dd>${money(somaVendas(vendasHoje))}</dd></div><div><dt>Ticket médio</dt><dd>${money(vendasMes.length ? somaVendas(vendasMes) / vendasMes.length : 0)}</dd></div><div><dt>A receber</dt><dd>${money(receber.reduce((s, o) => s + remainingAmount(o), 0))}</dd></div></dl>${state.orders.some((o) => o.site) ? `<small class="heroi-nota">${ic('alert', 14)} Inclui compras simuladas feitas pelo site.</small>` : ''}` : '<p class="heroi-sub">Veja o que precisa de atenção hoje.</p>'}</div>
    <div class="heroi-acoes"><a class="btn heroi-btn" href="/" target="_blank">${ic('eye')}Abrir a loja</a>${valores ? `<button class="btn heroi-btn forte" onclick="openNewOrder()">${ic('plus')}Novo pedido</button>` : ''}</div></section>
  ${kpis.length ? `<div class="kpis">${kpis.join('')}</div>` : ''}
  <div class="dash-2">${valores ? renderGrafico(vendas) : ''}${pode('compras') ? renderEtapas(active) : ''}</div>
  <div class="dash-2">${pode('compras') ? `<section class="panel queue-panel"><div class="panel-head"><div><h2>Próximos da fila</h2><p>Atrasados primeiro, depois prioridade e prazo.</p></div><button class="btn ghost small" onclick="filterOrdersQuick()">Ver todos ${ic('chevronRight', 15)}</button></div><div class="queue-list">${queue.length ? queue.map((o, i) => queueCard(o, i + 1)).join('') : emptyState('Nenhum pedido em aberto', 'As compras feitas na loja aparecem aqui.')}</div></section>` : ''}${valores ? renderMaisVendidos(vendas) : ''}</div>
  <div class="dash-2">${renderAtividade()}<div class="dash-col">${pode('clientes') ? renderClientesRecentes(clientesMes) : ''}${pode('produtos') ? renderCatalogoResumo() : ''}</div></div>`;
}

/** Vendas pagas por dia, últimos 14 dias. A tabela (botão) mostra todos os valores. */
function renderGrafico(vendas) {
  const dias = Array.from({ length: 14 }, (_, i) => dayISO(i - 13)), dados = dias.map((d) => { const l = vendas.filter((o) => diaLocal(o.createdAt) === d); return { d, n: l.length, v: somaVendas(l) }; });
  const max = Math.max(...dados.map((x) => x.v)), passo = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find((p) => p * 4 >= max) || Math.ceil(max / 4), topo = passo * 4;
  const W = 640, H = 320, esq = 54, base = 286, alto = 262, banda = (W - esq - 6) / 14, larg = Math.min(24, banda - 10), y = (v) => base - v / topo * alto;
  const rotulo = (d) => d.slice(8) + '/' + d.slice(5, 7), curto = (v) => v >= 10000 ? 'R$ ' + v / 1000 + ' mil' : 'R$ ' + v.toLocaleString('pt-BR');
  const maior = dados.reduce((m, x, i) => (x.v > dados[m].v ? i : m), 0);
  const barra = (x, i) => { const cx = esq + banda * i + banda / 2, h = base - y(x.v), r = Math.min(4, h); return `<g class="gr-dia" tabindex="0" role="img" aria-label="${rotulo(x.d)}: ${money(x.v)}, ${plural(x.n, 'compra', 'compras')}" onmouseenter="dicaGrafico(this,${i})" onfocus="dicaGrafico(this,${i})" onmouseleave="dicaGrafico()" onblur="dicaGrafico()"><rect x="${esq + banda * i}" y="10" width="${banda}" height="${base - 10}" fill="transparent"/>${h > 0 ? `<path class="gr-barra" d="M${cx - larg / 2} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}H${cx + larg / 2 - r}q${r} 0 ${r} ${r}V${base}Z"/>` : ''}${i === maior && x.v ? `<text class="gr-valor" x="${i > 12 ? W : cx}" y="${base - h - 8}" text-anchor="${i > 12 ? 'end' : 'middle'}">${money(x.v)}</text>` : ''}${i % 2 ? `<text class="gr-eixo" x="${cx}" y="308" text-anchor="middle">${rotulo(x.d)}</text>` : ''}</g>`; };
  ui.grafico = dados;
  return `<section class="panel"><div class="panel-head"><div><h2>Vendas por dia</h2><p>Compras pagas nos últimos 14 dias</p></div><button class="btn ghost small" onclick="ui.graficoTabela=!ui.graficoTabela;render()">${ui.graficoTabela ? 'Ver gráfico' : 'Ver tabela'}</button></div>
    ${ui.graficoTabela ? `<div class="table-wrap gr-tabela"><table class="data-table"><thead><tr><th>Dia</th><th>Compras</th><th class="text-right">Vendas</th></tr></thead><tbody>${[...dados].reverse().map((x) => `<tr><td>${fmtDate(x.d)}</td><td>${x.n}</td><td class="text-right">${money(x.v)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="grafico"><svg viewBox="0 0 ${W} ${H}" aria-label="Vendas por dia nos últimos 14 dias">${[1, 2, 3, 4].map((n) => `<line class="gr-grade" x1="${esq}" x2="${W}" y1="${y(passo * n)}" y2="${y(passo * n)}"/><text class="gr-eixo" x="${esq - 8}" y="${y(passo * n) + 4}" text-anchor="end">${curto(passo * n)}</text>`).join('')}<line class="gr-base" x1="${esq}" x2="${W}" y1="${base}" y2="${base}"/>${dados.map(barra).join('')}</svg><div class="gr-dica" id="grDica" hidden></div></div>`}</section>`;
}
function dicaGrafico(el, i) {
  const dica = $('grDica');
  if (!dica) return;
  dica.hidden = !el;
  if (!el) return;
  const x = ui.grafico[i], caixa = dica.parentElement.getBoundingClientRect(), b = el.getBoundingClientRect();
  dica.replaceChildren(Object.assign(document.createElement('b'), { textContent: money(x.v) }), Object.assign(document.createElement('span'), { textContent: fmtDate(x.d) + ' · ' + plural(x.n, 'compra', 'compras') }));
  dica.style.left = Math.max(80, Math.min(b.left + b.width / 2 - caixa.left, caixa.width - 80)) + 'px';
}
function renderEtapas(active) {
  return `<section class="panel"><div class="panel-head"><div><h2>Produção por etapa</h2><p>${plural(active.length, 'pedido em andamento', 'pedidos em andamento')}</p></div></div><div class="etapas">${['new', 'waiting_art', 'approved', 'production', 'ready'].map((s) => { const n = active.filter((o) => o.status === s).length; return `<button class="etapa ${n ? '' : 'zero'}" onclick="filterOrdersQuick({status:'${s}'})"><span class="etapa-ic">${ic(ORDER_STATUS[s].icon, 19)}</span><span>${ORDER_STATUS[s].label}</span><b>${n}</b></button>`; }).join('')}</div></section>`;
}
const ICONE_ATIVIDADE = { product: 'box', order: 'bag', user: 'users', users: 'users', coupon: 'tag', quote: 'file', ticket: 'message', catalog: 'filter' };
const TOM_ATIVIDADE = { order: 'ciano', quote: 'magenta', ticket: 'amarelo', coupon: 'magenta', user: 'verde', users: 'verde' };
function renderAtividade() {
  return `<section class="panel"><div class="panel-head"><div><h2>Atividade recente</h2><p>Loja e painel, em ordem</p></div></div><div class="activity-list">${state.activity.length ? state.activity.slice(0, 7).map((a) => `<div class="activity-item"><span class="activity-icon tom-${TOM_ATIVIDADE[a.kind] || 'cinza'}">${ic(ICONE_ATIVIDADE[a.kind] || 'settings', 16)}</span><div><p>${esc(a.text)}</p><time>${fmtDateTime(a.at)}${a.quem ? ' · ' + esc(a.quem) : ''}</time></div></div>`).join('') : '<p class="muted" style="padding:14px 0">Nada registrado ainda.</p>'}</div></section>`;
}
function renderMaisVendidos(vendas) {
  const total = new Map();
  vendas.forEach((o) => o.items.forEach((i) => { const k = i.productId || i.productName, t = total.get(k) || { nome: i.productName, image: i.image, qtd: 0, valor: 0 }; t.qtd += i.qty; t.valor += i.qty * i.unitPrice; total.set(k, t); }));
  const lista = [...total.entries()].sort((a, b) => b[1].valor - a[1].valor).slice(0, 5), topo = lista[0]?.[1].valor || 1;
  return `<section class="panel"><div class="panel-head"><div><h2>Mais vendidos</h2><p>Itens das compras pagas, por valor</p></div></div><div class="rank">${lista.length ? lista.map(([id, t], i) => { const p = state.products.find((x) => x.id === id); return `<button class="rank-item" onclick="${p && pode('produtos') ? `go('produtos/${id}')` : "go('pedidos')"}"><em>${i + 1}</em><img src="${esc(t.image || productImage(p))}" alt=""><span><b>${esc(t.nome)}</b><small>${plural(t.qtd, 'unidade', 'unidades')} · ${money(t.valor)}</small><i><s style="width:${t.valor / topo * 100}%"></s></i></span></button>`; }).join('') : '<p class="muted">As vendas pagas aparecem aqui.</p>'}</div></section>`;
}
function renderClientesRecentes(noMes) {
  const lista = state.users.filter((u) => u.role === 'cliente').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 4);
  return `<section class="panel"><div class="panel-head"><div><h2>Clientes recentes</h2><p>${plural(noMes, 'cadastro neste mês', 'cadastros neste mês')}</p></div><button class="btn ghost small" onclick="go('usuarios')">Ver todos ${ic('chevronRight', 15)}</button></div><div class="inventory-list">${lista.length ? lista.map((u) => `<button class="inventory-row" onclick="viewUserDetails('${esc(u.id)}')">${avatar(u.name)}<span><b>${esc(u.name)}</b><small>${esc(u.email)}</small></span>${u.confirmado ? '' : statusBadge('Não confirmado', 'amber')}</button>`).join('') : '<p class="muted" style="padding:20px 0">Nenhum cliente cadastrado.</p>'}</div></section>`;
}
function renderCatalogoResumo() {
  const baixo = state.products.filter((p) => p.status === 'active' && p.availability === 'ready' && p.stock <= 5).slice(0, 3);
  return `<section class="panel"><div class="panel-head"><div><h2>Catálogo</h2><p>Produtos e estoque</p></div><button class="btn ghost small" onclick="go('produtos')">Gerenciar ${ic('chevronRight', 15)}</button></div><div class="catalog-summary"><div><b>${state.products.filter((p) => p.status === 'active').length}</b><span>publicados</span></div><div><b>${state.products.filter((p) => p.status === 'draft').length}</b><span>rascunhos</span></div><div><b>${Object.keys(state.settings.promos || {}).length}</b><span>em promoção</span></div></div>${baixo.length ? `<div class="inventory-list">${baixo.map((p) => `<button class="inventory-row" onclick="go('produtos/${p.id}')"><img class="product-thumb" src="${productImage(p)}" alt=""><span><b>${esc(p.name)}</b><small>${p.stock === 0 ? 'Sem estoque' : p.stock + ' unidades em estoque'}</small></span>${statusBadge(p.stock === 0 ? 'Esgotado' : 'Estoque baixo', p.stock === 0 ? 'red' : 'amber')}</button>`).join('')}</div>` : ''}</section>`;
}
