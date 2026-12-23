/* =====================================================================
 * ACRO | Diligenciamento — Inicialização e eventos
 * ===================================================================== */
'use strict';

function bindEvents() {
  /* Filtros */
  for (const id of ['search', 'base', 'seller', 'client', 'referenceFilter', 'state', 'asof'])
    $(id).addEventListener(id === 'search' ? 'input' : 'change', () => { App.page = 1; update(); });
  $('reset').onclick = () => { App.onlyMissingReasons = false; for (const id of ['search', 'base', 'seller', 'client', 'referenceFilter', 'state']) $(id).value = ''; App.page = 1; update(); };
  $('missingReasons').onclick = () => { App.onlyMissingReasons = !App.onlyMissingReasons; App.page = 1; setTab('orders'); };

  /* Navegação */
  document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { setTab(b.dataset.tab); document.body.classList.remove('sidebar-open'); }; });
  $('brandLink').onclick = e => { e.preventDefault(); setTab('orders'); };
  $('allOrders').onclick = () => setTab('orders');
  $('reviewAlerts').onclick = () => setTab('quality');
  // Em telas largas o botão recolhe o menu; no celular ele abre o menu sobreposto.
  $('menuToggle').onclick = () => {
    const mobile = innerWidth < 900;
    const open = mobile ? document.body.classList.toggle('sidebar-open') : !document.body.classList.toggle('sidebar-collapsed');
    $('menuToggle').setAttribute('aria-expanded', String(open));
  };

  /* Pedidos */
  $('sort').onchange = () => { App.page = 1; renderOrders(); };
  $('prev').onclick = () => { App.page--; renderOrders(); };
  $('next').onclick = () => { App.page++; renderOrders(); };
  $('export').onclick = exportOrdersCSV;
  $('exportFullBase').onclick = exportFullBaseCSV;
  $('newOrderButton').onclick = openNewOrder;

  /* Barra de ferramentas */
  $('exportExcelReport').onclick = exportExcelReport;
  $('milestoneAlerts').onclick = showAlerts;
  $('notifBell').onclick = openNotifications;
  $('recoverOrders').onclick = showTrash;
  $('identifyActor').onclick = identifyActor;
  $('openSettings').onclick = openSettings;
  $('refreshOrders').onclick = async () => {
    $('refreshOrders').disabled = true;
    Store.offline = false;
    await Store.load();
    $('refreshOrders').disabled = false;
    if (Store.needsLogin) { showLogin(Store.loginError); return; }
    afterDataChange(); Notif.sync();
    notice(Store.offline ? 'Não foi possível atualizar pela nuvem: ' + Store.lastError : 'Pedidos atualizados.', Store.offline ? 'error' : '');
  };
  $('generateManagement').onclick = generateManagement;
  $('printManagement').onclick = () => window.print();
  $('closeManagement').onclick = () => $('managementDialog').close();

  /* Agendamento */
  $('scheduleSearch').addEventListener('input', renderSchedule);
  $('scheduleType').addEventListener('change', renderSchedule);
  $('scheduleReset').onclick = () => { $('scheduleSearch').value = ''; $('scheduleType').value = 'all'; renderSchedule(); };
  $('scheduleAdd').onclick = () => editScheduleRow(null);

  /* Ficha do pedido */
  $('editThisOrder').onclick = () => detailId && beginOrderEdit(detailId);
  const confirmDiscard = () => !editSession?.dirty || confirm('Descartar as alterações não salvas?');
  $('close').onclick = () => { if (!confirmDiscard()) return; editSession = null; $('detail').close(); };
  $('detail').addEventListener('cancel', e => { if (!confirmDiscard()) e.preventDefault(); else editSession = null; });
  $('genericClose').onclick = closeDialog;

  /* Delegação de cliques (cartões, tabelas, botões gerados dinamicamente) */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-reason-id],[data-service-edit],[data-delete-order],[data-schedule-edit],[data-schedule-delete],[data-id]');
    if (!t) return;
    if (t.dataset.reasonId) return openReason(t.dataset.reasonId);
    if (t.dataset.serviceEdit) { showDetail(t.dataset.serviceEdit); beginOrderEdit(t.dataset.serviceEdit); requestAnimationFrame(() => document.querySelector('#editOrderForm [name=inspectionEnd]')?.focus()); return; }
    if (t.dataset.deleteOrder) return deleteOrder(t.dataset.deleteOrder);
    if (t.dataset.scheduleEdit !== undefined) return editScheduleRow(Number(t.dataset.scheduleEdit));
    if (t.dataset.scheduleDelete !== undefined) return deleteScheduleRow(Number(t.dataset.scheduleDelete));
    if (t.dataset.id) showDetail(t.dataset.id);
  });

  window.addEventListener('beforeunload', e => { if (editSession?.dirty) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('acro-saved', () => { $('storeStatus').textContent = Store.status; Notif.refresh(); });
  setInterval(() => { if (Store.state) $('milestoneAlerts').textContent = 'Alertas (' + milestoneAlerts(Store.state.orders).length + ')'; }, 60000);
}

/** Ajusta título, rótulos e o atalho para o outro painel (RJ ⇄ PR). */
function applyPanelChrome() {
  document.title = CFG.pageTitle;
  $('sideTitle').textContent = CFG.sideTitle;
  $('panelLinks').innerHTML = CFG.otherPanels.map(p => `<a class="branch-toggle-link" href="${esc(p.href)}" aria-label="Alternar para ${esc(p.label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15m0 0-3-3m3 3-3 3M20 17H5m0 0 3 3m-3-3 3-3"/></svg><span>${esc(p.label)}</span></a>`).join('');
  if (!CFG.showSchedule) { document.querySelector('[data-tab=schedule]').hidden = true; }
}

async function init() {
  $('asof').value = todayISO();
  if (CFG.logoUrl) { const img = $('brandImg'); img.onload = () => { img.hidden = false; $('brandFallback').hidden = true; }; img.src = CFG.logoUrl; }
  applyPanelChrome();
  $('baseStartLabel').textContent = 'Nova base iniciada em ' + date(CFG.baseStart);
  $('footerBase').textContent = 'Nova base operacional · iniciada em ' + date(CFG.baseStart);
  bindEvents();
  bindLogin();
  if (Shared.enabled()) $('storeStatus').textContent = 'Conectando à base compartilhada…';
  await Store.load();
  refreshActorLabel();
  $('operatorLabel').textContent = CFG.operator + (Store.backend === 'supabase' ? (Shared.profileName ? ' · ' + Shared.profileName : '') : Store.mode === 'cloud' ? ' · dados sincronizados' : ' · dados neste navegador');
  refreshFilterOptions();
  const initial = (location.hash || '').replace(/^#\/?/, '');
  setTab(TAB_TITLES[initial] && (initial !== 'schedule' || CFG.showSchedule) ? initial : 'orders');
  if (Store.backend === 'supabase') { if (Store.needsLogin) showLogin(Store.loginError); else afterSharedLoad(); return; }
  Notif.start();
  if (Store.offline) notice('Não foi possível conectar à nuvem. Exibindo a última cópia local; alterações ficam bloqueadas até reconectar.', 'error');
  else if (!Store.state.orders.length) notice('Base vazia. Abra “⚙ Dados e sincronização” e importe o relatório completo do portal antigo (ACRO-relatorio-completo-….xlsx), um backup ou a planilha Excel, ou cadastre em “+ Novo pedido”.');
}

document.addEventListener('DOMContentLoaded', init);
