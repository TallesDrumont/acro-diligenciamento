/* =====================================================================
 * ACRO | Diligenciamento — Telas principais
 * ---------------------------------------------------------------------
 * Filtros, indicadores, funil (kanban), tabela de pedidos, serviços,
 * qualidade da base e base completa de 28 colunas.
 * ===================================================================== */
'use strict';

const App = {
  activeTab: 'orders',
  page: 1,
  pageSize: 15,
  filtered: [],
  onlyMissingReasons: false,
  orders() { return Store.state.orders; }
};

/* ---------- Avisos e caixa genérica ---------- */
function notice(message, tone = '') {
  const el = $('globalNotice');
  el.textContent = message; el.className = 'order-notice ' + tone; el.hidden = !message;
  clearTimeout(notice.timer);
  if (message) notice.timer = setTimeout(() => { el.hidden = true; }, 12000);
}

function openDialog(title, html, { wide = false } = {}) {
  const d = $('genericDialog');
  $('genericTitle').textContent = title;
  $('genericBody').innerHTML = html;
  d.classList.toggle('wide', wide);
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d;
}
function closeDialog() { if ($('genericDialog').open) $('genericDialog').close(); }

/* ---------- Opções dos filtros ---------- */
function refreshFilterOptions() {
  const orders = App.orders();
  for (const key of ['base', 'seller', 'client']) {
    const select = $(key), previous = select.value;
    select.querySelectorAll('option:not(:first-child)').forEach(o => o.remove());
    const extra = key === 'seller' ? CFG.sellers : key === 'base' ? CFG.bases : [];
    const values = [...new Set([...orders.map(o => o[key]).filter(v => String(v || '').trim()), ...extra])]
      .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' }));
    for (const v of values) select.add(new Option(v, v));
    select.value = [...select.options].some(o => o.value === previous) ? previous : '';
  }
  const ref = $('referenceFilter'), previous = ref.value;
  for (const [kind, group] of [['oc', 'ocReferenceOptions'], ['os', 'osReferenceOptions']]) {
    $(group).innerHTML = '';
    const values = [...new Set(orders.map(o => o[kind]).filter(v => String(v || '').trim()))]
      .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' }));
    for (const v of values) $(group).append(new Option(v, `ref:${kind}:${encodeURIComponent(v)}`));
  }
  ref.value = [...ref.options].some(o => o.value === previous) ? previous : '';
}

function matchesReference(o) {
  const value = $('referenceFilter').value;
  if (!value) return true;
  const has = v => String(v || '').trim() !== '';
  if (value === 'scope:oc') return has(o.oc);
  if (value === 'scope:os') return has(o.os);
  if (value === 'scope:both') return has(o.oc) && has(o.os);
  const [, kind, code] = value.split(':');
  return norm(o[kind]) === norm(decodeURIComponent(code));
}

/* ---------- Atualização geral (recalcula e redesenha) ---------- */
function update() {
  const ref = $('asof').value;
  if (!valid(ref)) return;
  refreshDuplicates(App.orders());
  const q = norm($('search').value);
  const stateFilter = $('state').value;
  let list = App.orders().map(o => classify(o, ref)).filter(o =>
    (!q || norm([o.pv, o.client, o.po, o.oc, o.os, o.virtualOs, o.nf].join(' ')).includes(q)) &&
    ['base', 'seller', 'client'].every(k => !$(k).value || o[k] === $(k).value) &&
    matchesReference(o) &&
    (!stateFilter || (stateFilter.startsWith('status:') ? norm(o.status) === norm(stateFilter.slice(7)) : stateFilter === 'Em atraso' ? o.open && o.late > 0 : o.state === stateFilter)));
  const missing = list.filter(o => hasDelay(o) && !hasReason(o)).length;
  $('missingReasons').textContent = `Atrasos sem justificativa (${missing})`;
  $('missingReasons').setAttribute('aria-pressed', String(App.onlyMissingReasons));
  if (App.onlyMissingReasons) list = list.filter(o => hasDelay(o) && !hasReason(o));
  App.filtered = list;

  renderKpis(); renderStages(); renderRisk();
  $('priority').innerHTML = orderTable([...list.filter(o => o.open)].sort((a, b) => b.rank - a.rank).slice(0, 6));
  const distinct = new Set(list.map(o => o.pv)).size;
  $('scope').textContent = App.activeTab === 'services'
    ? `Serviços: ${serviceRows(App.orders()).length} registros. Os filtros de pedidos não se aplicam a esta visão.`
    : `${list.length} de ${App.orders().length} registros · ${distinct} PVs distintos · Referência: ${date(ref)}`;
  renderOrders(); renderQuality(); renderServices(); renderFullBase(); renderJourney();
  $('milestoneAlerts').textContent = 'Alertas (' + milestoneAlerts(App.orders()).length + ')';
  $('storeStatus').textContent = Store.status;
}

