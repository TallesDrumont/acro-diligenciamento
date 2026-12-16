/* =====================================================================
 * ACRO | Diligenciamento — Ficha do pedido
 * ---------------------------------------------------------------------
 * Acompanhamento das 6 etapas (Comercial, Compras, Transferência,
 * Produção/serviço, Faturamento/frete, Entrega), promessa original x
 * reprogramada, observações, histórico e Transferência Virtual.
 * ===================================================================== */
'use strict';

let detailId = null;

function findOrder(id) { return Store.state.orders.find(o => o.id === id) || null; }

function journeySteps(o) {
  const ref = $('asof').value;
  function step(name, fields, due, end, present, doneLabel) {
    const finished = valid(end), overdue = !finished && valid(due) && diff(ref, due) > 0 && !o.done && !o.cancel;
    return { name, fields, due, end, tone: overdue ? 'late' : finished ? 'done' : present ? 'active' : 'unknown', label: overdue ? 'Prazo vencido' : finished ? doneLabel : present ? 'Registro disponível' : 'Sem registro' };
  }
  const services = serviceRows([o]);
  return [
    { name: 'Comercial', tone: o.start && o.po ? 'done' : 'active', label: o.start && o.po ? 'Pedido registrado' : 'Conferir cadastro', fields: ['client', 'pv', 'po', 'base', 'seller', 'start', 'orderType'] },
    step('Compras', ['oc', 'supplier', 'ocStart', 'ocDue', 'ocEnd', 'purchaseDelaySource'], o.ocDue, o.ocEnd, !!(o.oc || o.supplier || o.ocStart), 'Recebimento registrado'),
    { ...step('Transferência', [], o.osDue, o.osEnd, !!(o.os || o.osStart), 'Recebimento no ' + CFG.destinationName), transfer: true },
    { name: 'Produção / serviço', tone: services.some(s => valid(s.end)) ? 'done' : o.stage === 'Produção / inspeção' ? 'active' : 'unknown', label: services.some(s => valid(s.end)) ? 'Inspeção registrada' : o.stage === 'Produção / inspeção' ? o.status : 'Sem marcos de produção', fields: [], services },
    { name: 'Faturamento / frete', tone: o.nf || o.freight ? 'active' : 'unknown', label: o.nf ? 'NF registrada' : o.freight ? 'Frete registrado' : 'Sem registro', fields: ['nf', 'returnInvoice', ...(o.returnInvoice === 'SIM' ? ['returnInvoiceNumber'] : []), 'freight', 'freightDate', 'carrier', 'refused'] },
    { name: 'Entrega', tone: o.state === 'Revisar' ? 'review' : o.done ? 'done' : o.late ? 'late' : o.cancel ? 'unknown' : 'active', label: o.state === 'Revisar' ? 'Confirmar situação' : o.done ? 'Finalizado' : o.cancel ? 'Cancelado' : o.late ? o.late + ' dias em atraso' : 'Acompanhar entrega', fields: ['due', 'end', 'delayCategory', 'delaySource', 'ontimeSource', 'reason', 'status'] }
  ];
}

const cell = (title, value) => `<div class="detail-cell"><span>${esc(title)}</span>${value}</div>`;

