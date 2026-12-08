/**
 * =====================================================================
 * ACRO | Diligenciamento — Sincronização gratuita (Google Apps Script)
 * ---------------------------------------------------------------------
 * O que faz:
 *  - Guarda o estado de cada painel (RJ, PR…) em um arquivo JSON próprio
 *    no Google Drive da conta que publicar este script. Um único script
 *    atende todos os painéis; as bases não se misturam.
 *  - Recusa gravações feitas sobre uma versão desatualizada (revisão),
 *    evitando que um computador apague o trabalho de outro.
 *  - Faz uma cópia de segurança diária automática (mantém as 30 últimas).
 *  - Se o script estiver vinculado a uma Planilha Google, espelha os
 *    pedidos nas abas "Pedidos RJ", "Pedidos PR"… (28 colunas).
 *
 * Custo: zero. Usa apenas a cota gratuita do Google (sem cartão).
 * Publicação: veja docs/PUBLICACAO.md, Parte 2.
 *
 * SEGURANÇA: defina a propriedade de script ACCESS_KEY (Configurações
 * do projeto > Propriedades do script). Só quem souber a chave lê ou
 * grava os dados. Sem a chave definida, o script recusa tudo.
 * =====================================================================
 */

const DATA_FILE_PREFIX = 'ACRO-diligenciamento-dados-';
const BACKUP_FOLDER_NAME = 'ACRO-diligenciamento-backups';
const BACKUPS_TO_KEEP = 30;

const COLUMNS = [
  ['status', 'STATUS'], ['start', 'DATA (INICIO)'], ['due', 'DATA PREVISTA DE ENTREGA'], ['client', 'CLIENTE'], ['pv', 'PV'], ['po', 'PO'], ['nf', 'NF'], ['base', 'BASE'], ['seller', 'VENDEDOR'],
  ['oc', 'COMPRAS (OC)'], ['supplier', 'FORNCEDOR'], ['ocStart', 'ABERTURA DA OC (DATA)'], ['ocDue', 'DATA PREVISTA DE ENTREGA DA OC'], ['ocEnd', 'DATA DE ENTREGA DA OC'],
  ['os', 'TRANSFERÊNCIA (OS)'], ['osStart', 'ABERTURA DA OS (DATA)'], ['osDue', 'PREVISTO PARA ESTAR NO RIO'], ['osEnd', 'RECEBIMENTO NO RIO'],
  ['freight', 'FRETE (OC)'], ['freightDate', 'DATA DO FRETE'], ['carrier', 'TRANSPORTADORA'], ['end', 'DATA DE FINALIZAÇÃO'], ['refused', 'NF RECUSADA / MATERIAL'],
  ['delaySource', 'TEMPO DE ATRASO'], ['ontimeSource', 'ENTREGUE NO PRAZO'], ['reason', 'MOTIVOS DO ATRASO'], ['transferDelaySource', 'DIAS DE ATRASO DE TRANSFERENCIA'], ['purchaseDelaySource', 'DIAS DE ATRASO COMPRAS']
];

/** Teste rápido no navegador: abre a URL /exec e deve mostrar "ok". */
function doGet() {
  return json({ ok: true, service: 'ACRO Diligenciamento', hint: 'Use POST com a chave de acesso.' });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    checkKey(body.key);
    const panel = String(body.panel || 'RJ').toUpperCase();
    if (!/^[A-Z]{2,5}$/.test(panel)) throw new Error('Painel inválido.');
    if (body.action === 'load') return json({ ok: true, state: readState(panel) });
    if (body.action === 'save') return json(saveState(panel, body.state, Number(body.baseRevision)));
    return json({ error: 'Ação desconhecida.' });
  } catch (error) {
    return json({ error: String(error.message || error) });
  }
}

function checkKey(key) {
  const expected = PropertiesService.getScriptProperties().getProperty('ACCESS_KEY');
  if (!expected) throw new Error('Defina a propriedade ACCESS_KEY no Apps Script antes de usar.');
  if (String(key || '') !== expected) throw new Error('Chave de acesso inválida.');
}

function dataFile(panel) {
  const props = PropertiesService.getScriptProperties();
  const prop = 'DATA_FILE_ID_' + panel;
  const id = props.getProperty(prop);
  if (id) { try { return DriveApp.getFileById(id); } catch (err) { /* recria abaixo */ } }
  const empty = { format: 'acro-portal-v1', panel: panel, revision: 0, updatedAt: '', orders: [], transferFlows: {}, schedule: null, trash: [], history: [] };
  const file = DriveApp.createFile(DATA_FILE_PREFIX + panel + '.json', JSON.stringify(empty), 'application/json');
  props.setProperty(prop, file.getId());
  return file;
}

function readState(panel) {
  return JSON.parse(dataFile(panel).getBlob().getDataAsString('UTF-8'));
}

function saveState(panel, state, baseRevision) {
  if (!state || !Array.isArray(state.orders)) throw new Error('Dados inválidos.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Servidor ocupado. Tente novamente em alguns segundos.');
  try {
    const current = readState(panel);
    if (Number(current.revision || 0) !== baseRevision) {
      return { error: 'Conflito de versão.', conflict: true, state: current };
    }
    state.revision = baseRevision + 1;
    state.updatedAt = new Date().toISOString();
    state.panel = panel;
    dataFile(panel).setContent(JSON.stringify(state));
    dailyBackup(panel, state);
    mirrorToSheet(panel, state);
    return { ok: true, state: state };
  } finally {
    lock.releaseLock();
  }
}

/** Uma cópia por dia na pasta de backups; mantém as mais recentes. */
function dailyBackup(panel, state) {
  const today = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  const folders = DriveApp.getFoldersByName(BACKUP_FOLDER_NAME);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(BACKUP_FOLDER_NAME);
  const name = 'ACRO-backup-' + panel + '-' + today + '.json';
  if (folder.getFilesByName(name).hasNext()) return;
  folder.createFile(name, JSON.stringify(state), 'application/json');
  const files = [];
  const it = folder.getFiles();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf('ACRO-backup-' + panel + '-') === 0) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(BACKUPS_TO_KEEP).forEach(function (f) { f.setTrashed(true); });
}

/** Espelho somente leitura na aba "Pedidos <painel>" (se o script estiver numa planilha). */
function mirrorToSheet(panel, state) {
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) { ss = null; }
  if (!ss) return;
  const sheetName = 'Pedidos ' + panel;
  const sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  const place = panel === 'RJ' ? 'RIO' : panel;
  const rows = [COLUMNS.map(function (c) { return c[1].replace('NO RIO', 'NO ' + place); })].concat(state.orders.map(function (o) {
    return COLUMNS.map(function (c) { return o[c[0]] == null ? '' : String(o[c[0]]); });
  }));
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, COLUMNS.length).setValues(rows);
  sheet.setFrozenRows(1);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