function renderKpis() {
  const list = App.filtered;
  const open = list.filter(o => o.open), done = list.filter(o => o.done), late = open.filter(o => o.late > 0);
  const eligible = done.filter(o => valid(o.due) && valid(o.end)), onTime = eligible.filter(o => o.end <= o.due);
  const review = list.filter(o => o.state === 'Revisar');
  const cards = [
    ['Registros na visão', list.length, `${new Set(list.map(o => o.pv)).size} PVs distintos`, ''],
    ['Em aberto', open.length, `${review.length} com situação a revisar`, ''],
    ['Em atraso', late.length, 'Registros abertos com prazo vencido', 'red'],
    ['Concluídos', done.length, `${list.filter(o => o.cancel).length} cancelados na visão`, 'teal'],
    ['Entregas no prazo', eligible.length ? Math.round(onTime.length / eligible.length * 100) + '%' : '—', `${onTime.length} de ${eligible.length} concluídos com datas`, 'teal']
  ];
  $('kpis').innerHTML = cards.map(([l, v, s, c]) => `<article class="kpi ${c}"><span class="kpi-label">${l}</span><strong>${v}</strong><small>${s}</small></article>`).join('');
}

function renderStages() {
  const open = App.filtered.filter(o => o.open);
  const counts = STAGES.map(s => open.filter(o => o.stage === s).length), max = Math.max(...counts, 1);
  $('stages').innerHTML = STAGES.map((s, i) => `<div class="bar-row"><span>${s}</span><div class="bar-track"><div class="bar-fill" style="width:${counts[i] / max * 100}%"></div></div><b>${counts[i]}</b></div>`).join('');
}

function renderRisk() {
  const open = App.filtered.filter(o => o.open);
  const risks = [
    ['Prazo vencido', open.filter(o => o.late > 0).length, 'red-text'],
    ['Vence em até 7 dias', open.filter(o => o.remaining !== null && o.remaining >= 0 && o.remaining <= 7).length, 'amber-text'],
    ['Prazo acima de 7 dias', open.filter(o => o.remaining > 7).length, ''],
    ['Sem prazo informado', open.filter(o => o.remaining === null).length, 'amber-text']
  ];
  $('risk').innerHTML = risks.map(([l, n, c]) => `<div class="risk-row ${c}"><span>${l}</span><b>${n}</b></div>`).join('');
}

/* ---------- Funil (kanban) ---------- */
function renderJourney() {
  const list = [...App.filtered].sort((a, b) => b.rank - a.rank);
  const columns = [['Comercial / triagem', 'Comercial'], ['Compras', 'Compras'], ['Transferência', 'Transferência'], ['Produção / inspeção', 'Produção / serviço'], ['Faturamento', 'Faturamento'], ['Entrega / coleta', 'Entrega / coleta'], ['Concluído', 'Concluídos']];
  if (list.some(o => o.cancel)) columns.push(['Cancelado', 'Cancelados']);
  const bucket = o => o.cancel ? 'Cancelado' : o.done ? 'Concluído' : o.stage;
  const colors = ['#7665dc', '#ba7b28', '#497bb6', '#9364ba', '#598ba0', '#29978a', '#528363', '#889793'];
  $('journeyCount').textContent = `${list.length} registros · ${list.filter(o => o.open).length} em aberto · ordenados por prioridade`;
  $('journeyTable').innerHTML = `<div class="kanban-board" tabindex="0" role="region" aria-label="Funil de diligenciamento; role para os lados para ver todas as etapas">${columns.map(([key, title], i) => {
    const orders = list.filter(o => bucket(o) === key);
    return `<section class="kanban-column" style="--column-color:${colors[i]}" aria-label="${esc(title)}">
      <header><div><h3>${esc(title)}</h3><span class="column-count">${orders.length}</span></div><p>${orders.filter(o => o.open && o.late).length} com prazo vencido</p></header>
      <div class="kanban-cards">${orders.length ? orders.map(cardHTML).join('') : '<div class="column-empty">Nenhum pedido<br>nesta etapa</div>'}</div></section>`;
  }).join('')}</div>`;
}