function transferStageDetail(o) {
  let html = `<h4>Transferência OS</h4><div class="stage-fields">${cell('Nº da transferência (OS)', referenceValue(o, 'os'))}${cell('ABERTURA DA OS (DATA)', esc(date(o.osStart)))}${cell('PREVISTO PARA ESTAR NO ' + CFG.destination, esc(date(o.osDue)))}${cell('RECEBIMENTO NO ' + CFG.destination, esc(date(o.osEnd)))}${cell('DIAS DE ATRASO DE TRANSFERENCIA', esc(sourceValue(o, 'transferDelaySource')))}</div>`;
  html += `<h4>Transferência Virtual</h4><div class="stage-fields">${cell('Transferência Virtual', esc(o.virtualTransfer || '—'))}${o.virtualTransfer === 'SIM' ? cell('Número da Transferência Virtual', referenceValue(o, 'virtualOs')) : ''}</div>`;
  html += o.virtualTransfer === 'SIM'
    ? `<div class="stage-fields">${cell('ABERTURA DA OS (DATA)', esc(date(o.virtualOsStart)))}${cell('PREVISTO PARA ESTAR NO ' + CFG.destination, esc(date(o.virtualOsDue)))}${cell('RECEBIMENTO NO ' + CFG.destination, esc(date(o.virtualOsEnd)))}</div>`
    : '<p class="no-milestones">Marcos e número da Transferência Virtual indisponíveis enquanto a opção estiver como NÃO.</p>';
  return html + virtualFollowup(o);
}

function servicesDetail(items) {
  return items.length ? items.map(s => `<div class="service-milestones"><h4>${esc(s.type)} · serviço</h4><div class="stage-fields">${[['Início', s.start], ['Previsão da inspeção', s.due], ['Fim da inspeção', s.end], ['Previsão de aprovação', s.approvalDue], ['Aprovação do cliente', s.approval]].map(([l, v]) => cell(l, esc(date(v)))).join('')}</div></div>`).join('')
    : '<p class="no-milestones">A base não contém datas específicas de início e fim da produção para este pedido. Consulte o status original e confirme os marcos com a operação.</p>';
}

/* Justificativa na ficha (a coluna saiu da Carteira na v1.6) */
function reasonDetail(o) {
  if (hasReason(o)) return `<span class="pre">${esc(o.reason)}</span>`;
  return hasDelay(o) ? '<span class="missing-reason">Justificativa pendente</span>' : '—';
}

function showDetail(id, selected = 0) {
  const original = findOrder(id);
  if (!original) return;
  detailId = id;
  const o = classify(original, $('asof').value), steps = journeySteps(o);
  const first = o.originalDue || o.due || '', rescheduled = hasRescheduledDue(o);
  $('detailTitle').textContent = `PV ${o.pv || 'sem PV'} · ${o.client || 'Sem cliente'}`;
  $('editThisOrder').disabled = false;
  $('detailBody').innerHTML = `
    <div class="detail-edit-actions"><span>${o.updatedAt ? 'Última atualização: ' + esc(stamp(o.updatedAt)) : 'Use “Editar pedido” no cabeçalho para atualizar o andamento.'}</span></div>
    <section class="milestone-summary">
      <div><strong>Promessa original</strong><span>${esc(valid(first) ? date(first) : 'Não informada')}</span></div>
      <div><strong>${rescheduled ? 'Previsão reprogramada' : 'Previsão atual'}</strong><span>${esc(date(o.due))}</span></div>
      <div><strong>Previsão de aprovação</strong><span>${esc(date(o.approvalDue))}</span></div>
      <button class="quiet" type="button" id="orderHistory">Ver histórico de alterações</button>
      <small>${rescheduled ? 'A reprogramação atualiza o planejamento, mas não substitui a promessa original.' : 'A data original fica preservada quando houver reprogramação.'}</small>
    </section>
    <section class="order-notes"><h3>Observações</h3><p class="pre">${esc(o.notes || 'Nenhuma observação registrada.')}</p><button type="button" class="quiet" id="editNotes">Editar observações</button></section>
    <div class="order-summary">${badge(o)}<span>Tipo: ${esc(o.orderType || 'Não informado')}</span><span>${esc(o.base || 'Sem base')} · ${esc(o.seller || 'Sem vendedor')}</span><strong>${deadline(o)}</strong></div>
    ${o.issues.length ? `<div class="quality-note">${o.issues.map(esc).join(' · ')}</div>` : ''}
    <nav class="journey-nav" aria-label="Etapas do pedido">${steps.map((s, i) => `<a href="#step-${i}" class="${s.tone}">${i + 1}. ${esc(s.name)}</a>`).join('')}</nav>
    <div class="stage-sections">${steps.map((s, i) => `<section id="step-${i}" class="stage-section">
      <header><div><span class="step-number">${i + 1}</span><h3>${esc(s.name)}</h3></div><span class="stage-label ${s.tone}">${esc(s.label)}</span></header>
      ${s.transfer ? transferStageDetail(o) : `<div class="stage-fields">${s.fields.map(k => cell(label(k), k === 'reason' ? reasonDetail(o) : referenceValue(o, k))).join('')}</div>`}
      ${s.fields?.includes('reason') ? `<div class="stage-actions"><button type="button" class="quiet small" data-reason-id="${esc(o.id)}">${hasReason(o) ? 'Editar justificativa' : 'Registrar justificativa'}</button></div>` : ''}
      ${s.services ? servicesDetail(s.services) : ''}</section>`).join('')}</div>
    <p class="detail-footnote">Origem: ${o.origin === 'planilha' ? 'planilha Diligenciamento, linha ' + esc(o.row) : 'cadastro no portal'}. Campos sem registro não comprovam pendência nem conclusão. Nova base operacional iniciada em ${date(CFG.baseStart)}.</p>`;
  $('orderHistory').onclick = () => showHistory(id);
  $('editNotes').onclick = () => { beginOrderEdit(id); document.querySelector('#editOrderForm [name=notes]')?.focus(); };
  bindVirtualButtons(o);
  const d = $('detail');
  if (!d.open) d.showModal();
  requestAnimationFrame(() => { if (selected === 0) d.scrollTop = 0; else $('step-' + selected)?.scrollIntoView({ block: 'start' }); });
}

