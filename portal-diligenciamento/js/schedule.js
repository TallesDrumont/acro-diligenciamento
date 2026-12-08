/* =====================================================================
 * ACRO | Diligenciamento — Agendamento de Entrega
 * ---------------------------------------------------------------------
 * Lista de portais, e-mails e contatos de agendamento por cliente.
 * Agora editável no próprio portal (no antigo era somente leitura).
 * Credenciais (login/senha) NÃO são armazenadas, por segurança.
 * ===================================================================== */
'use strict';

function scheduleData() {
  return Store.state.schedule || structuredClone(window.ACRO_SCHEDULE_SEED || { columns: ['EMPRESA', 'LINK', 'CONTATO DO CLIENTE (Duvidas)', 'OBSERVAÇÃO'], rows: [] });
}

function linkCell(value) {
  const text = String(value || '').trim();
  if (!text) return '<span class="blank">—</span>';
  if (/^https?:\/\//i.test(text)) return `<a href="${esc(text)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(text)) return `<a href="mailto:${esc(text)}">${esc(text)}</a>`;
  if (/^[\w-]+(\.[\w-]+)+\/\S*$/.test(text)) return `<a href="https://${esc(text)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  return esc(text);
}

function renderSchedule() {
  const { columns, rows } = scheduleData();
  const q = norm($('scheduleSearch').value), kind = $('scheduleType').value;
  const visible = rows.map((row, index) => ({ row, index })).filter(({ row }) =>
    (!q || norm(columns.map(c => row[c] || '').join(' ')).includes(q)) && (kind === 'all' || (kind === 'company' ? !!row.EMPRESA : !row.EMPRESA)));
  $('scheduleCount').textContent = `${rows.length} registros na origem`;
  $('scheduleResult').textContent = `Exibindo ${visible.length} de ${rows.length} registros · ${rows.filter(r => r.EMPRESA).length} empresas · ${rows.filter(r => !r.EMPRESA).length} informações complementares`;
  $('scheduleTable').innerHTML = visible.length ? `<div class="table-wrap schedule-table-wrap" role="region" aria-label="Agendamento de Entrega" tabindex="0"><table class="schedule-table"><thead><tr>${columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}<th>Ações</th></tr></thead><tbody>${visible.map(({ row, index }) => `<tr>${columns.map(c => `<td>${c === 'LINK' ? linkCell(row[c]) : row[c] ? esc(row[c]) : '<span class="blank">—</span>'}</td>`).join('')}<td class="nowrap"><button class="quiet small" data-schedule-edit="${index}" type="button">Editar</button> <button class="quiet small delete-order" data-schedule-delete="${index}" type="button">Excluir</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum registro corresponde à busca.</div>';
}

function editScheduleRow(index) {
  const data = scheduleData(), row = index === null ? {} : data.rows[index];
  openDialog(index === null ? 'Nova linha de agendamento' : 'Editar agendamento', `<form id="scheduleForm"><div class="edit-grid">${data.columns.map(c => `<label class="edit-field ${c === 'OBSERVAÇÃO' ? 'wide-field' : ''}">${esc(c)}${c === 'OBSERVAÇÃO' ? `<textarea name="${esc(c)}" rows="3" maxlength="2000">${esc(row[c])}</textarea>` : `<input name="${esc(c)}" value="${esc(row[c])}" maxlength="500">`}</label>`).join('')}</div>
    <p class="security-note">Não registre logins, senhas, CPF ou outros dados pessoais aqui.</p><p id="scheduleError" class="new-order-error" role="alert"></p>
    <div class="dialog-actions"><button class="quiet" type="button" id="scheduleCancel">Cancelar</button><button class="primary-button" type="submit">Salvar</button></div></form>`);
  $('scheduleCancel').onclick = closeDialog;
  $('scheduleForm').onsubmit = async e => {
    e.preventDefault();
    const values = fieldsFromForm(e.target);
    if (/senha|password|login\s*:/i.test(Object.values(values).join(' '))) { $('scheduleError').textContent = 'Por segurança, não registre credenciais neste portal.'; return; }
    try {
      await Store.commit(draft => {
        const next = draft.schedule || structuredClone(data);
        if (index === null) next.rows.push(values); else next.rows[index] = values;
        draft.schedule = next;
      }, [{ orderId: '', kind: 'updated', changes: { schedule: { before: index === null ? '' : row.EMPRESA || row.LINK || '', after: values.EMPRESA || values.LINK || '' } } }]);
    } catch (error) { $('scheduleError').textContent = error.message; return; }
    closeDialog(); renderSchedule();
  };
}

async function deleteScheduleRow(index) {
  const data = scheduleData(), row = data.rows[index];
  if (!confirm('Excluir esta linha do Agendamento de Entrega?\n\n' + (row.EMPRESA || row.LINK || ''))) return;
  try {
    await Store.commit(draft => { const next = draft.schedule || structuredClone(data); next.rows.splice(index, 1); draft.schedule = next; },
      [{ orderId: '', kind: 'updated', changes: { schedule: { before: row.EMPRESA || row.LINK || '', after: 'Linha excluída' } } }]);
  } catch (error) { notice(error.message, 'error'); return; }
  renderSchedule();
}