function cardHTML(o) {
  const tone = o.state === 'Revisar' ? 'review' : o.late ? 'late' : o.done ? 'done' : o.cancel ? 'unknown' : 'active';
  return `<button class="order-card ${tone}" data-id="${esc(o.id)}" aria-label="Abrir PV ${esc(o.pv)}, ${esc(o.client)}">
    <div class="card-top"><span>PV ${esc(o.pv || '—')}</span><span class="card-icon" aria-hidden="true">↗</span></div>
    <strong class="card-client">${esc(o.client || 'Sem cliente')}</strong>
    <span class="card-owner">${esc(o.seller || 'Sem vendedor')} <span>· ${esc(o.base || 'Sem base')}</span></span>
    <span class="card-status">${esc(o.status || 'Status não informado')}</span>
    <div class="card-date"><span>Previsão</span><b>${esc(date(o.due))}</b></div>
    <div class="card-bottom"><span class="card-deadline">${deadline(o)}</span>${o.state === 'Revisar' ? '<span class="review-marker">Revisar</span>' : ''}</div>
    ${duplicates.has(o.pv) ? '<span class="card-duplicate">PV repetido</span>' : ''}</button>`;
}

/* ---------- Tabela operacional de pedidos ----------
   reason: false oculta a coluna "Justificativa do atraso" (Carteira, v1.6).
   A justificativa continua na ficha do pedido, etapa Entrega. */
function orderTable(items, { reason = true } = {}) {
  if (!items.length) return '<div class="empty">Nenhum pedido encontrado para os filtros selecionados.</div>';
  return `<div class="table-wrap"><table class="operational-table"><thead><tr><th>PV</th><th>Cliente / vendedor</th><th>Início do processo</th><th>Previsão atual</th><th>Fim da inspeção</th><th>Aprovação cliente</th><th>Situação</th><th>OC de compras</th><th>Base</th><th>Transferência OS</th><th>Transferência Virtual</th>${reason ? '<th>Justificativa do atraso</th>' : ''}<th>Acompanhamento</th></tr></thead><tbody>${items.map(o => `<tr>
    <td><button class="pv-link" data-id="${esc(o.id)}">${esc(o.pv || 'Sem PV')}</button>${duplicates.has(o.pv) ? '<small>PV repetido</small>' : ''}</td>
    <td>${esc(o.client || 'Não informado')}${o.orderType ? `<small>${esc(o.orderType)}</small>` : ''}<small>${esc(o.seller || 'Sem vendedor')}</small><small>PO: ${esc(o.po || '—')}</small></td>
    <td>${esc(date(o.start))}</td>
    <td>${esc(date(o.due))}${hasRescheduledDue(o) ? `<small class="promise-original">Promessa original: ${esc(date(o.originalDue))}</small><small class="promise-rescheduled">Reprogramada</small>` : '<small>Promessa original</small>'}<small>${deadline(o)}</small></td>
    <td>${esc(date(o.inspectionEnd))}</td>
    <td>${esc(date(o.clientApproval))}${isServiceLike(o) ? `<small><button class="quiet small" data-service-edit="${esc(o.id)}">Atualizar inspeção</button></small>` : ''}</td>
    <td>${badge(o)}<small>${esc(o.status || 'Sem status')}</small></td>
    <td>${referenceValue(o, 'oc')}${o.ocDue ? `<small>Previsão de entrega da OC: ${esc(date(o.ocDue))}</small>` : ''}</td>
    <td>${esc(o.base || '—')}</td>
    <td>${referenceValue(o, 'os')}</td>
    <td>${o.virtualTransfer === 'SIM' ? referenceValue(o, 'virtualOs') : esc(o.virtualTransfer || '—')}</td>
    ${reason ? reasonCell(o) : ''}
    <td><button class="quiet small" data-id="${esc(o.id)}">Ver detalhes</button> <button type="button" class="quiet small delete-order" data-delete-order="${esc(o.id)}" aria-label="Excluir pedido ${esc(o.pv || 'sem PV')}">Excluir</button></td>
  </tr>`).join('')}</tbody></table></div>`;
}