/* ---------- Histórico de alterações ---------- */
const KIND_LABELS = { created: 'Pedido cadastrado', updated: 'Pedido atualizado', deleted: 'Pedido excluído', restored: 'Pedido restaurado', virtual: 'Transferência Virtual', imported: 'Importação de dados' };
function eventMarkup(e) {
  const changes = Object.entries(e.changes || {});
  return `<article class="history-event"><h3>${esc(KIND_LABELS[e.kind] || e.kind)}</h3><p>${esc(stamp(e.at))} · Responsável declarado: ${esc(e.actor || 'Não identificado')}</p>${changes.length ? `<dl>${changes.map(([k, v]) => `<div><dt>${esc(label(k))}</dt><dd><span>${esc(v.before || 'Não informado')}</span><strong>Para: ${esc(v.after || 'Não informado')}</strong></dd></div>`).join('')}</dl>` : ''}</article>`;
}
function showHistory(id) {
  const events = Store.state.history.filter(e => e.orderId === id).reverse();
  openDialog('Histórico do pedido', `<p>Registros feitos neste portal. Horários de Brasília. O responsável é informado pelo colaborador, sem autenticação.</p>${events.map(eventMarkup).join('') || '<p>Nenhuma alteração registrada.</p>'}<button class="quiet" id="historyBack" type="button">← Voltar ao pedido</button>`);
  $('historyBack').onclick = () => { closeDialog(); showDetail(id); };
}

