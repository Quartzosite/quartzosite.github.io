// Painel: dados do servidor, visão geral, usuários, cupons, orçamentos, suporte e filtros do catálogo.
// Usa state, ui, $, esc, money, ic, toast, openModal... de painel.js. Tudo aqui vem de window.QuartzoLocal('painel').

// ---------- leitura dos dados ----------
let ultimoPainel = '', gravando = 0;
function pedidoDoServidor(p) {
  const interno = (p.log || []).map((l) => ({ at: l.at, text: l.text + (l.por ? ' · ' + l.por : '') }));
  return {
    id: p.code, site: !!p.simulado, source: p.source || (p.simulado ? 'site' : 'manual'), customerId: p.conta, customer: p.customer, createdAt: p.created_at, status: p.status, payment: p.payment, paidAmount: p.paid_cents / 100,
    priority: p.priority || 'normal', assigneeId: p.assignee || '', dueDate: p.due_date || '', deliveryType: p.delivery_type, address: p.delivery_address, shippingMethod: p.shipping_method,
    shipping: p.shipping_cents / 100, discount: p.discount_cents / 100, coupon: p.coupon_code, method: p.method, installments: p.installments, trackingCode: p.tracking_code || '', notes: p.notes || '',
    items: p.items.map((i) => ({ productId: i.product_id, productName: i.product_name, qty: i.qty, unitPrice: i.unit_price_cents / 100, color: i.color, text: i.custom_text, font: i.font, notes: i.notes, image: i.image })),
    timeline: [...p.events.filter((e) => !e.equipe).map((e) => ({ at: e.at, text: e.text })), ...interno].sort((a, b) => b.at.localeCompare(a.at)), novos: [],
  };
}
function pedidoParaServidor(o) {
  return {
    code: o.id, status: o.status, payment: o.payment, priority: o.priority, assignee: o.assigneeId, due_date: o.dueDate || null, tracking_code: o.trackingCode, notes: o.notes,
    shipping_cents: Math.round(o.shipping * 100), discount_cents: Math.round(o.discount * 100),
    items: o.items.map((i) => ({ product_id: i.productId, product_name: i.productName, qty: i.qty, unit_price_cents: Math.round(i.unitPrice * 100), color: i.color, custom_text: i.text, font: i.font, notes: i.notes, image: i.image || '' })),
  };
}
/** Lê tudo do servidor. Devolve true se algo mudou. */
async function carregarPainel() {
  const d = await window.QuartzoLocal('painel');
  const texto = JSON.stringify(d);
  if (gravando || texto === ultimoPainel) return false;
  ultimoPainel = texto;
  state.me = d.eu;
  state.currentUserId = d.eu.id;
  state.users = d.usuarios;
  state.orders = d.pedidos.map(pedidoDoServidor).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  state.orders.forEach((o) => { publishedOrders[o.id] = JSON.stringify(pedidoParaServidor(o)); });
  state.coupons = d.cupons;
  state.tickets = [...d.chamados].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  state.quotes = [...d.orcamentos].sort((a, b) => b.created_at.localeCompare(a.created_at));
  state.activity = d.atividade;
  state.catalogFilters = d.filtros;
  document.querySelectorAll('[data-nav]').forEach((el) => { el.hidden = !podeVer(el.dataset.nav); });
  $('openStoreNav').hidden = !pode('configuracoes');
  if (d.config) {
    if (settingsDraft && !hasSettingsChanges()) settingsDraft = null;
    state.settings = { ...getDefaultSettings(), ...d.config, promos: state.settings.promos };
  }
  ordersReady = true;
  return true;
}
/** Envia uma alteração, recarrega e redesenha. Devolve a resposta ou null se deu erro (já avisado). */
async function enviarPainel(rota, dados, mensagem) {
  try {
    const r = await window.QuartzoLocal(rota, dados);
    await carregarPainel();
    render();
    if (mensagem) toast(typeof mensagem === 'function' ? mensagem(r) : mensagem);
    return r;
  } catch (e) { toast(e.message, 'error'); return null; }
}
function editandoAgora() {
  if (!$('modalOverlay').hidden || !$('drawerBackdrop').hidden || catalogDraftDirty || hasSettingsChanges()) return true;
  if (document.activeElement?.closest?.('#page') && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return true;
  return [...$('page').querySelectorAll('textarea,input:not([type=checkbox]):not([type=radio])')].some((e) => e.value !== e.defaultValue);
}
/** Compras, mensagens e cadastros novos aparecem sozinhos. */
async function atualizarPainel() {
  if (document.hidden || gravando || editandoAgora()) return;
  try { if (await carregarPainel()) { updateShell(); if (!editandoAgora()) render(); } } catch { /* tenta de novo na próxima */ }
}
/** Chamado por src/painel/acesso.js depois de confirmar que é alguém da equipe. */
async function iniciarPainel() {
  if (!window.QuartzoLocal) {
    $('page').innerHTML = emptyState('O painel ainda não está ligado ao banco de dados', 'Por enquanto ele funciona no computador, com o npm run dev. Depois de criar o projeto no Supabase, os dados da loja aparecem aqui.');
    return;
  }
  try {
    await carregarPainel();
  } catch (e) {
    $('page').innerHTML = emptyState('Não foi possível abrir o painel', e.message, '<button class="btn primary" onclick="location.reload()">Tentar de novo</button>');
    return;
  }
  navigateFromHash();
  await syncProducts();
  setInterval(atualizarPainel, 15000);
  document.addEventListener('visibilitychange', atualizarPainel);
}

// ---------- usuários ----------
function renderUsersAdmin() {
  const f = usersListState(), search = suNormalize(f.search);
  const users = state.users.filter((u) => u.role === 'cliente' && (f.role === 'all' || (f.role === 'compraram') === suUserOrders(u.id).length > 0) && (f.status === 'all' || (f.status === 'pendente' ? !u.confirmado : u.status === f.status)) && (!search || suNormalize(u.name + ' ' + u.email + ' ' + u.phone).includes(search))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const size = 10, pages = Math.max(1, Math.ceil(users.length / size));
  f.page = Math.max(1, Math.min(f.page, pages));
  const start = (f.page - 1) * size, rows = users.slice(start, start + size);
  const conta = (fn) => state.users.filter((u) => u.role === 'cliente' && fn(u)).length;
  const opcao = (valor, rotulo, atual) => `<option value="${valor}" ${attrSelected(atual, valor)}>${rotulo}</option>`;
  return `<div class="page-heading"><div><div class="eyebrow">Gestão da loja</div><h1>Usuários</h1><p>Pessoas que têm conta na loja.</p></div><div class="page-actions">${ehAdmin() ? `<button class="btn secondary" onclick="go('equipe')">${ic('shield')} Ver equipe</button>` : ''}<button class="btn primary" onclick="openUserEditor()">${ic('plus')} Novo cliente</button></div></div>
    <div class="stats-grid su-user-stats">
      ${renderStat('users', 'Clientes cadastrados', conta(() => true), 'Todas as contas da loja', 'resetUserFilters()', 'blue')}
      ${renderStat('bag', 'Já compraram', conta((u) => suUserOrders(u.id).length), 'Com pelo menos uma compra', "filterUsersQuick('compraram','all')", 'green')}
      ${renderStat('tag', 'Aceitam promoções', conta((u) => u.marketing), 'Recebem e-mails da loja', 'resetUserFilters()', 'pink')}
      ${renderStat('mail', 'E-mail não confirmado', conta((u) => !u.confirmado), 'Ainda não conseguem entrar', "filterUsersQuick('all','pendente')")}
    </div>
    <section class="panel"><div class="toolbar"><label class="search-field">${ic('search')}<input id="usersSearch" value="${esc(f.search)}" oninput="setUsersFilter('search',this.value)" placeholder="Buscar por nome, e-mail ou telefone" aria-label="Buscar usuários"></label><select aria-label="Filtrar por compras" onchange="setUsersFilter('role',this.value)">${opcao('all', 'Todos os clientes', f.role)}${opcao('compraram', 'Já compraram', f.role)}${opcao('nunca', 'Ainda não compraram', f.role)}</select><select aria-label="Filtrar por situação" onchange="setUsersFilter('status',this.value)">${opcao('all', 'Todas as situações', f.status)}${opcao('active', 'Ativos', f.status)}${opcao('blocked', 'Bloqueados', f.status)}${opcao('pendente', 'E-mail não confirmado', f.status)}</select>${f.search || f.role !== 'all' || f.status !== 'all' ? '<button class="btn ghost small" onclick="resetUserFilters()">Limpar filtros</button>' : ''}</div>
      ${rows.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>WhatsApp</th><th>Situação</th><th>Compras</th><th>Último acesso</th><th class="su-action-heading">Ações</th></tr></thead><tbody>${rows.map(renderUserRow).join('')}</tbody></table></div>` : emptyState('Nenhum usuário encontrado', 'Tente outra busca ou ajuste os filtros.', '<button class="btn secondary" onclick="resetUserFilters()">Limpar filtros</button>')}
      <div class="panel-foot pagination"><span>${users.length ? `${start + 1}–${Math.min(start + size, users.length)} de ${users.length}` : '0'} usuários</span><div class="row-actions"><button class="btn secondary small" ${f.page <= 1 ? 'disabled' : ''} onclick="changeUsersPage(-1)">${ic('chevronLeft', 16)} Anterior</button><span>Página ${f.page} de ${pages}</span><button class="btn secondary small" ${f.page >= pages ? 'disabled' : ''} onclick="changeUsersPage(1)">Próxima ${ic('chevronRight', 16)}</button></div></div>
    </section>`;
}
const situacaoUsuario = (u) => u.status === 'blocked' ? statusBadge('Bloqueado', 'red') : u.confirmado ? statusBadge('Ativo', 'green') : statusBadge('E-mail não confirmado', 'amber');
const podeEditarUsuario = (u) => ehAdmin() || (u.role === 'cliente' && pode('clientes'));
function renderUserRow(user) {
  const own = user.id === state.currentUserId, id = esc(user.id), compras = suUserOrders(user.id);
  return `<tr><td><div class="user-meta">${avatar(user.name)}<div><button class="su-name-link" onclick="viewUserDetails('${id}')">${esc(user.name)}</button>${own ? '<span class="su-own-label">Você</span>' : ''}<div class="row-sub">${esc(user.email)}</div></div></div></td><td>${esc(suPhoneLabel(user.phone) || '—')}</td><td>${situacaoUsuario(user)}</td><td>${user.role === 'cliente' ? `${compras.length}<span class="row-sub">${money(somaVendas(compras.filter(vendaValida)))}</span>` : '—'}</td><td><span class="su-date">${user.lastLogin ? esc(fmtDateTime(user.lastLogin)) : '—'}</span></td><td><div class="row-actions"><button class="icon-btn" title="Ver usuário" aria-label="Ver ${esc(user.name)}" onclick="viewUserDetails('${id}')">${ic('eye', 17)}</button>${podeEditarUsuario(user) ? `<button class="icon-btn" title="Editar usuário" aria-label="Editar ${esc(user.name)}" onclick="openUserEditor('${id}')">${ic('edit', 17)}</button>` : ''}${ehAdmin() ? `<button class="icon-btn" title="${own ? 'Sua própria conta não pode ser bloqueada' : user.status === 'active' ? 'Bloquear' : 'Reativar'}" aria-label="${user.status === 'active' ? 'Bloquear' : 'Reativar'} ${esc(user.name)}" ${own ? 'disabled' : ''} onclick="toggleUserAccess('${id}')">${ic(user.status === 'active' ? 'lock' : 'checkCircle', 17)}</button>` : ''}</div></td></tr>`;
}
function filterUsersQuick(role, status) { ui.userList = { search: '', role, status, page: 1 }; render(); }
function openUserEditor(id = '', novo = {}) {
  const u = id ? state.users.find((x) => x.id === id) : { name: '', email: '', phone: '', role: 'cliente', status: 'active', marketing: false, ...novo };
  if (!u) return toast('Usuário não encontrado.', 'error');
  if (u.role !== 'cliente') return openFuncionario(id);
  if (!novo.vincular) ui.vincularDepois = '';
  openModal({ title: id ? 'Editar cliente' : 'Novo cliente', subtitle: id ? u.email : 'A pessoa recebe um e-mail para criar a própria senha.', body: `
    <form id="userEditorForm" onsubmit="saveUserEditor(event,'${esc(id)}')">
      <label class="field">Nome completo<input id="ueName" required minlength="2" maxlength="80" autocomplete="off" value="${esc(u.name)}"></label>
      <div class="form-grid"><label class="field">E-mail<input id="ueEmail" type="email" required maxlength="120" value="${esc(u.email)}" placeholder="nome@email.com" ${id ? 'disabled' : ''}></label><label class="field">Telefone (opcional)<input id="uePhone" type="tel" maxlength="25" value="${esc(u.phone)}" placeholder="DDD + número"></label></div>
      ${id && ehAdmin() ? `<label class="field">Situação<select id="ueStatus"><option value="active" ${attrSelected(u.status, 'active')}>Ativo</option><option value="blocked" ${attrSelected(u.status, 'blocked')}>Bloqueado</option></select></label>` : ''}
      <label class="check-row"><input type="checkbox" class="toggle" id="ueMarketing" ${u.marketing ? 'checked' : ''}><span><b>Recebe promoções por e-mail</b><small>Marque só se o cliente autorizou.</small></span></label>
    </form>`, footer: `<button class="btn secondary" onclick="closeModal()">Cancelar</button><button class="btn primary" type="submit" form="userEditorForm">${ic('save')} Salvar cliente</button>` });
}
async function saveUserEditor(event, id) {
  event.preventDefault();
  const r = await enviarPainel('usuario-salvar', { id, name: $('ueName').value, email: $('ueEmail').value, phone: $('uePhone').value, status: $('ueStatus')?.value || (id ? state.users.find((x) => x.id === id).status : 'active'), marketing: $('ueMarketing').checked }, id ? 'Cliente atualizado.' : 'Cliente cadastrado. O link para criar a senha foi enviado.');
  if (!r) return;
  closeModal();
  if (!id && ui.vincularDepois) { const code = ui.vincularDepois; ui.vincularDepois = ''; await vincularCompra(code, r.id); }
}
function toggleUserAccess(id) {
  const u = state.users.find((x) => x.id === id);
  if (!u) return;
  const bloquear = u.status === 'active';
  confirmAction({ title: bloquear ? 'Bloquear usuário?' : 'Reativar usuário?', body: `${esc(u.name)} ${bloquear ? 'sai da conta agora e não consegue mais entrar. As compras ficam guardadas.' : 'volta a poder entrar na conta.'}`, label: bloquear ? 'Bloquear' : 'Reativar', danger: bloquear,
    onConfirm: () => enviarPainel(u.role === 'cliente' ? 'usuario-salvar' : 'funcionario-salvar', { ...u, permissoes: u.personalizada ? u.permissoes : null, status: bloquear ? 'blocked' : 'active' }, bloquear ? 'Usuário bloqueado.' : 'Usuário reativado.') });
}
function deleteUser(id) {
  const u = state.users.find((x) => x.id === id);
  confirmAction({ title: 'Excluir usuário?', body: `A conta de ${esc(u.name)} será apagada${u.role === 'cliente' ? ', junto com os chamados e endereços dela' : ' e a pessoa perde o acesso ao painel'}. Não dá para desfazer.`, label: 'Excluir conta', danger: true,
    onConfirm: async () => { if (await enviarPainel('usuario-excluir', { id }, 'Conta excluída.')) closeDrawer(); } });
}
function sendUserEmail(id, tipo) { return enviarPainel('usuario-email', { id, tipo }, (r) => `E-mail enviado para ${r.email}.`); }
function viewUserDetails(id) {
  const u = state.users.find((x) => x.id === id);
  if (!u) return toast('Usuário não encontrado.', 'error');
  const orders = suUserOrders(id), chamados = state.tickets.filter((t) => t.conta === id), orcs = state.quotes.filter((q) => q.conta === id), own = id === state.currentUserId, eid = esc(id);
  const cliente = u.role === 'cliente', linha = (rotulo, valor) => `<div><dt>${rotulo}</dt><dd>${valor}</dd></div>`;
  openDrawer({ title: 'Detalhes do usuário', subtitle: suRole(u.role).label, body: `<div class="su-detail-identity">${avatar(u.name)}<div><h2>${esc(u.name)}</h2><p>${esc(u.email)}</p>${situacaoUsuario(u)}</div></div>
    <dl class="details-list">${linha('Telefone', esc(suPhoneLabel(u.phone) || 'Não informado'))}${u.cpf ? linha('CPF', esc(u.cpf)) : ''}${linha('Cadastro', esc(fmtDate(u.createdAt)))}${linha('Último acesso', u.lastLogin ? esc(fmtDateTime(u.lastLogin)) : 'Sem registro')}${cliente ? linha('Promoções por e-mail', u.marketing ? 'Aceitou' : 'Não aceitou') : ''}</dl>
    ${cliente ? `<div class="su-user-totals"><div><span>Compras</span><strong>${orders.length}</strong></div><div><span>Total pago</span><strong>${money(somaVendas(orders.filter(vendaValida)))}</strong></div></div>
    <h3 class="section-title">Compras</h3>${u.status === 'active' && pode('vendas') ? `<button class="btn secondary full" style="margin-bottom:12px" onclick="closeDrawer();openNewOrder(null,'${eid}')">${ic('plus', 16)}Registrar compra desta pessoa</button>` : ''}${orders.length ? `<div class="su-order-history">${orders.slice(0, 6).map((o) => `<button class="su-order-history-row" onclick="closeDrawer();go('pedidos/${esc(o.id)}')"><span><b>${esc(o.id)}</b><small>${esc(fmtDate(o.createdAt))} · ${ORDER_STATUS[o.status].label}</small></span><strong>${money(orderTotal(o))}</strong>${ic('chevronRight', 17)}</button>`).join('')}</div>` : '<p class="muted">Nenhuma compra ainda.</p>'}
    ${u.enderecos.length ? `<h3 class="section-title">Endereços</h3>${u.enderecos.map((a) => `<p class="su-address"><b>${esc(a.label || 'Endereço')}</b><br>${esc(enderecoTexto(a))}</p>`).join('')}` : ''}
    ${chamados.length || orcs.length ? `<h3 class="section-title">Atendimento</h3><div class="su-order-history">${orcs.map((q) => `<button class="su-order-history-row" onclick="closeDrawer();go('orcamentos/${esc(q.code)}')"><span><b>${esc(q.code)}</b><small>Orçamento · ${esc(q.service)}</small></span>${ic('chevronRight', 17)}</button>`).join('')}${chamados.map((t) => `<button class="su-order-history-row" onclick="closeDrawer();go('suporte/${t.id}')"><span><b>${esc(t.code)}</b><small>${esc(t.subject)}</small></span>${ic('chevronRight', 17)}</button>`).join('')}</div>` : ''}` : ''}
    ${podeEditarUsuario(u) ? `<h3 class="section-title">Acesso</h3><div class="su-user-actions">${u.confirmado ? '' : `<button class="btn secondary full" onclick="sendUserEmail('${eid}','confirmar')">${ic('mail', 16)}Reenviar confirmação de e-mail</button>`}<button class="btn secondary full" onclick="sendUserEmail('${eid}','senha')">${ic('lock', 16)}Enviar link de senha nova</button>${ehAdmin() && !own ? `<button class="btn ghost danger-text full" ${orders.length ? 'disabled title="Conta com compras: bloqueie em vez de excluir"' : ''} onclick="deleteUser('${eid}')">${ic('trash', 16)}Excluir conta</button>` : ''}</div>` : ''}`,
  footer: `<button class="btn secondary" onclick="closeDrawer()">Fechar</button>${podeEditarUsuario(u) ? `<button class="btn primary" onclick="closeDrawer();openUserEditor('${eid}')">${ic('edit')} Editar usuário</button>` : ''}` });
}
const enderecoTexto = (a) => [a.recipient, [a.street, a.number].filter(Boolean).join(', '), a.complement, a.district, [a.city, a.state].filter(Boolean).join('/'), a.zip && 'CEP ' + a.zip].filter(Boolean).join(' · ');
// ---------- cupons ----------
const cupomValorTexto = (c) => c.kind === 'percent' ? c.value + '%' : c.kind === 'fixed' ? money(c.value / 100) : 'Frete grátis';
function situacaoCupom(c) {
  if (!c.active) return ['Desativado', 'neutral', 'off'];
  if (c.expires_at && Date.parse(c.expires_at) < Date.now()) return ['Vencido', 'red', 'off'];
  if (c.max_uses && c.usos.length >= c.max_uses) return ['Esgotado', 'amber', 'off'];
  return ['Ativo', 'green', 'on'];
}
function alcanceCupom(c) {
  if (c.conta) return 'Só ' + (state.users.find((u) => u.id === c.conta)?.name || 'um cliente');
  return c.publico ? 'Todos os clientes' : 'Quem digitar o código';
}
function renderCupons() {
  const f = ui.cupons ??= { q: '', s: 'all' }, q = normalize(f.q);
  const lista = state.coupons.filter((c) => (f.s === 'all' || situacaoCupom(c)[2] === f.s) && (!q || normalize(c.code + ' ' + c.description).includes(q)));
  const usos = state.coupons.flatMap((c) => c.usos);
  return `<div class="page-heading"><div><div class="eyebrow">Gestão da loja</div><h1>Cupons</h1><p>Descontos que os clientes usam na hora de comprar.</p></div><div class="page-actions"><button class="btn primary" onclick="openCoupon()">${ic('plus')} Novo cupom</button></div></div>
  <div class="stats-grid">${renderStat('tag', 'Cupons ativos', state.coupons.filter((c) => situacaoCupom(c)[2] === 'on').length, 'Valendo agora', "ui.cupons={q:'',s:'on'};render()", 'green')}${renderStat('lock', 'Fora de uso', state.coupons.filter((c) => situacaoCupom(c)[2] === 'off').length, 'Vencidos, esgotados ou desativados', "ui.cupons={q:'',s:'off'};render()")}${renderStat('bag', 'Usos', usos.length, 'Compras feitas com cupom', "ui.cupons={q:'',s:'all'};render()", 'blue')}${renderStat('tag', 'Desconto dado', money(usos.reduce((s, u) => s + u.discount_cents, 0) / 100), 'Somando todos os usos', "ui.cupons={q:'',s:'all'};render()", 'pink')}</div>
  <section class="panel"><div class="toolbar"><label class="search-field">${ic('search')}<input id="cuponsBusca" value="${esc(f.q)}" placeholder="Buscar cupom" aria-label="Buscar cupom" oninput="buscarEm('cuponsBusca','cupons',this.value)"></label><select aria-label="Situação" onchange="ui.cupons.s=this.value;render()"><option value="all" ${attrSelected(f.s, 'all')}>Todos</option><option value="on" ${attrSelected(f.s, 'on')}>Ativos</option><option value="off" ${attrSelected(f.s, 'off')}>Fora de uso</option></select></div>
  ${lista.length ? `<div class="bilhetes">${lista.map((c) => { const [rotulo, tom, on] = situacaoCupom(c), code = esc(c.code), pct = c.max_uses ? Math.min(100, c.usos.length / c.max_uses * 100) : 0; return `<article class="bilhete ${on === 'on' ? '' : 'off'} b-${c.kind}"><div class="bilhete-valor"><b>${c.kind === 'free_shipping' ? 'Frete<br>grátis' : cupomValorTexto(c)}</b><small>${c.kind === 'free_shipping' ? '' : 'de desconto'}</small></div><div class="bilhete-info"><header><button class="bilhete-code" title="Copiar código" onclick="copiarTexto('${code}')">${code}${ic('copy', 15)}</button>${statusBadge(rotulo, tom)}</header><p>${esc(c.description || 'Sem descrição')}</p><ul><li>${ic('users', 15)}${esc(alcanceCupom(c))}</li><li>${ic('tag', 15)}${c.min_order_cents ? 'Mínimo ' + money(c.min_order_cents / 100) : 'Sem mínimo'}</li><li>${ic('calendar', 15)}${c.expires_at ? 'Até ' + fmtDate(c.expires_at) : 'Sem validade'}</li></ul><footer><button class="bilhete-usos" onclick="verUsosCupom('${code}')" ${c.usos.length ? '' : 'disabled'}>${plural(c.usos.length, 'uso', 'usos')}${c.max_uses ? ' de ' + c.max_uses : ''}${c.max_uses ? `<i><s style="width:${pct}%"></s></i>` : ''}</button><span><button class="icon-btn" title="Editar" aria-label="Editar ${code}" onclick="openCoupon('${code}')">${ic('edit', 17)}</button><button class="icon-btn" title="Excluir" aria-label="Excluir ${code}" onclick="excluirCupom('${code}')">${ic('trash', 17)}</button></span></footer></div></article>`; }).join('')}</div>` : emptyState('Nenhum cupom por aqui', 'Crie um cupom para oferecer desconto aos clientes.', `<button class="btn primary" onclick="openCoupon()">${ic('plus')} Novo cupom</button>`)}</section>`;
}
/** Campo de busca que redesenha a lista sem perder o cursor. */
function buscarEm(id, chave, valor) { const pos = $(id).selectionStart; ui[chave].q = valor; render(); $(id).focus(); $(id).setSelectionRange(pos, pos); }
function copiarTexto(texto) { navigator.clipboard.writeText(texto).then(() => toast('Copiado: ' + texto), () => toast('Não foi possível copiar.', 'error')); }
function openCoupon(code = '') {
  const c = state.coupons.find((x) => x.code === code) || { code: '', description: '', kind: 'percent', value: 10, min_order_cents: 0, expires_at: '', max_uses: 0, publico: true, conta: null, active: true, usos: [] };
  const alcance = c.conta ? 'cliente' : c.publico ? 'todos' : 'codigo', clientes = state.users.filter((u) => u.role === 'cliente');
  const op = (v, r, atual) => `<option value="${v}" ${attrSelected(atual, v)}>${r}</option>`;
  openModal({ title: code ? 'Editar cupom' : 'Novo cupom', subtitle: 'Cada cliente usa o mesmo cupom uma vez.', body: `<form id="cupomForm" onsubmit="saveCoupon(event,'${esc(code)}')">
    <div class="form-grid"><label class="field">Código<input name="code" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_\\-]{3,30}" title="De 3 a 30 letras ou números, sem espaços" value="${esc(c.code)}" style="text-transform:uppercase" autocomplete="off" ${c.usos.length ? 'readonly' : ''}></label>
    <label class="field">Desconto<select name="kind" onchange="cupomCampos()">${op('percent', 'Porcentagem (%)', c.kind)}${op('fixed', 'Valor em reais (R$)', c.kind)}${op('free_shipping', 'Frete grátis', c.kind)}</select></label></div>
    <label class="field">Descrição<input name="description" maxlength="120" value="${esc(c.description)}" placeholder="Ex.: 10% na primeira compra"></label>
    <div class="form-grid"><label class="field" id="cupomValor">Valor do desconto<input name="value" type="number" min="1" step="0.01" value="${c.kind === 'fixed' ? c.value / 100 : c.value || 10}"></label>
    <label class="field">Compra mínima (R$)<input name="min" type="number" min="0" step="0.01" value="${c.min_order_cents / 100}"></label>
    <label class="field">Validade (opcional)<input name="expires" type="date" value="${c.expires_at ? diaLocal(c.expires_at) : ''}"></label>
    <label class="field">Limite de usos (0 = sem limite)<input name="max_uses" type="number" min="0" step="1" value="${c.max_uses}"></label></div>
    <div class="form-grid"><label class="field">Para quem<select name="alcance" onchange="cupomCampos()">${op('todos', 'Todos os clientes', alcance)}${op('codigo', 'Só quem digitar o código', alcance)}${op('cliente', 'Um cliente', alcance)}</select></label>
    <div class="field" id="cupomCliente">Cliente${seletor('cupom', { valor: c.conta || '', rotulo: 'Cliente do cupom', buscar: 'Buscar cliente', vazio: 'Escolha o cliente', opcoes: () => clientes.map(opcaoPessoa), escolher: () => {} })}</div></div>
    <label class="check-row"><input type="checkbox" class="toggle" name="active" ${c.active ? 'checked' : ''}><span><b>Cupom ativo</b><small>Desativado, ele some da conta dos clientes.</small></span></label></form>`,
  footer: `<button class="btn secondary" onclick="closeModal()">Cancelar</button><button class="btn primary" type="submit" form="cupomForm">${ic('save')} Salvar cupom</button>` });
  cupomCampos();
}
function cupomCampos() {
  const f = $('cupomForm');
  $('cupomValor').hidden = f.kind.value === 'free_shipping';
  f.value.disabled = f.kind.value === 'free_shipping';
  f.value.max = f.kind.value === 'percent' ? 90 : 99999;
  f.value.step = f.kind.value === 'percent' ? 1 : 0.01;
  f.value.min = f.kind.value === 'percent' ? 1 : 0.01;
  $('cupomCliente').hidden = f.alcance.value !== 'cliente';
}
async function saveCoupon(event, original) {
  event.preventDefault();
  const f = event.target;
  const r = await enviarPainel('cupom-salvar', { original, ...Object.fromEntries(new FormData(f)), conta: seletores.cupom.valor, active: f.active.checked }, original ? 'Cupom atualizado.' : 'Cupom criado.');
  if (r) closeModal();
}
function excluirCupom(code) {
  const c = state.coupons.find((x) => x.code === code);
  if (c.usos.length) return toast('Este cupom já foi usado em compras. Desative em vez de excluir.', 'error');
  confirmAction({ title: 'Excluir cupom?', body: `O cupom <b>${esc(code)}</b> deixa de existir para todos os clientes.`, label: 'Excluir cupom', danger: true, onConfirm: () => enviarPainel('cupom-excluir', { code }, 'Cupom excluído.') });
}
function verUsosCupom(code) {
  const c = state.coupons.find((x) => x.code === code);
  openDrawer({ title: 'Usos do cupom ' + code, subtitle: plural(c.usos.length, 'compra', 'compras'), body: `<div class="su-order-history">${c.usos.map((u) => `<button class="su-order-history-row" onclick="closeDrawer();go('pedidos/${esc(u.code)}')"><span><b>${esc(u.code)}</b><small>${esc(state.users.find((x) => x.id === u.conta)?.name || '')} · ${fmtDate(u.at)}</small></span><strong>− ${money(u.discount_cents / 100)}</strong>${ic('chevronRight', 17)}</button>`).join('')}</div>` });
}

// ---------- orçamentos ----------
const QUOTE_STATUS = { new: ['Novo', 'pink'], answered: ['Respondido', 'blue'], converted: ['Virou pedido', 'green'], discarded: ['Encerrado', 'neutral'] };
function renderOrcamentos() {
  const f = ui.orcamentos ??= { q: '', s: 'all' }, q = normalize(f.q);
  const lista = state.quotes.filter((x) => (f.s === 'all' || x.status === f.s) && (!q || normalize([x.code, x.name, x.email, x.service, x.description].join(' ')).includes(q)));
  const conta = (s) => state.quotes.filter((x) => x.status === s).length;
  return `<div class="page-heading"><div><div class="eyebrow">Operação</div><h1>Orçamentos</h1><p>Pedidos de orçamento feitos pelos clientes na loja.</p></div></div>
  <section class="panel"><div class="toolbar"><label class="search-field">${ic('search')}<input id="orcBusca" value="${esc(f.q)}" placeholder="Buscar por cliente, código ou projeto" aria-label="Buscar orçamento" oninput="buscarEm('orcBusca','orcamentos',this.value)"></label></div>
  <div class="tabs order-tabs">${[['all', 'Todos', state.quotes.length], ...Object.entries(QUOTE_STATUS).map(([k, [l]]) => [k, l, conta(k)])].map(([k, l, n]) => `<button class="tab ${f.s === k ? 'active' : ''}" onclick="ui.orcamentos.s='${k}';render()">${l} <span class="nav-count">${n}</span></button>`).join('')}</div>
  ${lista.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Orçamento</th><th>Cliente</th><th>Projeto</th><th>Recebido</th><th>Situação</th><th></th></tr></thead><tbody>${lista.map((x) => `<tr><td><a class="row-main order-link" href="#/orcamentos/${esc(x.code)}">${esc(x.code)}</a><span class="row-sub">${esc(x.service)} · ${x.qty} un.</span></td><td><span class="row-main">${esc(x.name)}</span><span class="row-sub">${esc(x.email)}</span></td><td><span class="row-sub truncated">${esc(x.description)}</span></td><td>${fmtDateTime(x.created_at)}</td><td>${statusBadge(...QUOTE_STATUS[x.status])}${x.respostas.length ? `<span class="row-sub">${money(x.respostas.at(-1).value_cents / 100)}</span>` : ''}</td><td><a class="icon-btn" href="#/orcamentos/${esc(x.code)}" aria-label="Abrir ${esc(x.code)}">${ic('chevronRight', 17)}</a></td></tr>`).join('')}</tbody></table></div>` : emptyState('Nenhum orçamento aqui', 'Quando um cliente pedir orçamento na loja, ele aparece nesta lista.')}</section>`;
}
function renderOrcamento(code) {
  const x = state.quotes.find((i) => i.code === code);
  if (!x) return emptyState('Orçamento não encontrado', 'Ele não está mais na lista.', `<button class="btn primary" onclick="go('orcamentos')">Voltar aos orçamentos</button>`);
  const c = esc(code), fone = suWhatsAppDigits(x.phone), msg = `Olá, ${x.name.split(' ')[0]}! Aqui é da Quartzo, sobre o seu orçamento ${code} (${x.service}).`;
  return `<div class="breadcrumbs"><a href="#/orcamentos">Orçamentos</a>${ic('chevronRight', 14)}<span>${c}</span></div><div class="page-heading"><div><div class="eyebrow">Recebido em ${fmtDateTime(x.created_at)}</div><h1>Orçamento ${c}</h1><div class="heading-badges">${statusBadge(...QUOTE_STATUS[x.status])}</div></div><div class="page-actions"><button class="btn secondary" onclick="go('orcamentos')">Voltar</button>${fone ? `<a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/${fone}?text=${encodeURIComponent(msg)}">${ic('message')}WhatsApp do cliente</a>` : ''}</div></div>
  <div class="order-detail-grid"><div class="order-detail-main"><section class="panel"><div class="panel-head"><div><h2>O que o cliente pediu</h2><p>${esc(x.service)} · ${plural(x.qty, 'unidade', 'unidades')}</p></div></div><div class="panel-body"><p class="texto-livre">${esc(x.description)}</p>${x.link ? `<p><a class="text-button" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${ic('link', 15)} Abrir referência enviada</a></p>` : ''}${x.image ? `<a href="${esc(x.image)}" target="_blank"><img class="orc-imagem" src="${esc(x.image)}" alt="Imagem de referência enviada pelo cliente"></a>` : ''}</div></section>
  ${x.respostas.length ? `<section class="panel"><div class="panel-head"><div><h2>Respostas enviadas</h2><p>Por e-mail para ${esc(x.email)}</p></div></div><div class="panel-body">${x.respostas.map((r) => `<div class="orc-resposta"><b>${money(r.value_cents / 100)}${r.prazo ? ' · ' + esc(r.prazo) : ''}</b><p class="texto-livre">${esc(r.message)}</p><small class="muted">${fmtDateTime(r.at)} · ${esc(r.por)}</small></div>`).join('')}</div></section>` : ''}
  <section class="panel"><div class="panel-head"><div><h2>Responder por e-mail</h2><p>O cliente recebe o valor, o prazo e a mensagem.</p></div></div><form class="panel-body" onsubmit="responderOrcamento(event,'${c}')"><div class="form-grid"><label class="field">Valor (R$)<input name="valor" type="number" min="0.01" step="0.01" required></label><label class="field">Prazo<input name="prazo" maxlength="80" placeholder="Ex.: 5 dias úteis"></label></div><label class="field">Mensagem<textarea name="mensagem" rows="4" maxlength="2000" required placeholder="Material, acabamento, formas de pagamento..."></textarea></label><button class="btn primary" type="submit">${ic('mail', 16)}Enviar resposta</button></form></section></div>
  <aside class="order-detail-side"><section class="panel"><div class="panel-head"><h2>Cliente</h2>${ic('user', 18)}</div><div class="panel-body"><div class="user-meta">${avatar(x.name)}<div><b>${esc(x.name)}</b><small>${esc(x.email)}</small></div></div><div class="details-list"><div><span>WhatsApp</span><b>${esc(suPhoneLabel(x.phone) || 'Não informado')}</b></div></div><button class="btn secondary full" onclick="viewUserDetails('${esc(x.conta)}')">Ver cadastro</button></div></section>
  <section class="panel"><div class="panel-head"><h2>Situação</h2>${ic('settings', 18)}</div><form class="panel-body" onsubmit="salvarOrcamento(event,'${c}')"><label class="field">Etapa<select name="status">${Object.entries(QUOTE_STATUS).map(([k, [l]]) => `<option value="${k}" ${attrSelected(x.status, k)}>${l}</option>`).join('')}</select></label><label class="field">Observação interna<textarea name="notes" rows="3" maxlength="2000">${esc(x.notes)}</textarea></label><button class="btn secondary full" type="submit">${ic('save', 16)}Salvar</button></form></section></aside></div>`;
}
async function responderOrcamento(event, code) {
  event.preventDefault();
  const f = event.target, botao = f.querySelector('button');
  botao.disabled = true;
  if (!await enviarPainel('orcamento-responder', { code, ...Object.fromEntries(new FormData(f)) }, (r) => r.email ? `Resposta enviada para ${r.email}.` : 'Resposta salva. Avise o cliente pelo WhatsApp ou e-mail.')) botao.disabled = false;
}
function salvarOrcamento(event, code) { event.preventDefault(); return enviarPainel('orcamento-atualizar', { code, ...Object.fromEntries(new FormData(event.target)) }, 'Orçamento atualizado.'); }

// ---------- suporte ----------
const CHAMADO_STATUS = { open: ['Aguardando resposta', 'pink'], answered: ['Respondido', 'blue'], waiting_customer: ['Aguardando cliente', 'amber'], closed: ['Encerrado', 'neutral'] };
const CHAMADO_ASSUNTO = { pedido: 'Pedido', troca: 'Troca ou devolução', pagamento: 'Pagamento', personalizacao: 'Personalização', conta: 'Conta', outro: 'Outro assunto' };
const contaDe = (id) => state.users.find((u) => u.id === id) || { id: '', name: 'Cliente', email: '', phone: '' };
function renderSuporte(id) {
  const f = ui.suporte ??= { q: '', s: 'ativos' }, q = normalize(f.q), atual = state.tickets.find((t) => String(t.id) === id);
  const lista = state.tickets.filter((t) => (f.s === 'all' || (f.s === 'ativos' ? t.status !== 'closed' : f.s === 'meus' ? t.assignee === state.currentUserId && t.status !== 'closed' : f.s === 'livres' ? !t.assignee && t.status !== 'closed' : t.status === f.s)) && (!q || normalize([t.code, t.subject, contaDe(t.conta).name, t.order_code].join(' ')).includes(q)));
  const item = (t) => `<a class="sup-item ${atual?.id === t.id ? 'active' : ''} ${t.status === 'open' ? 'nova' : ''}" href="#/suporte/${t.id}"><span><b>${esc(t.subject)}</b><time>${fmtDate(t.updated_at)}</time></span><small>${esc(contaDe(t.conta).name)} · ${esc(CHAMADO_ASSUNTO[t.category] || t.category)}</small><span class="sup-pe">${statusBadge(...CHAMADO_STATUS[t.status])}${t.assignee ? `<span class="sup-resp" title="Responsável: ${esc(contaDe(t.assignee).name)}">${avatar(contaDe(t.assignee).name)}</span>` : '<em>Sem responsável</em>'}</span></a>`;
  let conversa = `<div class="sup-vazio">${emptyState(state.tickets.length ? 'Escolha um chamado' : 'Nenhum chamado ainda', state.tickets.length ? 'A conversa com o cliente abre aqui.' : 'As mensagens enviadas em Minha conta › Suporte aparecem aqui.')}</div>`;
  if (atual) {
    const c = contaDe(atual.conta);
    conversa = `<header class="sup-topo"><div><h2>${esc(atual.subject)}</h2><p>${esc(atual.code)} · <button class="text-button" onclick="viewUserDetails('${esc(atual.conta)}')">${esc(c.name)}</button>${atual.order_code ? ` · <a class="text-button" href="#/pedidos/${esc(atual.order_code)}">${esc(atual.order_code)}</a>` : ''}</p></div><div class="sup-acoes">${seletorEquipe('chamado', atual.assignee, 'suporte', (v) => atribuirChamado(atual.id, v))}${atual.assignee === state.currentUserId ? '' : `<button class="btn secondary" onclick="atribuirChamado(${atual.id},state.currentUserId)">Assumir</button>`}<button class="btn secondary" onclick="mudarChamado(${atual.id},'${atual.status === 'closed' ? 'open' : 'closed'}')">${atual.status === 'closed' ? 'Reabrir' : 'Encerrar'}</button></div></header>
    <div class="sup-msgs" id="supMsgs">${atual.messages.map((m) => `<div class="sup-msg ${m.from_staff ? 'equipe' : ''}"><b>${esc(m.from_staff ? m.autor || 'Equipe Quartzo' : c.name)}</b><p class="texto-livre">${esc(m.body)}</p><small>${fmtDateTime(m.created_at)}</small></div>`).join('')}</div>
    ${atual.status === 'closed' ? '<p class="sup-fechado muted">Chamado encerrado. Reabra para responder.</p>' : `<form class="sup-form" onsubmit="responderChamado(event,${atual.id})"><textarea name="body" rows="3" maxlength="4000" required placeholder="Escreva a resposta para o cliente" aria-label="Resposta"></textarea><button class="btn primary" type="submit">${ic('message', 16)}Responder</button></form>`}`;
  }
  return `<div class="page-heading"><div><div class="eyebrow">Operação</div><h1>Suporte</h1><p>Conversas abertas pelos clientes em Minha conta.</p></div></div>
  <section class="panel sup ${atual ? 'com-conversa' : ''}"><div class="sup-lista"><div class="sup-filtros"><label class="search-field">${ic('search')}<input id="supBusca" value="${esc(f.q)}" placeholder="Buscar chamado" aria-label="Buscar chamado" oninput="buscarEm('supBusca','suporte',this.value)"></label><select aria-label="Situação" onchange="ui.suporte.s=this.value;render()"><option value="ativos" ${attrSelected(f.s, 'ativos')}>Em andamento</option><option value="meus" ${attrSelected(f.s, 'meus')}>Meus chamados</option><option value="livres" ${attrSelected(f.s, 'livres')}>Sem responsável</option>${Object.entries(CHAMADO_STATUS).map(([k, [l]]) => `<option value="${k}" ${attrSelected(f.s, k)}>${l}</option>`).join('')}<option value="all" ${attrSelected(f.s, 'all')}>Todos</option></select></div>${lista.map(item).join('') || '<p class="muted" style="padding:20px">Nenhum chamado nesta lista.</p>'}</div><div class="sup-conversa">${atual ? `<a class="sup-voltar" href="#/suporte">${ic('chevronLeft', 16)}Chamados</a>` : ''}${conversa}</div></section>`;
}
function afterSuporteRender() { const m = $('supMsgs'); if (m) m.scrollTop = m.scrollHeight; }
async function responderChamado(event, id) {
  event.preventDefault();
  const f = event.target, body = f.body.value.trim();
  if (!body) return;
  f.querySelector('button').disabled = true;
  if (!await enviarPainel('chamado-responder-equipe', { id, body }, 'Resposta enviada. O cliente vê na conta dele.')) f.querySelector('button').disabled = false;
}
function atribuirChamado(id, assignee) { return enviarPainel('chamado-atribuir', { id, assignee }, assignee ? 'Chamado com ' + contaDe(assignee).name + '.' : 'Chamado sem responsável.'); }
function mudarChamado(id, status) { return enviarPainel('chamado-status', { id, status }, status === 'closed' ? 'Chamado encerrado.' : 'Chamado reaberto.'); }

// ---------- filtros do catálogo ----------
/** O que cada filtro mostra na loja, a partir dos produtos publicados. */
function opcoesFiltro(id) {
  const ativos = state.products.filter((p) => p.status === 'active'), unicos = (l) => [...new Set(l.filter(Boolean))];
  if (id === 'categorias') return unicos(ativos.map((p) => p.category));
  if (id === 'kit') return unicos(ativos.flatMap((p) => PRODUTOS_ML.find((m) => m.id === p.id)?.kit || []));
  if (id === 'disponibilidade') return unicos(ativos.map((p) => (p.availability === 'ready' ? 'Pronta entrega' : 'Sob encomenda')));
  if (id === 'preco') { const precos = ativos.map((p) => p.price); return precos.length && Math.min(...precos) < Math.max(...precos) ? ['De ' + money(Math.min(...precos)) + ' a ' + money(Math.max(...precos))] : []; }
  return unicos(ativos.flatMap((p) => p.colors)).map((c) => CATALOG_COLORS[c] || c);
}
function renderCatalogFilters() {
  const minimo = { categorias: 2, disponibilidade: 2, kit: 1, preco: 1, cores: 1 };
  return `<div class="page-heading"><div><div class="eyebrow">Organização da loja</div><h1>Filtros do catálogo</h1><p>Escolha quais filtros aparecem na loja, o nome e a ordem de cada um.</p></div><div class="page-actions"><a class="btn secondary" href="/#catalogo" target="_blank">${ic('eye')} Ver na loja</a></div></div>
  <div class="info-callout" style="margin-bottom:18px">${ic('filter')}<span>As opções de cada filtro saem dos produtos publicados: cadastre categorias, cores e disponibilidade em <a href="#/produtos">Produtos</a>.</span></div>
  ${state.catalogFilters.map((f, i) => { const ops = opcoesFiltro(f.id), semOpcoes = ops.length < minimo[f.id]; return `<section class="panel filtro-linha"><div class="filtro-ordem"><button class="icon-btn" aria-label="Subir ${esc(f.name)}" ${i ? '' : 'disabled'} onclick="moverFiltro(${i},-1)">${ic('arrowUp', 16)}</button><button class="icon-btn" aria-label="Descer ${esc(f.name)}" ${i < state.catalogFilters.length - 1 ? '' : 'disabled'} onclick="moverFiltro(${i},1)">${ic('arrowDown', 16)}</button></div><div class="filtro-corpo"><input aria-label="Nome do filtro" maxlength="40" value="${esc(f.name)}" onchange="mudarFiltro(${i},{name:this.value})"><div class="filter-options">${ops.slice(0, 10).map((o) => `<span class="option-pill">${esc(o)}</span>`).join('')}${ops.length > 10 ? `<span class="option-pill">+${ops.length - 10}</span>` : ''}</div>${semOpcoes ? '<p class="help">Os produtos publicados ainda não têm opções suficientes: este filtro não aparece na loja por enquanto.</p>' : ''}</div><label class="check-row"><input type="checkbox" class="toggle" aria-label="Mostrar ${esc(f.name)} na loja" ${f.active ? 'checked' : ''} onchange="mudarFiltro(${i},{active:this.checked})"></label></section>`; }).join('')}`;
}
function salvarFiltros(lista) { return enviarPainel('filtros-salvar', { filtros: lista }, 'Filtros atualizados na loja.'); }
function mudarFiltro(i, campos) { return salvarFiltros(state.catalogFilters.map((f, n) => (n === i ? { ...f, ...campos } : f))); }
function moverFiltro(i, passo) { const l = [...state.catalogFilters]; [l[i], l[i + passo]] = [l[i + passo], l[i]]; return salvarFiltros(l); }

// ---------- novo pedido (compra combinada no atendimento) ----------
const ORIGEM = { site: 'Site', whatsapp: 'WhatsApp', instagram: 'Instagram', manual: 'Loja', desktop: 'Outro' };
const clientesAtivos = () => state.users.filter((u) => u.role === 'cliente' && u.status === 'active').sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
const itemNovo = (p) => p ? { productId: p.id, productName: p.name, qty: 1, unitPrice: promoPrice(p, state.settings.promos[p.id] || 0), color: p.colors?.[0] || '', text: '', font: '', notes: '' } : { productId: 0, productName: '', qty: 1, unitPrice: 0, color: '', text: '', font: '', notes: '' };
function openNewOrder(source = null, customerId = '') {
  const first = state.products.find((p) => p.status === 'active'), clientes = clientesAtivos();
  const conta = customerId || (source && clientes.some((u) => u.id === source.customerId) ? source.customerId : '');
  ui.orderDraft = { customerId: conta, semConta: Boolean(source && !source.customerId) || !clientes.length, nome: source && !source.customerId ? customerFor(source).name : '', telefone: source && !source.customerId ? customerFor(source).phone : '', email: source && !source.customerId ? customerFor(source).email : '',
    origem: source && source.source !== 'site' ? source.source : 'whatsapp', priority: 'normal', dueDate: dayISO(3), payment: 'pending', deliveryType: 'pickup', shipping: 0, discount: 0, notes: '', avisar: true,
    items: source ? JSON.parse(JSON.stringify(source.items)) : [itemNovo(first)] };
  showOrderDraft();
}
function showOrderDraft() {
  const d = ui.orderDraft, set = (k) => `ui.orderDraft.${k}=this.value`;
  const escolha = (k, titulo, ops) => `<div class="escolha"><small>${titulo}</small><div role="group" aria-label="${titulo}">${ops.map(([v, icone, nome]) => `<button type="button" data-escolha="${k}:${v}" aria-pressed="${d[k] === v}" onclick="escolherDraft(this,'${k}','${v}')">${ic(icone, 17)}${nome}</button>`).join('')}</div></div>`;
  const rolagem = $('modalOverlay').hidden ? 0 : $('modalBody').scrollTop;
  openModal({ title: 'Novo pedido', subtitle: 'Registre uma compra combinada no atendimento.', size: 'lg', body: `<form id="newOrderForm" onsubmit="saveNewOrder(event)">
    <div class="form-section"><div class="section-title"><h3>Quem comprou</h3></div>
      <div class="seg" role="group" aria-label="Quem comprou"><button type="button" class="${d.semConta ? '' : 'on'}" onclick="ui.orderDraft.semConta=false;showOrderDraft()">Tem conta no site</button><button type="button" class="${d.semConta ? 'on' : ''}" onclick="ui.orderDraft.semConta=true;showOrderDraft()">Ainda não tem conta</button></div>
      ${d.semConta ? `<div class="form-grid three"><label class="field">Nome<input id="draftNome" required minlength="2" maxlength="80" value="${esc(d.nome)}" oninput="${set('nome')}"></label><label class="field">WhatsApp<input id="draftFone" type="tel" maxlength="20" value="${esc(d.telefone)}" placeholder="DDD + número" oninput="${set('telefone')}"></label><label class="field">E-mail (opcional)<input id="draftEmail" type="email" maxlength="120" value="${esc(d.email)}" oninput="${set('email')}"></label></div><p class="help">Quando a pessoa criar a conta, abra a compra e clique em “Vincular a uma pessoa”.</p>`
        : `<div class="field">Conta do cliente${seletor('cliente', { valor: d.customerId, rotulo: 'Conta do cliente', buscar: 'Nome, e-mail ou WhatsApp', vazio: 'Escolha a pessoa', opcoes: () => clientesAtivos().map(opcaoPessoa), escolher: (v) => { ui.orderDraft.customerId = v; } })}</div><p class="help">A compra aparece em Minha conta › Pedidos dessa pessoa.</p>`}</div>
    <div class="form-section"><div class="section-title"><h3>Como foi combinado</h3></div><div class="escolhas">${escolha('origem', 'Por onde', [['whatsapp', 'message', 'WhatsApp'], ['instagram', 'instagram', 'Instagram'], ['manual', 'bag', 'Na loja']])}${escolha('payment', 'Pagamento', [['pending', 'clock', 'Pendente'], ['partial', 'tag', 'Parcial'], ['paid', 'checkCircle', 'Pago']])}${escolha('deliveryType', 'Recebimento', [['pickup', 'bag', 'Retirada'], ['delivery', 'map', 'Entrega']])}</div><div class="form-grid three"><label class="field">Entrega prevista<input type="date" id="draftDue" value="${d.dueDate}" onchange="${set('dueDate')}"></label><label class="field">Frete (R$)<input type="number" min="0" step="0.01" value="${d.shipping}" oninput="ui.orderDraft.shipping=Number(this.value);draftTotal()"></label><label class="field">Desconto (R$)<input id="draftDiscount" type="number" min="0" step="0.01" value="${d.discount}" oninput="ui.orderDraft.discount=Number(this.value);draftTotal()"></label></div></div>
    <div class="form-section"><div class="section-title"><h3>Itens</h3><button class="btn ghost small" type="button" onclick="ui.orderDraft.items.push(itemNovo(state.products.find(p=>p.status==='active')));showOrderDraft()">${ic('plus', 16)}Adicionar item</button></div><div class="draft-items">${d.items.map(draftItemHTML).join('')}</div></div>
    <label class="field">Observação interna<textarea rows="2" maxlength="2000" oninput="${set('notes')}">${esc(d.notes)}</textarea></label>
    <label class="check-row"><input type="checkbox" class="toggle" ${d.avisar ? 'checked' : ''} onchange="ui.orderDraft.avisar=this.checked"><span><b>Enviar o resumo por e-mail</b><small>Se estiver pago, vai o comprovante.</small></span></label>
    <div class="summary-line total-line"><span>Total do pedido</span><b id="draftTotal"></b></div></form>`, footer: `<button class="btn secondary" onclick="closeModal()">Cancelar</button><button class="btn primary" type="submit" form="newOrderForm">${ic('check', 17)}Criar pedido</button>` });
  draftTotal();
  if (rolagem) requestAnimationFrame(() => requestAnimationFrame(() => { $('modalBody').scrollTop = rolagem; }));
}
function escolherDraft(botao, campo, valor) { ui.orderDraft[campo] = valor; botao.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === botao))); }
function draftTotal() { const d = ui.orderDraft; $('draftTotal').textContent = money(Math.max(0, d.items.reduce((s, i) => s + i.qty * i.unitPrice, 0) + d.shipping - d.discount)); }
function draftItemHTML(item, i) {
  const p = state.products.find((x) => x.id === Number(item.productId)), it = `ui.orderDraft.items[${i}]`, cores = [...new Set([item.color || '', ...(p?.colors || [])])];
  return `<div class="draft-item"><div class="draft-item-top"><div class="field">Produto${seletor('item' + i, { valor: p ? p.id : 0, rotulo: 'Produto do item ' + (i + 1), buscar: 'Buscar produto', opcoes: () => [{ id: 0, titulo: 'Item combinado', sub: 'Fora do catálogo: você escreve o nome e o valor', icone: 'edit' }, ...state.products.filter((x) => x.status === 'active' || x.id === item.productId).map(opcaoProduto)], escolher: (v) => setDraftProduct(i, v) })}</div><label class="field qty-field">Qtd.<input type="number" min="1" max="10000" required value="${item.qty}" oninput="${it}.qty=Number(this.value);draftTotal()"></label><label class="field qty-field">Valor un.<input type="number" min="0" step="0.01" required aria-label="Valor do item ${i + 1}" value="${item.unitPrice}" oninput="${it}.unitPrice=Number(this.value);draftTotal()"></label><button class="icon-btn" type="button" aria-label="Remover item ${i + 1}" ${ui.orderDraft.items.length === 1 ? 'disabled' : ''} onclick="ui.orderDraft.items.splice(${i},1);showOrderDraft()">${ic('trash', 16)}</button></div>
    ${p ? '' : `<label class="field">O que foi combinado<input required maxlength="100" aria-label="Nome do item ${i + 1}" value="${esc(item.productName)}" placeholder="Ex.: 50 cartões de visita 300 g" oninput="${it}.productName=this.value"></label>`}
    <div class="form-grid">${cores.length > 1 ? `<label class="field">Cor<select onchange="${it}.color=this.value">${cores.map((c) => `<option value="${c}" ${attrSelected(item.color, c)}>${colorLabel(c)}</option>`).join('')}</select></label>` : ''}<label class="field">Nome ou texto (opcional)<input maxlength="45" value="${esc(item.text)}" oninput="${it}.text=this.value"></label></div></div>`;
}
function setDraftProduct(i, id) { const item = ui.orderDraft.items[i], p = state.products.find((x) => x.id === Number(id)); ui.orderDraft.items[i] = { ...itemNovo(p), qty: item.qty, text: item.text }; showOrderDraft(); }
async function saveNewOrder(event) {
  event.preventDefault();
  const d = ui.orderDraft;
  if (!d.semConta && !d.customerId) return toast('Escolha a conta do cliente.', 'error');
  if (d.items.some((i) => !Number.isInteger(i.qty) || i.qty < 1 || !(i.unitPrice >= 0) || !i.productName.trim())) return toast('Confira o nome, a quantidade e o valor dos itens.', 'error');
  const r = await enviarPainel('pedido-criar', { conta: d.semConta ? null : d.customerId, cliente: { name: d.nome, phone: d.telefone, email: d.email }, origem: d.origem, payment: d.payment, due_date: d.dueDate, delivery_type: d.deliveryType, shipping_cents: Math.round(d.shipping * 100), discount_cents: Math.round(d.discount * 100), priority: d.priority, assignee: state.currentUserId, notes: d.notes, avisar: d.avisar,
    items: d.items.map((i) => ({ product_id: i.productId, product_name: i.productName, qty: i.qty, unit_price_cents: Math.round(i.unitPrice * 100), color: i.color, custom_text: i.text, font: i.font, notes: i.notes, image: i.image || productImage(state.products.find((p) => p.id === i.productId)) })) },
  (x) => 'Pedido ' + x.code + ' criado.' + (x.email ? ' Resumo enviado para ' + x.email + '.' : ''));
  if (r) { closeModal(); go('pedidos/' + r.code); }
}

// ---------- vincular uma compra a uma pessoa ----------
function vinculoHTML(order, c) {
  if (!pode('vendas')) return '';
  const id = esc(order.id), doSite = order.source === 'site';
  if (!order.customerId) return `<div class="info-callout compact">${ic('link', 16)}<span>Esta compra ainda não aparece na conta de ninguém.</span></div><button class="btn primary full" onclick="openVincular('${id}')">${ic('link', 16)}Vincular a uma pessoa</button>`;
  return `${doSite ? '' : `<p class="help">${ic('checkCircle', 14)} Aparece em Minha conta de ${esc(c.name)}.</p>`}<button class="btn secondary full" onclick="viewUserDetails('${esc(c.id)}')">Ver cadastro do cliente</button>${doSite ? '' : `<button class="btn ghost full" style="margin-top:8px" onclick="openVincular('${id}')">${ic('link', 16)}Trocar ou desvincular</button>`}`;
}
const mesmoFone = (a, b) => { const x = suWhatsAppDigits(a), y = suWhatsAppDigits(b); return x.length >= 12 && x === y; };
function listaVincular(code, busca) {
  const o = state.orders.find((x) => x.id === code), c = customerFor(o), q = suNormalize(busca.trim());
  const igual = (u) => (!o.customerId && (mesmoFone(u.phone, c.phone) || (c.email && u.email === c.email)));
  const lista = clientesAtivos().filter((u) => u.id !== o.customerId && (!q || suNormalize(u.name + ' ' + u.email + ' ' + u.phone).includes(q))).sort((a, b) => igual(b) - igual(a)).slice(0, 30);
  return lista.length ? lista.map((u) => `<button type="button" class="sel-op" onclick="vincularCompra('${esc(code)}','${esc(u.id)}')">${avatar(u.name)}<span class="sel-txt"><b>${esc(u.name)}</b><small>${esc(u.email)}${u.phone ? ' · ' + esc(suPhoneLabel(u.phone)) : ''}</small></span>${igual(u) ? statusBadge('Mesmo contato', 'green') : ''}${ic('chevronRight', 17)}</button>`).join('') : '<p class="muted" style="padding:16px">Nenhum cliente encontrado.</p>';
}
function openVincular(code) {
  const o = state.orders.find((x) => x.id === code), c = customerFor(o), id = esc(code);
  openModal({ title: 'Vincular ' + code, subtitle: o.customerId ? 'Hoje está na conta de ' + c.name + '.' : 'Comprado por ' + c.name + (c.phone ? ' · ' + suPhoneLabel(c.phone) : '') + '.', body: `<label class="search-field">${ic('search')}<input autofocus placeholder="Buscar por nome, e-mail ou WhatsApp" aria-label="Buscar pessoa" oninput="$('listaVincular').innerHTML=listaVincular('${id}',this.value)"></label><div class="lista-vincular" id="listaVincular">${listaVincular(code, '')}</div><label class="check-row"><input type="checkbox" class="toggle" id="vincularAvisar" checked><span><b>Avisar por e-mail</b><small>Envia o resumo da compra para a pessoa.</small></span></label><p class="help">A pessoa passa a ver a compra, a etapa, o prazo e o rastreio em Minha conta.</p>`,
    footer: `${o.customerId ? `<button class="btn ghost danger-text" onclick="vincularCompra('${id}','')">Desvincular</button>` : ''}${pode('clientes') ? `<button class="btn secondary" onclick="cadastrarEVincular('${id}')">${ic('plus', 16)}Cadastrar pessoa</button>` : ''}` });
}
async function vincularCompra(code, conta) {
  const u = state.users.find((x) => x.id === conta), avisar = $('vincularAvisar')?.checked ?? false;
  const r = await enviarPainel('pedido-vincular', { code, conta: conta || null, avisar }, (x) => conta ? 'Compra vinculada a ' + (u?.name || 'cliente') + '.' + (x.email ? ' E-mail enviado.' : '') : 'Compra desvinculada.');
  if (r) closeModal();
}
function cadastrarEVincular(code) {
  const c = customerFor(state.orders.find((x) => x.id === code));
  openUserEditor('', { name: c.name, email: c.email || '', phone: c.phone || '', vincular: true });
  ui.vincularDepois = code;
}