function reasonCell(o) {
  const delayed = hasDelay(o);
  return `<td class="reason-cell">${hasReason(o) ? `<p class="reason-excerpt">${esc(o.reason)}</p>` : `<span class="${delayed ? 'missing-reason' : 'reason-empty'}">${delayed ? 'Justificativa pendente' : 'Não informada'}</span>`}<button class="quiet small reason-button" data-reason-id="${esc(o.id)}">${hasReason(o) ? 'Ver / editar' : 'Registrar justificativa'}</button></td>`;
}

function byNewestStart(a, b) {
  return (valid(b.start) ? b.start : '').localeCompare(valid(a.start) ? a.start : '') || (b.createdAt || '').localeCompare(a.createdAt || '') || a.id.localeCompare(b.id);
}
function sortedOrders() {
  const mode = $('sort').value;
  return [...App.filtered].sort((a, b) =>
    mode === 'startDesc' ? byNewestStart(a, b)
      : mode === 'client' ? String(a.client).localeCompare(String(b.client), 'pt-BR')
        : mode === 'pv' ? String(a.pv).localeCompare(String(b.pv), undefined, { numeric: true })
          : mode === 'due' ? (valid(a.due) ? a.due : '9999').localeCompare(valid(b.due) ? b.due : '9999')
            : b.rank - a.rank);
}
function renderOrders() {
  const total = Math.max(1, Math.ceil(App.filtered.length / App.pageSize));
  App.page = Math.min(App.page, total);
  $('orderTable').innerHTML = orderTable(sortedOrders().slice((App.page - 1) * App.pageSize, App.page * App.pageSize), { reason: false });
  $('pageInfo').textContent = `Página ${App.page} de ${total} · ${App.filtered.length} registros`;
  $('prev').disabled = App.page === 1; $('next').disabled = App.page === total;
}

