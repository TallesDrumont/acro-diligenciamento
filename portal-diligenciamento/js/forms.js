/* =====================================================================
 * ACRO | Diligenciamento — Cadastro, edição, justificativa e exclusão
 * ---------------------------------------------------------------------
 * Todas as validações do portal antigo foram mantidas: PV duplicado,
 * datas invertidas, regras de SERVIÇO, Transferência Virtual, NF de
 * retorno, conclusão exige data de finalização, recálculo de atrasos.
 * ===================================================================== */
'use strict';

let editSession = null;

/* ---------- Componentes de formulário ---------- */
function selectHTML(name, options, value, { blank = '', keepUnknown = true, disabled = false, unknownLabel = 'valor atual' } = {}) {
  const list = [...options];
  const extra = keepUnknown && value && !list.includes(value) ? `<option value="${esc(value)}" selected>${esc(value)} (${esc(unknownLabel)})</option>` : '';
  return `<select name="${name}" ${disabled ? 'disabled' : ''}>${blank !== null ? `<option value="" ${!value ? 'selected' : ''}>${esc(blank)}</option>` : ''}${extra}${list.map(v => `<option value="${esc(v)}" ${value === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
}

function editField(o, key) {
  const value = o[key] || '';
  let input;
  if (key === 'status') {
    const statuses = [...CFG.editStatuses];
    if (o.orderType === 'SERVIÇO') statuses.push(...CFG.serviceOnlyStatuses);
    const locked = ['FINALIZADO', 'FATURADO'].includes(norm(value));
    input = selectHTML('status', statuses, value, { blank: null, disabled: locked }) + (locked ? `<input type="hidden" name="status" value="${esc(value)}">` : '');
  } else if (key === 'orderType') input = selectHTML(key, ['PRODUTO', 'SERVIÇO'], value, { blank: 'Não informado' });
  else if (key === 'delayCategory') input = selectHTML(key, CFG.delayCategories, value, { blank: 'Selecione', unknownLabel: 'opção antiga' });
  else if (key === 'virtualTransfer') input = selectHTML(key, ['SIM', 'NÃO'], value, { blank: 'Não informado (cadastro anterior)' });
  else if (key === 'returnInvoice') input = selectHTML(key, ['SIM', 'NÃO'], value, { blank: 'Não informado' });
  else if (key === 'seller') input = selectHTML(key, CFG.sellers, value, { blank: 'Selecione o vendedor' });
  else if (key === 'reason' || key === 'notes') input = `<textarea name="${key}" rows="3" maxlength="3000">${esc(value)}</textarea>`;
  else {
    const isDate = DATE_KEYS.includes(key) && (!value || valid(value));
    input = `<input name="${key}" value="${esc(value)}" type="${isDate ? 'date' : 'text'}" maxlength="400" autocomplete="off">`;
  }
  const virtual = ['virtualOs', 'virtualOsStart', 'virtualOsDue', 'virtualOsEnd'].includes(key);
  const warn = DATE_KEYS.includes(key) && value && !valid(value) ? '<small>Valor original não é uma data. Para corrigir, use AAAA-MM-DD ou deixe vazio.</small>' : '';
  return `<label class="edit-field ${key === 'reason' || key === 'notes' ? 'wide-field' : ''}" ${virtual ? 'data-virtual-field' : ''}>${esc(label(key))}${input}${warn}</label>`;
}

/* ---------- Edição do pedido (dentro da ficha) ---------- */
function beginOrderEdit(id) {
  const original = findOrder(id);
  if (!original) return;
  const o = classify(original, $('asof').value);
  if (!$('detail').open) showDetail(id);
  editSession = { id, original: { ...original }, revision: Store.state.revision, dirty: false };
  $('editThisOrder').disabled = true;
  const groups = [
    ['Comercial', ['orderType', 'start', 'due', 'pv', 'client', 'po', 'base', 'seller']],
    ['Compras', ['oc', 'supplier', 'ocStart', 'ocDue', 'ocEnd']],
    ['Transferência', ['os', 'osStart', 'osDue', 'osEnd', 'virtualTransfer', 'virtualOs', 'virtualOsStart', 'virtualOsDue', 'virtualOsEnd']],
    ['Faturamento e frete', ['nf', 'returnInvoice', 'returnInvoiceNumber', 'freight', 'freightDate', 'carrier', 'refused']],
    ['Entrega', ['end', 'delayCategory', 'reason']],
    ['Observações', ['notes']]
  ];
  if (isServiceLike(o)) groups.splice(1, 0, ['Inspeção e aprovação do cliente', Object.keys(SERVICE_LABELS)]);
  const locked = ['FINALIZADO', 'FATURADO'].includes(norm(o.status));
  $('detailBody').innerHTML = `<form id="editOrderForm" novalidate>
    <p class="local-save-note">${Store.mode === 'cloud' ? 'Alterações salvas na nuvem. Use “Atualizar pedidos” para carregar mudanças feitas em outra máquina.' : 'Alterações salvas neste navegador. Faça backup em “Dados e sincronização”.'}</p>
    <section class="quick-edit"><h3>Andamento do pedido</h3>${editField(o, 'status')}<p>${locked ? 'Pedido concluído: situação bloqueada.' : 'Atualize a situação para mover o pedido no funil. Para concluir, informe também a data de finalização.'}</p></section>
    ${groups.map(([name, keys]) => `<details class="edit-group" open><summary>${name}</summary><div class="edit-grid">${keys.map(k => editField(o, k)).join('')}</div></details>`).join('')}
    <p class="edit-help">Para serviços, preencha Fim da inspeção e Aprovação cliente. Com as duas datas, o tipo muda para PRODUTO e o pedido retorna ao fluxo comercial. Atrasos e entrega no prazo são recalculados quando suas datas de origem mudam.</p>
    <p id="editError" class="new-order-error" role="alert" hidden></p>
    <div class="edit-savebar"><button type="button" class="quiet" id="cancelEdit">Cancelar</button><button type="submit" class="primary-button" id="saveEdit">Salvar alterações</button></div></form>`;
  const form = $('editOrderForm');
  const toggleReturn = () => { const f = form.elements.returnInvoiceNumber, on = form.elements.returnInvoice.value === 'SIM'; f.closest('label').hidden = !on; f.disabled = !on; };
  const toggleVirtual = () => { const on = form.elements.virtualTransfer.value === 'SIM'; form.querySelectorAll('[data-virtual-field]').forEach(l => { l.hidden = !on; const i = l.querySelector('input'); if (i) i.disabled = !on; }); };
  form.elements.returnInvoice.onchange = toggleReturn; toggleReturn();
  form.elements.virtualTransfer.onchange = toggleVirtual; toggleVirtual();
  form.oninput = () => { editSession.dirty = true; $('editError').hidden = true; };
  $('cancelEdit').onclick = () => { editSession = null; showDetail(id); };
  form.onsubmit = saveOrderEdit;
  $('detail').scrollTop = 0;
}

function fieldsFromForm(form) {
  const fields = Object.fromEntries(new FormData(form));
  for (const k of Object.keys(fields)) fields[k] = String(fields[k]).trim();
  return fields;
}

async function saveOrderEdit(event) {
  event.preventDefault();
  const session = editSession;
  if (!session) return;
  const fail = m => { $('editError').textContent = m; $('editError').hidden = false; $('editError').scrollIntoView({ block: 'nearest' }); };
  if (Store.state.revision !== session.revision && JSON.stringify(findOrder(session.id)) !== JSON.stringify(session.original))
    return fail('Este pedido foi alterado em outra aba ou máquina. Cancele a edição e atualize os pedidos antes de editar novamente.');
  const fields = fieldsFromForm($('editOrderForm'));
  const before = session.original;
  const merged = { ...before, ...fields };
  const serviceError = serviceValidation(merged);
  if (serviceError) return fail(serviceError);
  normalizeService(merged);
  if (CFG.serviceOnlyStatuses.includes(merged.status) && merged.orderType !== 'SERVIÇO') return fail('As situações SERVIÇO e AG. SERVIÇO só podem ser usadas em pedidos do tipo SERVIÇO.');
  if (merged.returnInvoice === 'SIM' && !merged.returnInvoiceNumber) return fail('Informe o número da Nota Fiscal de Retorno.');
  const transferError = virtualTransferValidation(merged);
  if (transferError) return fail(transferError);
  const changed = ORDER_KEYS.filter(k => String(merged[k] ?? '') !== String(before[k] ?? ''));
  if (merged.pv && changed.includes('pv') && Store.state.orders.some(o => o.id !== session.id && norm(o.pv) === norm(merged.pv))) return fail('Este PV já existe em outro registro.');
  for (const key of DATE_KEYS) if (changed.includes(key) && merged[key] && !valid(merged[key])) return fail('Data inválida em ' + label(key) + '. Use AAAA-MM-DD.');
  for (const [a, b] of [['start', 'due'], ['start', 'end'], ['ocStart', 'ocDue'], ['ocStart', 'ocEnd'], ['osStart', 'osDue'], ['osStart', 'osEnd'], ['virtualOsStart', 'virtualOsDue'], ['virtualOsStart', 'virtualOsEnd']])
    if ((changed.includes(a) || changed.includes(b)) && valid(merged[a]) && valid(merged[b]) && merged[b] < merged[a]) return fail('A data de ' + label(b) + ' não pode ser anterior a ' + label(a) + '.');
  if (['FINALIZADO', 'FATURADO'].includes(norm(merged.status)) && (changed.includes('status') || changed.includes('end')) && !valid(merged.end)) return fail('Informe a data de finalização para concluir o pedido.');
  if (!changed.length) { editSession = null; showDetail(session.id); return; }
  // Preserva a promessa original na primeira reprogramação.
  if (changed.includes('due') && !before.originalDue && valid(before.due)) merged.originalDue = before.due;
  Object.assign(merged, recomputeDerived(merged, changed));
  merged.updatedAt = new Date().toISOString();
  const becameComplete = !transferComplete(before) && transferComplete(merged);
  $('saveEdit').disabled = true;
  try {
    await Store.commit(draft => {
      const i = draft.orders.findIndex(o => o.id === session.id);
      if (i < 0) throw Error('O pedido não existe mais na base.');
      draft.orders[i] = merged;
    }, [{ orderId: session.id, kind: 'updated', changes: changesBetween(before, merged) }]);
  } catch (error) { $('saveEdit').disabled = false; return fail(error.message + ' Suas alterações continuam no formulário.'); }
  editSession = null;
  refreshFilterOptions(); update(); showDetail(session.id);
  $('detailBody').insertAdjacentHTML('afterbegin', `<p class="order-notice" role="status">Alterações salvas. Painel e indicadores atualizados.</p>`);
  const flow = Store.state.transferFlows[session.id];
  if (becameComplete && !merged.virtualTransfer && !flow?.virtual && flow?.decision !== 'declined') setTimeout(() => askVirtual(session.id), 50);
}

/* ---------- Novo pedido ---------- */
function openNewOrder() {
  if (Store.offline) { notice('Sem conexão com a nuvem: o cadastro está bloqueado para evitar perda de dados.', 'error'); return; }
  openDialog('Novo pedido', `<form id="newOrderForm" novalidate>
    <p class="local-save-note">${Store.mode === 'cloud' ? 'Pedidos salvos na nuvem e disponíveis em qualquer computador.' : 'Pedidos salvos neste navegador. Para compartilhar entre computadores, ative a sincronização gratuita.'}</p>
    <p>As datas de abertura, previsão e recebimento da OS ficam na Transferência. Marque SIM para registrar os mesmos marcos também na Transferência Virtual.</p>
    <div class="new-order-fields">
      <label class="wide-field">Tipo do pedido<select id="newOrderType" name="orderType"><option value="">Selecione o tipo</option><option>PRODUTO</option><option>SERVIÇO</option></select></label>
      <label class="wide-field">Situação<select id="newStatus" name="status" required></select></label>
      <fieldset class="wide-field service-creation"><legend>Transferência</legend>
        <label>TRANSFERÊNCIA (OS)<input id="newOS" name="os" maxlength="120" autocomplete="off"></label>
        <label>ABERTURA DA OS (DATA)<input name="osStart" type="date"></label>
        <label>PREVISTO PARA ESTAR NO ${CFG.destination}<input name="osDue" type="date"></label>
        <label>RECEBIMENTO NO ${CFG.destination}<input name="osEnd" type="date"></label>
        <div class="transfer-virtual-subgroup"><h3>Transferência Virtual</h3>
          <label>Transferência Virtual<select id="newVirtualTransfer" name="virtualTransfer"><option>NÃO</option><option>SIM</option></select></label>
          <div id="newVirtualFields" class="new-order-fields" hidden>
            <label>Número da Transferência Virtual<input name="virtualOs" maxlength="120" autocomplete="off" disabled></label>
            <label>ABERTURA DA OS (DATA)<input name="virtualOsStart" type="date" disabled></label>
            <label>PREVISTO PARA ESTAR NO ${CFG.destination}<input name="virtualOsDue" type="date" disabled></label>
            <label>RECEBIMENTO NO ${CFG.destination}<input name="virtualOsEnd" type="date" disabled></label>
          </div></div>
      </fieldset>
      <fieldset id="serviceCreationFields" class="wide-field service-creation" hidden><legend>Dados do serviço</legend>
        <label>Tipo de serviço<input name="serviceType" maxlength="180" disabled></label>
        <label>Data prevista de inspeção<input name="inspectionDue" type="date" disabled></label>
        <p>Após a inspeção e a aprovação do cliente, este pedido passará para PRODUTO.</p>
      </fieldset>
      <label>Início do processo<input id="newStart" name="start" type="date"></label>
      <label>Previsão de entrega<input name="due" type="date"></label>
      <label>PV<input name="pv" maxlength="60" autocomplete="off"></label>
      <label>Cliente<input name="client" maxlength="180" autocomplete="off" list="clientList"></label>
      <label>OC de compras<input name="oc" maxlength="120" autocomplete="off"></label>
      <label>Vendedor<select name="seller"><option value="">Não informado</option>${CFG.sellers.map(v => `<option>${esc(v)}</option>`).join('')}</select></label>
      <label>Base<select name="base"><option value="">Não informada</option>${CFG.bases.map(v => `<option>${esc(v)}</option>`).join('')}</select></label>
      <label>PO<input name="po" maxlength="120" autocomplete="off"></label>
    </div>
    <datalist id="clientList">${[...new Set(Store.state.orders.map(o => o.client).filter(Boolean))].sort().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <p id="newOrderError" class="new-order-error" role="alert" hidden></p>
    <div class="dialog-actions"><button type="button" id="cancelNew" class="quiet">Cancelar</button><button type="submit" class="primary-button" id="saveNewOrder">Salvar pedido</button></div></form>`, { wide: true });
  const form = $('newOrderForm');
  const refresh = () => {
    const service = $('newOrderType').value === 'SERVIÇO', virtual = $('newVirtualTransfer').value === 'SIM';
    const options = service ? CFG.newServiceStatuses : CFG.newOrderStatuses, select = $('newStatus'), previous = select.value;
    select.innerHTML = options.map(s => `<option>${s}</option>`).join('');
    select.value = options.includes(previous) ? previous : options[0];
    $('serviceCreationFields').hidden = !service;
    $('serviceCreationFields').querySelectorAll('input').forEach(i => { i.disabled = !service; });
    $('newVirtualFields').hidden = !virtual;
    $('newVirtualFields').querySelectorAll('input').forEach(i => { i.disabled = !virtual; });
  };
  $('newOrderType').onchange = $('newVirtualTransfer').onchange = refresh; refresh();
  $('cancelNew').onclick = closeDialog;
  form.oninput = () => { $('newOrderError').hidden = true; };
  form.onsubmit = saveNewOrder;
  $('newStart').focus();
}

async function saveNewOrder(event) {
  event.preventDefault();
  const fail = m => { $('newOrderError').textContent = m; $('newOrderError').hidden = false; $('newOrderError').scrollIntoView({ block: 'nearest' }); };
  const v = { virtualTransfer: 'NÃO', ...fieldsFromForm($('newOrderForm')) };
  const transferError = virtualTransferValidation(v);
  if (transferError) return fail(transferError);
  if (v.virtualTransfer === 'SIM' && !v.os) return fail('Informe o número da Transferência (OS) quando houver Transferência Virtual.');
  const allowed = v.orderType === 'SERVIÇO' ? CFG.newServiceStatuses : CFG.newOrderStatuses;
  if (!allowed.includes(v.status)) return fail('Selecione uma situação válida para o tipo do pedido.');
  const dateKeys = ['osStart', 'osDue', 'osEnd', 'virtualOsStart', 'virtualOsDue', 'virtualOsEnd', 'start', 'due', 'inspectionDue'];
  if (dateKeys.some(k => v[k] && !valid(v[k]))) return fail('Informe datas válidas.');
  for (const [a, b] of [['osStart', 'osDue'], ['osStart', 'osEnd'], ['virtualOsStart', 'virtualOsDue'], ['virtualOsStart', 'virtualOsEnd']])
    if (v[a] && v[b] && v[b] < v[a]) return fail('A previsão ou o recebimento não pode ser anterior à abertura da OS correspondente.');
  if (v.start && v.due && v.due < v.start) return fail('A previsão não pode ser anterior ao início do processo.');
  const serviceError = serviceValidation(v);
  if (serviceError) return fail(serviceError);
  if (v.pv && Store.state.orders.some(o => norm(o.pv) === norm(v.pv))) return fail('Este PV já existe. Confira o número antes de cadastrar um novo pedido.');
  const record = normalizeService(blankOrder({ ...v, originalDue: v.due || v.inspectionDue || '' }));
  $('saveNewOrder').disabled = true;
  try {
    await Store.commit(draft => { draft.orders.push(record); }, [{ orderId: record.id, kind: 'created', changes: changesBetween({}, record) }]);
  } catch (error) { $('saveNewOrder').disabled = false; return fail(error.message + ' Os campos continuam preenchidos.'); }
  closeDialog();
  for (const id of ['search', 'base', 'seller', 'client', 'referenceFilter', 'state']) $(id).value = '';
  App.onlyMissingReasons = false; $('sort').value = 'startDesc'; App.page = 1;
  refreshFilterOptions(); setTab('orders');
  notice(`Pedido ${record.pv || 'sem PV'} salvo. Filtros limpos; lista ordenada por início do processo, do mais recente ao mais antigo.`);
}

/* ---------- Justificativa de atraso ---------- */
function openReason(id) {
  const o = findOrder(id);
  if (!o) return;
  const revision = Store.state.revision, before = { ...o };
  openDialog(`Justificativa do atraso · PV ${o.pv || 'sem PV'}`, `<form id="reasonForm"><p>${esc(o.client || 'Sem cliente')} · ${esc(o.status || 'Sem status')} · Previsão: ${esc(date(o.due))}</p>
    <label for="reasonText" class="block-label">Motivo e tratativa do atraso</label>
    <textarea id="reasonText" rows="7" maxlength="3000" required placeholder="Descreva o motivo do atraso, a ação combinada e a previsão de retorno.">${esc(o.reason)}</textarea>
    <label class="block-label">Categoria do atraso ${selectHTML('delayCategory', CFG.delayCategories, o.delayCategory, { blank: 'Selecione', unknownLabel: 'opção antiga' })}</label>
    <div class="reason-help"><span>Até 3.000 caracteres</span><span id="reasonLength">${(o.reason || '').length}/3000</span></div>
    <p class="local-save-note">A atualização aparece na lista, na ficha do pedido e na exportação.</p>
    <p id="reasonError" class="new-order-error" role="alert" hidden></p>
    <div class="dialog-actions"><button type="button" class="quiet" id="cancelReason">Cancelar</button><button class="primary-button" type="submit" id="saveReason">Salvar justificativa</button></div></form>`);
  $('reasonText').oninput = () => { $('reasonLength').textContent = $('reasonText').value.length + '/3000'; $('reasonError').hidden = true; };
  $('cancelReason').onclick = closeDialog;
  $('reasonText').focus();
  $('reasonForm').onsubmit = async e => {
    e.preventDefault();
    const reason = $('reasonText').value.trim(), category = $('reasonForm').elements.delayCategory.value;
    const fail = m => { $('reasonError').textContent = m; $('reasonError').hidden = false; };
    if (!reason) return fail('Informe o motivo do atraso antes de salvar.');
    if (Store.state.revision !== revision && JSON.stringify(findOrder(id)) !== JSON.stringify(before)) return fail('Este pedido foi atualizado em outra aba. Feche esta caixa e atualize os pedidos antes de continuar.');
    const after = { ...before, reason, delayCategory: category, updatedAt: new Date().toISOString() };
    $('saveReason').disabled = true;
    try {
      await Store.commit(draft => { const i = draft.orders.findIndex(x => x.id === id); draft.orders[i] = after; }, [{ orderId: id, kind: 'updated', changes: changesBetween(before, after) }]);
    } catch (error) { $('saveReason').disabled = false; return fail(error.message + ' Seu texto continua nesta caixa.'); }
    closeDialog(); update();
    if ($('detail').open && detailId === id) showDetail(id, Math.max(0, journeySteps(classify(findOrder(id), $('asof').value)).findIndex(s => s.fields?.includes('reason'))));
    notice(App.onlyMissingReasons ? 'Justificativa salva. O pedido saiu da lista de atrasos sem justificativa.' : 'Justificativa salva e atualizada no painel.');
  };
}

/* ---------- Exclusão (vai para "Pedidos excluídos") ---------- */
async function deleteOrder(id) {
  const o = findOrder(id);
  if (!o) return;
  if (!confirm(`Excluir o pedido ${o.pv || 'sem PV'} · ${o.client || 'cliente não informado'}?\n\nO pedido sai do funil e dos indicadores, mas pode ser restaurado em "Pedidos excluídos".`)) return;
  try {
    await Store.commit(draft => {
      draft.orders = draft.orders.filter(x => x.id !== id);
      draft.trash.push({ ...o, deletedAt: new Date().toISOString(), deletedBy: Actor.get() });
    }, [{ orderId: id, kind: 'deleted', changes: {} }]);
  } catch (error) { notice('Não foi possível excluir: ' + error.message, 'error'); return; }
  if ($('detail').open) $('detail').close();
  refreshFilterOptions(); update();
  notice(`Pedido ${o.pv || 'sem PV'} excluído. Painel e indicadores atualizados.`);
}

function showTrash() {
  const items = [...Store.state.trash].reverse();
  openDialog('Pedidos excluídos', `<p>Pedidos excluídos podem ser recuperados com os dados que tinham no momento da exclusão.</p>${items.length ? items.map(o => `<article class="trash-item"><div><h3>PV ${esc(o.pv || 'Não informado')} · ${esc(o.client || 'Sem cliente')}</h3><p>Excluído em ${esc(stamp(o.deletedAt))}${o.deletedBy ? ' por ' + esc(o.deletedBy) : ''}</p></div><button class="quiet" data-restore="${esc(o.id)}" type="button">Restaurar pedido</button></article>`).join('') : '<p>Nenhum pedido excluído disponível para recuperação.</p>'}<p id="restoreError" class="new-order-error" role="alert"></p>`);
  $('genericBody').querySelectorAll('[data-restore]').forEach(b => { b.onclick = () => restoreOrder(b.dataset.restore); });
}

async function restoreOrder(id) {
  const item = Store.state.trash.find(o => o.id === id);
  if (!item || !confirm('Restaurar este pedido no painel principal?')) return;
  if (item.pv && Store.state.orders.some(o => norm(o.pv) === norm(item.pv))) { $('restoreError').textContent = 'Já existe um pedido ativo com este PV. Altere o PV ativo antes de restaurar.'; return; }
  const { deletedAt, deletedBy, ...order } = item;
  try {
    await Store.commit(draft => { draft.trash = draft.trash.filter(o => o.id !== id); draft.orders.push(order); }, [{ orderId: id, kind: 'restored', changes: {} }]);
  } catch (error) { $('restoreError').textContent = error.message; return; }
  closeDialog(); refreshFilterOptions(); update(); notice(`Pedido ${order.pv || 'sem PV'} restaurado.`);
}

/* ---------- Alertas de marcos ---------- */
function showAlerts() {
  const items = milestoneAlerts(Store.state.orders);
  const groups = ['Inspeções', 'Aprovação do cliente', 'Fornecedor', 'Promessas reprogramadas'];
  const summary = groups.map(g => [g, items.filter(x => x.category === g).length]).filter(x => x[1]);
  openDialog('Marcos e alertas', `<p>Base completa, sem os filtros da tabela. Referência: ${date(todayISO())} (Brasília). Prazo de fornecedor próximo: hoje até 7 dias. “Promessa original ultrapassada” indica previsão inicial vencida após uma reprogramação.</p>
    <div class="milestone-summary-counts">${summary.map(([g, n]) => `<span><strong>${n}</strong> ${esc(g)}</span>`).join('') || '<span>Nenhum alerta ativo</span>'}</div>
    ${items.length ? groups.map(g => { const rows = items.filter(x => x.category === g); return rows.length ? `<section class="milestone-group"><h3>${esc(g)} <span>${rows.length}</span></h3>${rows.map(o => `<article class="milestone-item ${o.tone}"><div><h4>${esc(o.title)}</h4><p>PV ${esc(o.pv || 'Não informado')} · ${esc(o.client || 'Sem cliente')}</p><p>${esc(o.detail)}</p></div><button class="quiet" data-alert-order="${esc(o.id)}" type="button">Ver pedido</button></article>`).join('')}</section>` : ''; }).join('') : '<p>Nenhuma pendência identificada nos marcos acompanhados.</p>'}`, { wide: true });
  $('genericBody').querySelectorAll('[data-alert-order]').forEach(b => { b.onclick = () => { closeDialog(); showDetail(b.dataset.alertOrder); }; });
}

/* ---------- Responsável declarado ---------- */
function identifyActor() {
  if (Store.backend === 'supabase') {
    openDialog('Usuário conectado', `<p>Você está conectado como <strong>${esc(Shared.profileName || 'usuário')}</strong>. Este nome é registrado no histórico de cada alteração.</p><p class="hint">Para trocar de usuário, saia e entre com outro e-mail e código do Ecossistema ACRO.</p><div class="dialog-actions"><button class="quiet" id="actorSignOut" type="button">Sair da conta</button></div>`);
    $('actorSignOut').onclick = async () => { if (!confirm('Sair da conta neste navegador? A cópia da base guardada neste navegador também será apagada.')) return; await Shared.signOut(); location.reload(); };
    return;
  }
  openDialog('Identificar responsável', `<form id="actorForm"><p>Informe seu nome para os próximos registros de histórico. Identificação declarada, sem login.</p><label class="block-label">Nome<input name="actor" maxlength="100" value="${esc(Actor.get())}" autocomplete="name"></label><div class="dialog-actions"><button class="primary-button" type="submit">Salvar</button></div></form>`);
  $('actorForm').onsubmit = e => { e.preventDefault(); const name = Actor.set(e.target.elements.actor.value); refreshActorLabel(); closeDialog(); notice(name ? 'Responsável identificado: ' + name : 'Identificação removida.'); };
}
function refreshActorLabel() {
  const a = Actor.get();
  $('identifyActor').textContent = Store.backend === 'supabase' ? (a ? 'Conectado: ' + a.slice(0, 30) : 'Entrar') : a ? 'Responsável: ' + a.slice(0, 30) : 'Identificar responsável';
}