/* ---------- Transferência Virtual (etapa opcional após a OS) ---------- */
function virtualFollowup(o) {
  const f = Store.state.transferFlows[o.id];
  const eligible = transferComplete(o);
  const mismatch = f && f.source && (f.source.number !== o.os || f.source.received !== o.osEnd);
  let body;
  if (o.virtualTransfer === 'SIM' && !f) body = '<p>Transferência Virtual de cadastro anterior preservada. Este registro não será convertido automaticamente em uma OS de origem.</p>';
  else if (f?.virtual) {
    const v = f.virtual;
    body = `<h4>Transferência Virtual vinculada: ${esc(v.number)}</h4><p>Situação: <strong>${esc(v.status)}</strong> · OS de origem: ${esc(f.source.number)}</p><div class="stage-fields">${[['Abertura', v.start], ['Previsão', v.due], ['Conclusão', v.end]].map(([l, d]) => cell(l, esc(date(d)))).join('')}</div><p class="pre">${esc(v.notes || 'Sem observações.')}</p>${eligible && !mismatch ? '<button class="quiet" id="manageVirtual" type="button">Atualizar Virtual</button>' : ''}`;
  } else if (eligible && !mismatch) {
    body = `<h4>Etapa opcional após a OS</h4><p>${f?.decision === 'declined' ? 'Registrado: Transferência Virtual não necessária.' : 'OS concluída. A geração da Transferência Virtual aguarda sua decisão.'}</p><button class="quiet" id="decideVirtual" type="button">${f?.decision === 'declined' ? 'Reconsiderar e gerar Virtual' : 'Decidir sobre Transferência Virtual'}</button>`;
  } else body = '<p>A opção de gerar a Transferência Virtual será disponibilizada após salvar o recebimento no ' + esc(CFG.destinationName) + ' da OS.</p>';
  if (f && (!eligible || mismatch) && !(o.virtualTransfer === 'SIM' && !f)) body = '<p class="quality-note">A OS de origem foi reaberta ou alterada. Confira o vínculo antes de continuar a Virtual. Os dados anteriores foram preservados.</p>' + body + (eligible ? '<button class="quiet" id="reviewVirtualLink" type="button">Confirmar vínculo após revisão</button>' : '');
  return `<div class="virtual-followup">${body}</div>`;
}

function bindVirtualButtons(o) {
  if ($('decideVirtual')) $('decideVirtual').onclick = () => askVirtual(o.id);
  if ($('manageVirtual')) $('manageVirtual').onclick = () => editVirtual(o.id);
  if ($('reviewVirtualLink')) $('reviewVirtualLink').onclick = () => {
    openDialog('Revisar vínculo da transferência', `<p>Confirma que a OS atual <strong>${esc(o.os)}</strong>, recebida em ${esc(date(o.osEnd))}, corresponde à origem desta etapa? Essa revisão ficará registrada no histórico.</p><div class="dialog-actions"><button class="primary-button" id="confirmVirtualReview" type="button">Confirmar vínculo</button></div><p id="virtualError" class="new-order-error" role="alert"></p>`);
    $('confirmVirtualReview').onclick = () => virtualAction(o.id, 'review');
  };
}

function askVirtual(id) {
  const o = findOrder(id);
  if (!transferComplete(o)) return;
  if (Store.state.transferFlows[id]?.virtual) { editVirtual(id); return; }
  openDialog('Gerar Transferência Virtual?', `<p><strong>OS ${esc(o.os)}</strong> · PV ${esc(o.pv || 'Não informado')} · ${esc(o.client || 'Sem cliente')}</p><p>Recebimento no ${esc(CFG.destinationName)}: <strong>${esc(date(o.osEnd))}</strong>. A conclusão da OS já está salva.</p><p>Deseja iniciar uma Transferência Virtual vinculada a esta OS?</p><div class="dialog-actions"><button class="primary-button" id="virtualYes" type="button">Gerar Transferência Virtual</button><button class="quiet" id="virtualNo" type="button">Não é necessário</button></div><p class="edit-help">Fechar esta janela não gera a Virtual. A decisão pode ser retomada nos detalhes do pedido.</p><p id="virtualError" class="new-order-error" role="alert"></p>`);
  $('virtualYes').onclick = () => editVirtual(id);
  $('virtualNo').onclick = () => virtualAction(id, 'decline');
}