/* ---------- Qualidade da base ---------- */
function renderQuality() {
  const list = App.filtered.filter(o => o.issues.length), all = App.orders();
  $('qualitySummary').innerHTML = `<div class="quality-note"><strong>${list.length} registros com pontos de atenção nesta visão.</strong><br>Há ${all.length} registros e ${new Set(all.map(o => o.pv)).size} PVs distintos na base atual. Duplicidades importadas foram preservadas.</div>`;
  $('qualityTable').innerHTML = list.length ? `<div class="table-wrap"><table><thead><tr><th>PV</th><th>Cliente</th><th>Origem</th><th>Pontos de atenção</th></tr></thead><tbody>${list.map(o => `<tr><td><button class="pv-link" data-id="${esc(o.id)}">${esc(o.pv || 'Sem PV')}</button></td><td>${esc(o.client)}</td><td>${esc(o.origin === 'planilha' ? 'Planilha, linha ' + o.row : 'Cadastro no portal')}</td><td class="wrap">${o.issues.map(esc).join(' · ')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum ponto de atenção nos registros filtrados.</div>';
}

/* ---------- Serviços ---------- */
function renderServices() {
  const rows = serviceRows(App.orders());
  $('serviceTable').innerHTML = rows.length ? `<div class="table-wrap"><table><thead><tr><th>PV / cliente</th><th>Tipo de serviço</th><th>Início</th><th>Previsão de inspeção</th><th>Fim da inspeção</th><th>Previsão de aprovação</th><th>Aprovação cliente</th><th>Tipo atual</th><th>Ação</th></tr></thead><tbody>${rows.map(s => `<tr><td><button class="pv-link" data-id="${esc(s.id)}">${esc(s.pv || 'Sem PV')}</button><small>${esc(s.client)}</small></td><td>${esc(s.type)}</td><td>${date(s.start)}</td><td>${date(s.due)}</td><td>${date(s.end)}</td><td>${date(s.approvalDue)}</td><td>${s.approval ? date(s.approval) : '<span class="badge review">Sem registro</span>'}</td><td>${esc(s.orderType || 'SERVIÇO')}</td><td><button class="quiet small" data-service-edit="${esc(s.id)}">Atualizar inspeção</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum serviço cadastrado. Cadastre um pedido do tipo SERVIÇO em “+ Novo pedido”.</div>';
}

/* ---------- Base completa (28 colunas) ---------- */
function renderFullBase() {
  const list = [...App.filtered].sort(byNewestStart);
  $('fullBaseCount').textContent = `${list.length} registros · ${CFG.columns.length} colunas da planilha`;
  $('fullBase').innerHTML = `<div class="table-wrap full-base-scroll" tabindex="0" role="region" aria-label="Base operacional completa; role horizontalmente para consultar todas as colunas"><table class="full-base-table"><thead><tr class="column-groups">${CFG.columnGroups.map(([n, c]) => `<th colspan="${c}" scope="colgroup">${n}</th>`).join('')}</tr><tr>${CFG.columns.map(c => `<th scope="col">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${list.length ? list.map(o => `<tr>${CFG.columns.map(c => `<td class="${c.key === 'reason' ? 'source-note' : ''}">${c.key === 'pv' ? `<button class="pv-link" data-id="${esc(o.id)}">${esc(o.pv || 'Sem PV')}</button>` : referenceValue(o, c.key)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${CFG.columns.length}" class="empty">Nenhum pedido encontrado para os filtros selecionados.</td></tr>`}</tbody></table></div>`;
}

/* ---------- Navegação entre telas ---------- */
const TAB_TITLES = { overview: 'Dashboard e funil', orders: 'Pedidos', services: 'Serviços', schedule: 'Agendamento de Entrega', quality: 'Qualidade da base' };
function setTab(name) {
  App.activeTab = name;
  document.querySelectorAll('.view').forEach(el => { el.hidden = el.id !== name; });
  document.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('active', b.dataset.tab === name); b.setAttribute('aria-current', b.dataset.tab === name ? 'page' : 'false'); });
  const noFilters = ['services', 'schedule'].includes(name);
  $('filters').hidden = noFilters; $('reasonShortcuts').hidden = noFilters;
  $('summaryRail').hidden = noFilters; $('filterRail').hidden = noFilters;
  $('completeBase').hidden = !['orders', 'overview'].includes(name);
  $('pageTitle').textContent = TAB_TITLES[name];
  try { history.replaceState(null, '', '#/' + name); } catch { /* arquivo local */ }
  if (name === 'schedule') renderSchedule();
  update();
}

function exportOrdersCSV() {
  const rows = [['PV', 'Cliente', 'Base', 'Vendedor', 'Status original', 'Situação', 'Início do processo', 'Previsão', 'Dias atraso aberto', 'Origem', 'Tipo do pedido', 'Justificativa do atraso', 'Tipo de serviço', 'Previsão de inspeção', 'Fim da inspeção', 'Aprovação cliente'],
    ...sortedOrders().map(o => [o.pv, o.client, o.base, o.seller, o.status, o.state, date(o.start), date(o.due), o.open ? o.late : '', o.origin === 'planilha' ? 'Planilha linha ' + o.row : 'Portal', o.orderType || '', o.reason || '', o.serviceType || '', date(o.inspectionDue), date(o.inspectionEnd), date(o.clientApproval)])];
  downloadCSV('ACRO-pedidos-' + $('asof').value + '.csv', rows);
}
function exportFullBaseCSV() {
  downloadCSV('ACRO-base-completa.csv', [CFG.columns.map(c => c.label), ...[...App.filtered].sort(byNewestStart).map(o => CFG.columns.map(c => sourceValue(o, c.key)))]);
}
