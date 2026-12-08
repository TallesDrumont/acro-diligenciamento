/* =====================================================================
 * ACRO | Diligenciamento — Utilitários e regras de negócio
 * ---------------------------------------------------------------------
 * Funções puras (sem acesso à tela): datas, normalização de texto,
 * classificação do pedido (situação, etapa, atraso, prioridade),
 * regras de serviço/inspeção, alertas de marcos e etapas da ficha.
 * As regras reproduzem fielmente o portal antigo.
 * ===================================================================== */
'use strict';

const CFG = window.ACRO_CONFIG;

/* ---------- Atalhos de DOM e texto ---------- */
const $ = id => document.getElementById(id);
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Remove acentos e coloca em maiúsculas (comparações tolerantes). */
const norm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

/* ---------- Datas (sempre no formato AAAA-MM-DD) ---------- */
const valid = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x));
const date = x => valid(x) ? x.split('-').reverse().join('/') : (x || '—');
/** Diferença em dias entre duas datas ISO (a - b). */
const diff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
/** Data de hoje no fuso de Brasília. */
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const stamp = s => s ? new Date(s).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';

/** Converte valores vindos do Excel/CSV (serial, dd/mm/aaaa, Date) para ISO. */
function toISODate(value) {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date && !isNaN(value)) return value.toISOString().slice(0, 10);
  if (typeof value === 'number' && value > 20000 && value < 80000) {
    const d = new Date(Math.round((value - 25569) * 86400000));
    return d.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  if (valid(text)) return text;
  const br = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (br) {
    const year = br[3].length === 2 ? '20' + br[3] : br[3];
    const iso = `${year}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
    if (valid(iso)) return iso;
  }
  return text; // valor original preservado (aparece como "não é uma data")
}

/** Identificador único compatível com o portal antigo (LOCAL-uuid). */
function createId() {
  const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return 'LOCAL-' + [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

/* ---------- Campos e rótulos ---------- */
const DATE_KEYS = ['start', 'due', 'end', 'ocStart', 'ocDue', 'ocEnd', 'osStart', 'osDue', 'osEnd', 'virtualOsStart', 'virtualOsDue', 'virtualOsEnd', 'freightDate', 'inspectionDue', 'inspectionEnd', 'approvalDue', 'clientApproval', 'originalDue'];
const SERVICE_LABELS = { serviceType: 'Tipo de serviço', inspectionDue: 'Data prevista de inspeção', inspectionEnd: 'Fim da inspeção', approvalDue: 'Previsão de aprovação do cliente', clientApproval: 'Aprovação cliente' };
const EXTRA_LABELS = {
  orderType: 'Tipo do pedido', notes: 'Observações', delayCategory: 'ATRASO', originalDue: 'Previsão original registrada',
  virtualTransfer: 'Transferência Virtual', virtualOs: 'Número da Transferência Virtual',
  virtualOsStart: 'ABERTURA DA OS VIRTUAL (DATA)', virtualOsDue: `PREVISTO PARA ESTAR NO ${CFG.destination} (VIRTUAL)`, virtualOsEnd: `RECEBIMENTO NO ${CFG.destination} (VIRTUAL)`,
  returnInvoice: 'Nota Fiscal de Retorno', returnInvoiceNumber: 'Número da NF de Retorno'
};
const label = key => EXTRA_LABELS[key] || SERVICE_LABELS[key] || CFG.columns.find(c => c.key === key)?.label || key;

/** Todos os campos editáveis de um pedido. */
const ORDER_KEYS = [...CFG.columns.map(c => c.key), 'orderType', 'notes', 'delayCategory', 'originalDue', 'virtualTransfer', 'virtualOs', 'virtualOsStart', 'virtualOsDue', 'virtualOsEnd', 'returnInvoice', 'returnInvoiceNumber', ...Object.keys(SERVICE_LABELS)];

/** Cria um registro de pedido com todos os campos vazios. */
function blankOrder(extra = {}) {
  const o = Object.fromEntries(ORDER_KEYS.map(k => [k, '']));
  return { ...o, id: createId(), origin: 'local', row: 'Cadastro local', createdAt: new Date().toISOString(), updatedAt: '', ...extra };
}

/* ---------- Regras de serviço (inspeção → aprovação → produto) ---------- */
function isServiceLike(o) { return o.orderType === 'SERVIÇO' || !!(o.serviceType || o.inspectionDue || o.inspectionEnd || o.clientApproval); }

/** Com fim de inspeção E aprovação do cliente o serviço vira PRODUTO; senão segue SERVIÇO. */
function normalizeService(record) {
  if (!isServiceLike(record)) return record;
  const complete = valid(record.inspectionEnd) && valid(record.clientApproval);
  const wasService = record.orderType === 'SERVIÇO';
  if (complete) {
    record.orderType = 'PRODUTO';
    if (wasService && !['CANCELADO', 'FINALIZADO', 'FATURADO'].includes(record.status)) record.status = 'NOVO PEDIDO';
  } else {
    record.orderType = 'SERVIÇO';
    if (!['CANCELADO', 'SERVIÇO', 'AG. SERVIÇO', 'FINALIZADO', 'FATURADO'].includes(record.status)) record.status = valid(record.inspectionEnd) ? 'AG. APROVAÇÃO CLIENTE' : 'AG. INSPEÇÃO';
  }
  return record;
}

function serviceValidation(r) {
  for (const key of ['inspectionDue', 'inspectionEnd', 'approvalDue', 'clientApproval']) if (r[key] && !valid(r[key])) return 'Informe uma data válida em ' + SERVICE_LABELS[key] + '.';
  if (r.inspectionEnd && r.approvalDue && r.approvalDue < r.inspectionEnd) return 'A previsão de aprovação não pode ser anterior ao fim da inspeção.';
  if (r.start && r.inspectionDue && r.inspectionDue < r.start) return 'A previsão de inspeção não pode ser anterior ao início.';
  if (r.start && r.inspectionEnd && r.inspectionEnd < r.start) return 'O fim da inspeção não pode ser anterior ao início.';
  if (r.inspectionEnd && r.clientApproval && r.clientApproval < r.inspectionEnd) return 'A aprovação do cliente não pode ser anterior ao fim da inspeção.';
  return '';
}

function virtualTransferValidation(o) {
  if (o.virtualTransfer === 'NÃO' && (!valid(o.start) || !valid(o.orderType === 'SERVIÇO' ? o.inspectionDue : o.due)))
    return 'Informe o início do processo e a previsão ' + (o.orderType === 'SERVIÇO' ? 'de inspeção.' : 'de entrega.');
  return '';
}

/** Recalcula os campos derivados (atraso, no prazo) quando as datas mudam. */
function recomputeDerived(o, changed) {
  const patch = {};
  if (changed.some(k => ['due', 'end'].includes(k))) patch.delaySource = valid(o.due) && valid(o.end) ? String(diff(o.end, o.due)) : '';
  if (changed.some(k => ['due', 'end', 'status'].includes(k))) patch.ontimeSource = norm(o.status).includes('CANCEL') ? 'N/A' : valid(o.due) && valid(o.end) ? (o.end <= o.due ? 'SIM' : 'NÃO') : '';
  if (changed.some(k => ['ocDue', 'ocEnd'].includes(k))) patch.purchaseDelaySource = valid(o.ocDue) && valid(o.ocEnd) ? String(Math.max(0, diff(o.ocEnd, o.ocDue))) : '';
  if (changed.some(k => ['osDue', 'osEnd'].includes(k))) patch.transferDelaySource = valid(o.osDue) && valid(o.osEnd) ? String(Math.max(0, diff(o.osEnd, o.osDue))) : '';
  return patch;
}

/* ---------- Classificação do pedido ---------- */
const STAGES = ['Comercial / triagem', 'Compras', 'Transferência', 'Produção / inspeção', 'Faturamento', 'Entrega / coleta'];

/** PVs repetidos na base (calculado a cada atualização). */
let duplicates = new Set();
function refreshDuplicates(orders) {
  const seen = new Map();
  for (const o of orders) if (o.pv) seen.set(norm(o.pv), (seen.get(norm(o.pv)) || 0) + 1);
  duplicates = new Set(orders.filter(o => o.pv && seen.get(norm(o.pv)) > 1).map(o => o.pv));
}

/**
 * Situação calculada, etapa do funil, atraso e pontos de atenção.
 * ref = data de referência (AAAA-MM-DD).
 */
function classify(o, ref) {
  const s = norm(o.status), cancel = s.includes('CANCEL'), done = ['FINALIZADO', 'FATURADO'].includes(s);
  const review = !cancel && !done && (!s || s.includes('PARCIAL') || s.includes('REFAZER') || valid(o.end));
  const open = !cancel && !done, late = open && valid(o.due) ? Math.max(0, diff(ref, o.due)) : 0;
  const remaining = valid(o.due) ? diff(o.due, ref) : null;
  const state = cancel ? 'Cancelado' : done ? 'Concluído' : review ? 'Revisar' : late > 0 ? 'Em atraso' : 'Em andamento';
  let stage = 'Comercial / triagem';
  if (/ENTREG|AGEND|EXPEDI|RETIRA/.test(s)) stage = 'Entrega / coleta';
  else if (/FATUR/.test(s)) stage = 'Faturamento';
  else if (/FABRIC|PRODU|INSPE|REPAR|MEDI|SERVI/.test(s)) stage = 'Produção / inspeção';
  else if (/TRANSFER/.test(s)) stage = 'Transferência';
  else if (/COMPRA/.test(s)) stage = 'Compras';
  if (o.orderType === 'SERVIÇO') stage = 'Produção / inspeção';
  const issues = [];
  if (duplicates.has(o.pv)) issues.push('PV repetido na origem');
  if (!o.status) issues.push('Status não informado');
  if (!valid(o.start)) issues.push('Data inicial ausente ou inválida');
  if (!valid(o.due)) issues.push('Prazo ausente ou inválido');
  if (!o.client) issues.push('Cliente não informado');
  if (!o.base) issues.push('Base não informada');
  if (!o.seller) issues.push('Vendedor não informado');
  if (done && !valid(o.end)) issues.push('Concluído sem data final');
  if (review && valid(o.end)) issues.push('Data final preenchida com status aberto');
  if (s.includes('PARCIAL') || s.includes('REFAZER')) issues.push('Confirmar conclusão do processo');
  if (valid(o.start) && valid(o.due) && o.due < o.start) issues.push('Prazo anterior ao início');
  if (valid(o.start) && valid(o.end) && o.end < o.start) issues.push('Finalização anterior ao início');
  if (valid(o.end) && o.end > ref) issues.push('Data final posterior à referência');
  const rank = open ? (late ? 10000 + late : !valid(o.due) ? 5000 : remaining <= 7 ? 3000 - remaining : 1000 - remaining) : 0;
  return { ...o, state, stage, done, cancel, open, late, remaining, issues, rank };
}

function hasDelay(o) { return !o.cancel && (o.open ? o.late > 0 : o.done && valid(o.end) && valid(o.due) && o.end > o.due); }
function hasReason(o) { return !!String(o.reason || '').trim(); }
function hasRescheduledDue(o) { const first = o.originalDue || o.due || ''; return valid(first) && valid(o.due) && first !== o.due; }

/* ---------- Pequenos componentes de texto ---------- */
function badge(o) { return `<span class="badge ${o.state === 'Revisar' ? 'review' : o.late ? 'late' : o.done ? 'done' : o.cancel ? 'muted' : ''}">${esc(o.state)}</span>`; }

function deadline(o) {
  if (o.cancel) return '—';
  if (!valid(o.due)) return '<span class="amber-text">Sem prazo</span>';
  if (o.done) {
    if (!valid(o.end)) return 'Sem data final';
    const days = diff(o.end, o.due);
    return days > 0 ? `<span class="red-text">${days} d de atraso na entrega</span>` : 'Entregue no prazo';
  }
  return o.late ? `<span class="red-text">${o.late} dias em atraso</span>` : o.remaining === 0 ? 'Vence hoje' : `Vence em ${o.remaining} dias`;
}

function sourceValue(o, key) {
  const value = o[key];
  return DATE_KEYS.includes(key) ? date(value) : (value === '' || value == null ? '—' : String(value));
}

/** OC/OS em vermelho enquanto não há data de recebimento (regra do portal antigo). */
function referenceColorClass(o, key) {
  if (!['oc', 'os', 'virtualOs'].includes(key) || !String(o[key] || '').trim()) return '';
  const received = key === 'os' ? valid(o.osEnd) : key === 'virtualOs' ? valid(o.virtualOsEnd) : valid(o.ocEnd);
  return received ? 'ref-received' : 'ref-pending';
}
function referenceValue(o, key) {
  const value = esc(sourceValue(o, key)), cls = referenceColorClass(o, key);
  return cls ? `<strong class="order-reference ${cls}">${value}</strong>` : value;
}

/* ---------- Alertas de marcos (base completa, data de hoje) ---------- */
function milestoneAlerts(orders) {
  const ref = todayISO(), items = [];
  for (const o of orders) {
    if (['FINALIZADO', 'FATURADO'].includes(norm(o.status)) || norm(o.status).includes('CANCEL')) continue;
    const add = (category, title, detail, tone, due = '') => items.push({ id: o.id, pv: o.pv, client: o.client, category, title, detail, tone, due });
    if (valid(o.inspectionDue) && o.inspectionDue < ref && !valid(o.inspectionEnd)) add('Inspeções', 'Inspeção vencida', 'Inspeção prevista para ' + date(o.inspectionDue), 'late', o.inspectionDue);
    if (valid(o.inspectionEnd) && !valid(o.clientApproval)) {
      const overdue = valid(o.approvalDue) && o.approvalDue < ref;
      add('Aprovação do cliente', overdue ? 'Aprovação do cliente vencida' : 'Aprovação do cliente pendente',
        'Fim da inspeção ' + date(o.inspectionEnd) + (valid(o.approvalDue) ? ' · retorno previsto ' + date(o.approvalDue) : ' · sem previsão de retorno'),
        overdue ? 'late' : 'pending', o.approvalDue || '9999');
    }
    if (valid(o.ocDue) && !valid(o.ocEnd) && diff(o.ocDue, ref) <= 7)
      add('Fornecedor', o.ocDue < ref ? 'Prazo do fornecedor vencido' : 'Prazo do fornecedor próximo', 'OC ' + (o.oc || 'não informada') + ' · entrega prevista ' + date(o.ocDue), o.ocDue < ref ? 'late' : 'pending', o.ocDue);
    const first = o.originalDue || o.due || '';
    if (valid(first) && valid(o.due) && o.due > first && first < ref)
      add('Promessas reprogramadas', 'Promessa original ultrapassada', 'Original ' + date(first) + ' · previsão reprogramada ' + date(o.due), 'late', first);
  }
  return items.sort((a, b) => (a.tone === 'late' ? 0 : 1) - (b.tone === 'late' ? 0 : 1) || String(a.due).localeCompare(String(b.due)));
}

/* ---------- Linhas de serviço (aba Serviços) ---------- */
function serviceRows(orders) {
  return orders.filter(isServiceLike).map(o => ({ id: o.id, pv: o.pv, client: o.client, type: o.serviceType || 'Não informado', start: o.start, due: o.inspectionDue || '', end: o.inspectionEnd || '', approval: o.clientApproval || '', approvalDue: o.approvalDue || '', orderType: o.orderType }));
}

/* ---------- Transferência Virtual: OS concluída e elegível ---------- */
function transferComplete(o) {
  return !!(o && String(o.os || '').trim() && valid(o.osEnd) && (!valid(o.osStart) || o.osEnd >= o.osStart) && o.virtualTransfer !== 'SIM' && !norm(o.status).includes('CANCEL'));
}

/* ---------- Exportação CSV (separador ;, compatível com Excel BR) ---------- */
function downloadCSV(filename, rows) {
  const quote = v => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"';
  downloadBlob(filename, new Blob(['﻿' + rows.map(r => r.map(quote).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
}
function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Carrega a biblioteca SheetJS (Excel) somente quando for necessária. */
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
    s.onload = () => window.XLSX ? resolve(window.XLSX) : reject(Error('Biblioteca Excel indisponível.'));
    s.onerror = () => reject(Error('Não foi possível carregar a biblioteca Excel. Verifique a conexão com a internet.'));
    document.head.append(s);
  });
}
