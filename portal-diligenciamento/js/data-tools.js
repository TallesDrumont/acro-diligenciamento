/* =====================================================================
 * ACRO | Diligenciamento — Dados e sincronização
 * ---------------------------------------------------------------------
 * - Backup/restauração em JSON (formato novo e formato do portal antigo)
 * - Importação da planilha Excel (aba Diligenciamento, cabeçalho linha 8)
 * - Modelo de planilha vazio
 * - Configuração da sincronização gratuita (Google Apps Script)
 * ===================================================================== */
'use strict';

function openSettings() {
  const s = Store.state, url = Store.syncUrl();
  openDialog('Dados e sincronização', `
    <section class="settings-block">
      <h3>Situação atual</h3>
      <p><strong>${esc(CFG.panelLabel)}</strong> · <strong>${Store.mode === 'cloud' ? 'Modo nuvem (Google Drive)' : 'Modo local (somente este navegador)'}</strong> · ${s.orders.length} pedidos ativos · ${s.trash.length} excluídos · revisão ${s.revision}${s.updatedAt ? ' · última gravação ' + esc(stamp(s.updatedAt)) : ''}</p>
      ${Store.offline ? `<p class="new-order-error">Nuvem indisponível: ${esc(Store.lastError || '')}. Exibindo a última cópia local (somente leitura).</p>` : ''}
    </section>
    <section class="settings-block">
      <h3>Backup</h3>
      <p>Guarde uma cópia completa (pedidos, histórico, excluídos, transferências virtuais e agendamento). Recomendado ao fim de cada dia em modo local.</p>
      <div class="dialog-actions left"><button class="primary-button" id="exportBackup" type="button">Exportar backup (.json)</button><button class="quiet" id="importBackup" type="button">Importar backup</button></div>
      <p class="hint">Aceita também os arquivos do portal antigo: “ACRO-backup-pedidos.json” (Painel RJ) e “diligenciamentoPR-dados-locais.json” (Painel PR).</p>
    </section>
    <section class="settings-block">
      <h3>Planilha Excel</h3>
      <p>Importe a planilha de diligenciamento (aba <b>${esc(CFG.sheetName)}</b>, cabeçalho na linha ${CFG.headerRow}, 28 colunas).</p>
      <div class="dialog-actions left"><button class="primary-button" id="importExcel" type="button">Importar planilha</button><button class="quiet" id="downloadTemplate" type="button">Baixar modelo vazio</button></div>
      <label class="block-label">Ao importar
        <select id="excelMode"><option value="merge">Mesclar: atualiza os PVs já existentes e acrescenta os novos</option><option value="replace">Substituir: a base passa a ser somente a planilha</option></select>
      </label>
    </section>
    <section class="settings-block">
      <h3>Sincronização gratuita entre computadores</h3>
      <p>Opcional. Usa um App da Web do Google Apps Script que grava os dados num arquivo do seu Google Drive. Sem custo e sem cartão de crédito. Passo a passo em <b>docs/PUBLICACAO.md</b>.</p>
      <label class="block-label">URL do App da Web (termina em /exec)<input id="syncUrlInput" value="${esc(url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="block-label">Chave de acesso (a mesma definida no Apps Script)<input id="syncKeyInput" type="password" value="${esc(Store.syncKey())}" autocomplete="off"></label>
      <div class="dialog-actions left"><button class="primary-button" id="saveSync" type="button">Salvar e conectar</button><button class="quiet" id="testSync" type="button">Testar conexão</button><button class="quiet" id="pushLocal" type="button">Enviar dados deste navegador para a nuvem</button><button class="quiet" id="disableSync" type="button">Voltar ao modo local</button></div>
    </section>
    <p id="settingsMessage" class="scope" role="status"></p>
    <input type="file" id="backupFile" accept=".json,application/json" hidden>
    <input type="file" id="excelFile" accept=".xlsx,.xlsm,.xls,.csv" hidden>`, { wide: true });

  const msg = (text, error = false) => { $('settingsMessage').textContent = text; $('settingsMessage').classList.toggle('error-text', error); };
  $('exportBackup').onclick = exportBackup;
  $('importBackup').onclick = () => $('backupFile').click();
  $('importExcel').onclick = () => $('excelFile').click();
  $('downloadTemplate').onclick = downloadTemplate;
  $('backupFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { msg(await importBackupFile(f)); afterDataChange(); } catch (error) { msg(error.message, true); } };
  $('excelFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { msg('Lendo planilha…'); msg(await importExcelFile(f, $('excelMode').value)); afterDataChange(); } catch (error) { msg(error.message, true); } };
  $('testSync').onclick = async () => {
    const previous = Store.settings();
    Store.saveSettings({ syncUrl: $('syncUrlInput').value.trim(), syncKey: $('syncKeyInput').value.trim() });
    try { const r = await Store.cloudRequest({ action: 'load' }); msg(`Conexão OK. A nuvem tem ${(r.state?.orders || []).length} pedidos (revisão ${r.state?.revision || 0}).`); }
    catch (error) { msg('Falha na conexão: ' + error.message, true); }
    finally { localStorage.setItem(SETTINGS_KEY, JSON.stringify(previous)); }
  };
  $('saveSync').onclick = async () => {
    const syncUrl = $('syncUrlInput').value.trim();
    if (syncUrl && !/^https:\/\/script\.google(usercontent)?\.com\//.test(syncUrl)) return msg('Informe a URL do App da Web do Google Apps Script (https://script.google.com/…/exec).', true);
    Store.saveSettings({ syncUrl, syncKey: $('syncKeyInput').value.trim() });
    Store.offline = false;
    await Store.load(); afterDataChange();
    msg(Store.offline ? 'Não foi possível conectar: ' + Store.lastError : Store.mode === 'cloud' ? `Conectado à nuvem: ${Store.state.orders.length} pedidos carregados.` : 'Modo local ativo.', Store.offline);
  };
  $('pushLocal').onclick = async () => {
    const local = Store.readLocal();
    if (Store.mode !== 'cloud') return msg('Conecte a nuvem primeiro.', true);
    if (Store.state.orders.length && !confirm(`A nuvem já tem ${Store.state.orders.length} pedidos. Substituir pelos ${local.orders.length} pedidos deste navegador?`)) return;
    try { await Store.replaceAll(local, 'Dados enviados de um navegador'); afterDataChange(); msg('Dados enviados para a nuvem.'); } catch (error) { msg(error.message, true); }
  };
  $('disableSync').onclick = async () => { Store.saveSettings({ syncUrl: '', syncKey: '' }); Store.offline = false; await Store.load(); afterDataChange(); msg('Modo local ativo. A nuvem não foi alterada.'); };
}

function afterDataChange() {
  if (Store.state.orders.length && $('globalNotice').textContent.startsWith('Base vazia')) $('globalNotice').hidden = true;
  refreshFilterOptions(); update(); if (App.activeTab === 'schedule') renderSchedule(); $('storeStatus').textContent = Store.status; }

/* ---------- Backup JSON ---------- */
function exportBackup() {
  const payload = { ...Store.state, exportedAt: new Date().toISOString() };
  downloadBlob(`ACRO-backup-${CFG.panel}-${todayISO()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
}

/** Converte o backup do portal antigo (acro-local-v1: orders + edits). */
function convertLegacyBackup(payload) {
  const orders = payload.orders.map(entry => {
    const merged = { ...blankOrder(), ...entry, ...(payload.edits?.[entry.id] || {}) };
    merged.id = entry.id; merged.origin = 'local'; merged.row = 'Cadastro local';
    merged.status = merged.status || 'NOVO PEDIDO';
    if (!merged.originalDue) merged.originalDue = entry.due || '';
    return normalizeService(merged);
  });
  return { ...Store.emptyState(), orders, transferFlows: payload.transferFlows || {}, schedule: null };
}

async function importBackupFile(file) {
  if (file.size > 20_000_000) throw Error('Arquivo muito grande para um backup do portal.');
  let payload;
  try { payload = JSON.parse(await file.text()); } catch { throw Error('Arquivo inválido: não é um JSON.'); }
  let next, origin;
  let sourcePanel = '';
  if (payload.format === 'acro-local-v1' && Array.isArray(payload.orders)) { next = convertLegacyBackup(payload); origin = 'portal antigo · Painel RJ'; sourcePanel = 'RJ'; }
  else if (payload.format === 'acro-pr-local-v1' && Array.isArray(payload.orders)) { next = convertLegacyBackup(payload); origin = 'portal antigo · Painel PR'; sourcePanel = 'PR'; }
  else if (payload.format === 'acro-portal-v1' && Array.isArray(payload.orders)) { next = payload; origin = 'backup do portal'; sourcePanel = payload.panel || 'RJ'; }
  else throw Error('Formato não reconhecido. Use um backup deste portal ou os arquivos de backup do portal antigo.');
  if (sourcePanel !== CFG.panel && !confirm(`Este arquivo é do Painel ${sourcePanel}, mas você está no ${CFG.panelLabel}.\n\nImportar mesmo assim para o ${CFG.panelLabel}?`)) return 'Importação cancelada. Nada foi alterado.';
  const count = next.orders.length;
  const warning = Store.state.orders.length ? `\n\nATENÇÃO: os ${Store.state.orders.length} pedidos atuais serão substituídos. Exporte um backup antes, se necessário.` : '';
  if (!confirm(`Importar ${count} pedidos (${origin})?${warning}`)) return 'Importação cancelada. Nada foi alterado.';
  await Store.replaceAll(next, `Backup importado (${origin}, ${count} pedidos)`);
  return `${count} pedidos importados do ${origin}.`;
}

/* ---------- Planilha Excel ---------- */
async function importExcelFile(file, mode) {
  const XLSX = await loadXLSX();
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
  const sheetName = wb.SheetNames.find(n => norm(n) === norm(CFG.sheetName)) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: '' });
  // Localiza a linha de cabeçalho (padrão: linha 8; aceita variações).
  let headerIndex = CFG.headerRow - 1;
  const isHeader = r => r && r.some(c => norm(c) === 'PV') && r.some(c => norm(c) === 'STATUS');
  if (!isHeader(rows[headerIndex])) headerIndex = rows.slice(0, 30).findIndex(isHeader);
  if (headerIndex < 0) throw Error(`Cabeçalho não encontrado. A aba “${sheetName}” precisa ter as colunas STATUS e PV (linha ${CFG.headerRow}).`);
  const header = rows[headerIndex].map(norm);
  const map = CFG.columns.map(c => ({ key: c.key, index: header.indexOf(norm(c.label)) }));
  const missing = map.filter(m => m.index < 0).map(m => CFG.columns.find(c => c.key === m.key).label);
  if (missing.length > 10) throw Error('A planilha não segue o layout de 28 colunas. Colunas ausentes: ' + missing.join(', '));
  const imported = [];
  rows.slice(headerIndex + 1).forEach((r, i) => {
    if (!r.some(v => String(v).trim())) return;
    const record = blankOrder({ origin: 'planilha', row: String(headerIndex + 2 + i) });
    for (const { key, index } of map) if (index >= 0) {
      const raw = r[index];
      record[key] = DATE_KEYS.includes(key) ? toISODate(raw) : String(raw ?? '').trim();
    }
    if (!record.pv && !record.client && !record.status) return;
    record.originalDue = record.due;
    imported.push(record);
  });
  if (!imported.length) throw Error('Nenhuma linha de pedido encontrada abaixo do cabeçalho.');
  const key = o => norm(o.pv) + '|' + norm(o.client);
  let added = 0, updatedCount = 0;
  if (!confirm(`${imported.length} linhas encontradas na aba “${sheetName}”.\nModo: ${mode === 'replace' ? 'SUBSTITUIR toda a base' : 'MESCLAR com a base atual'}.\n\nContinuar?`)) return 'Importação cancelada. Nada foi alterado.';
  await Store.commit(draft => {
    if (mode === 'replace') { draft.orders = imported; added = imported.length; return; }
    const index = new Map(draft.orders.map((o, i) => [key(o), i]));
    for (const rec of imported) {
      const i = index.get(key(rec));
      if (i === undefined) { draft.orders.push(rec); added++; continue; }
      const current = draft.orders[i];
      // Planilha atualiza as 28 colunas; campos exclusivos do portal são preservados.
      const next = { ...current };
      for (const c of CFG.columns) if (rec[c.key] !== '' || c.key === 'status') next[c.key] = rec[c.key] || current[c.key];
      if (!next.originalDue) next.originalDue = current.due || rec.due;
      if (JSON.stringify(next) !== JSON.stringify(current)) { next.updatedAt = new Date().toISOString(); draft.orders[i] = next; updatedCount++; }
    }
  }, [{ orderId: '', kind: 'imported', changes: { base: { before: '', after: `Planilha ${file.name}: ${imported.length} linhas (${mode === 'replace' ? 'substituição' : 'mescla'})` } } }]);
  return mode === 'replace' ? `${added} pedidos importados. A base foi substituída pela planilha.` : `Planilha mesclada: ${added} pedidos novos e ${updatedCount} atualizados.`;
}

async function downloadTemplate() {
  try {
    const XLSX = await loadXLSX();
    const aoa = Array.from({ length: CFG.headerRow - 1 }, () => []);
    aoa[0] = ['ACRO · Diligenciamento — modelo de importação'];
    aoa[2] = ['Preencha a partir da linha ' + (CFG.headerRow + 1) + '. Datas em DD/MM/AAAA ou como data do Excel. Não altere os nomes das colunas.'];
    aoa.push(CFG.columns.map(c => c.label));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = CFG.columns.map(c => ({ wch: Math.max(12, c.label.length) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, CFG.sheetName);
    XLSX.writeFile(wb, 'ACRO-modelo-diligenciamento.xlsx');
  } catch (error) { alert(error.message); }
}