function editVirtual(id) {
  const o = findOrder(id), f = Store.state.transferFlows[id];
  const v = f?.virtual || { id: '', number: '', start: '', due: '', end: '', status: 'EM ANDAMENTO', notes: '' };
  openDialog(v.id ? 'Atualizar Transferência Virtual' : 'Nova Transferência Virtual', `<p>Vinculada à OS <strong>${esc(o.os)}</strong> do pedido <strong>${esc(o.pv || 'Sem PV')}</strong>. Cliente: ${esc(o.client || 'Não informado')}. PO: ${esc(o.po || 'Não informada')}. Base: ${esc(o.base || 'Não informada')}.</p>
    <form id="virtualForm"><div class="edit-grid">
      <label class="edit-field">Número da Transferência Virtual<input name="number" required maxlength="120" value="${esc(v.number)}"></label>
      ${v.id ? `<label class="edit-field">Situação<select name="status">${['EM ANDAMENTO', 'CONCLUÍDA', 'CANCELADA'].map(s => `<option ${v.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : '<input type="hidden" name="status" value="EM ANDAMENTO">'}
      ${[['start', 'Abertura da Virtual'], ['due', 'Previsão da Virtual'], ['end', 'Conclusão da Virtual']].map(([k, l]) => `<label class="edit-field" ${!v.id && k === 'end' ? 'hidden' : ''}>${l}<input type="date" name="${k}" value="${esc(v[k])}" min="${esc(o.osEnd)}"></label>`).join('')}
      <label class="edit-field wide-field">Observações<textarea name="notes" maxlength="3000" rows="3">${esc(v.notes)}</textarea></label>
    </div><p class="edit-help">As datas são próprias da Virtual. Para marcar como concluída, informe a data de conclusão.</p>
    <div class="dialog-actions"><button class="primary-button" type="submit">${v.id ? 'Salvar Virtual' : 'Confirmar criação'}</button><button class="quiet" id="cancelVirtualForm" type="button">Cancelar</button></div></form><p id="virtualError" class="new-order-error" role="alert"></p>`);
  $('cancelVirtualForm').onclick = closeDialog;
  $('virtualForm').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    for (const k of Object.keys(data)) data[k] = String(data[k]).trim();
    if (data.status === 'CONCLUÍDA' && !valid(data.end)) { $('virtualError').textContent = 'Informe a data de conclusão para marcar como concluída.'; return; }
    for (const k of ['start', 'due', 'end']) if (data[k] && data[k] < o.osEnd) { $('virtualError').textContent = 'As datas da Virtual não podem ser anteriores ao recebimento da OS.'; return; }
    virtualAction(id, v.id ? 'update' : 'create', data);
  };
}

async function virtualAction(id, action, data = {}) {
  const o = findOrder(id);
  const buttons = [...$('genericDialog').querySelectorAll('button')];
  buttons.forEach(b => { b.disabled = true; });
  try {
    await Store.commit(draft => {
      const flows = draft.transferFlows;
      const current = flows[id] || { source: { number: o.os, received: o.osEnd, createdAt: new Date().toISOString() }, decision: 'pending', virtual: null };
      if (action === 'decline') current.decision = 'declined';
      if (action === 'review') current.source = { ...current.source, number: o.os, received: o.osEnd, reviewedAt: new Date().toISOString() };
      if (action === 'create') { current.decision = 'created'; current.virtual = { id: createId().replace('LOCAL-', 'VT-'), ...data }; }
      if (action === 'update') current.virtual = { ...current.virtual, ...data };
      current.updatedAt = new Date().toISOString();
      flows[id] = current;
    }, [{ orderId: id, kind: 'virtual', changes: { virtualTransfer: { before: '', after: { decline: 'Virtual não necessária', review: 'Vínculo revisado', create: 'Virtual criada: ' + (data.number || ''), update: 'Virtual atualizada: ' + (data.number || '') }[action] } } }]);
    closeDialog(); update(); showDetail(id, 2);
  } catch (error) {
    if ($('virtualError')) $('virtualError').textContent = error.message;
  } finally { buttons.forEach(b => { b.disabled = false; }); }
}
