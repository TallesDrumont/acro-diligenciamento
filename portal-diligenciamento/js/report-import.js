/* =====================================================================
 * ACRO | Diligenciamento — Importação do Relatório completo (Excel)
 * ---------------------------------------------------------------------
 * Lê o arquivo "ACRO-relatorio-completo-AAAAMMDDTHHMMSSZ.xlsx" gerado
 * pelo botão "Baixar relatório Excel" do portal ANTIGO ou deste portal
 * e reconstrói a base inteira do painel:
 *   Pedidos              → pedidos ativos (todas as colunas do cadastro)
 *   Histórico            → histórico de alterações (antes → depois)
 *   Registros excluídos  → pedidos excluídos, com os dados do momento
 *                          da exclusão (recuperados do histórico)
 *   Transferências       → vínculos de Transferência Virtual
 *   Agendamento          → portais e contatos (SEM login e senha)
 * A "promessa original" de cada pedido é recuperada do histórico
 * (primeira previsão de entrega registrada).
 * As abas "Atualizações locais" e "Relatório" são apenas informativas.
 *
 * buildStateFromReport() é uma função pura (não acessa a tela): recebe
 * as abas como listas de linhas e devolve o estado pronto para gravar.
 * ===================================================================== */
'use strict';

/* ---------- Cabeçalhos aceitos (portal antigo e portal novo) ---------- */
const REPORT_EXTRA_ALIASES = {
  'TEMPO DE ATRASO NA ORIGEM': 'delaySource',
  'ENTREGA NO PRAZO NA ORIGEM': 'ontimeSource',
  'PROMESSA ORIGINAL': 'originalDue',
  'PREVISAO ORIGINAL REGISTRADA': 'originalDue'
};
/** Colunas calculadas pelo portal: não são gravadas no cadastro. */
const REPORT_COMPUTED = ['SITUACAO CALCULADA', 'ETAPA ATUAL', 'DIAS EM ATRASO NA DATA DE REFERENCIA', 'DIAS ATE A PREVISAO', 'CONCLUIDO', 'CANCELADO', 'EM ACOMPANHAMENTO', 'PONTOS DE ATENCAO'];

function reportFieldIndex() {
  const map = new Map();
  for (const c of CFG.columns) map.set(norm(c.label), c.key);
  for (const k of ORDER_KEYS) map.set(norm(label(k)), k);
  for (const [k, l] of Object.entries(REPORT_HEADERS)) map.set(norm(l), k);
  for (const [l, k] of Object.entries(REPORT_EXTRA_ALIASES)) map.set(l, k);
  return map;
}

/* ---------- Pequenos conversores ---------- */
const cellText = v => v === null || v === undefined ? '' : String(v instanceof Date ? v.toISOString() : v).trim();

/** "15/12/2026, 13:49:52" (horário de Brasília) → ISO. ISO é mantido. */
function parseStamp(value) {
  const text = cellText(value);
  if (!text) return '';
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return text;
  const m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] + 3, +m[5], +(m[6] || 0))).toISOString();
  if (typeof value === 'number' && value > 20000 && value < 80000) return new Date(Math.round((value - 25569) * 86400000) + 3 * 3600000).toISOString();
  return text;
}

/** Procura uma aba pelo nome, sem diferenciar acentos e maiúsculas. */
function findSheet(sheets, ...names) {
  const wanted = names.map(norm);
  const name = Object.keys(sheets).find(n => wanted.includes(norm(n)));
  return name ? sheets[name] : null;
}

/** Converte uma aba (linha 1 = cabeçalho) em objetos { cabeçalhoNormalizado: valor }. */
function sheetObjects(rows) {
  if (!rows || !rows.length) return [];
  const header = rows[0].map(norm);
  return rows.slice(1).filter(r => r && r.some(v => cellText(v) !== '')).map(r => {
    const o = {};
    header.forEach((h, i) => { if (h && !(h in o)) o[h] = r[i]; });
    return o;
  });
}
const pick = (o, ...keys) => { for (const k of keys) { const v = o[norm(k)]; if (cellText(v) !== '') return v; } return ''; };

const KIND_FROM_LABEL = () => Object.fromEntries(Object.entries(typeof KIND_LABELS === 'object' ? KIND_LABELS : {}).map(([k, l]) => [norm(l), k]));

/** "Campos alterados": JSON (portal antigo) ou "Rótulo: antes → depois | …" (portal novo). */
function parseChanges(value, fieldByLabel) {
  const text = cellText(value);
  if (!text) return {};
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const out = {};
      for (const [k, v] of Object.entries(parsed || {})) out[k] = { before: cellText(v?.before), after: cellText(v?.after) };
      return out;
    } catch { /* segue para o formato de texto */ }
  }
  const out = {};
  for (const part of text.split(' | ')) {
    const m = part.match(/^(.*?):\s(.*)\s→\s(.*)$/s);
    if (!m) { out['Alteração'] = { before: '', after: part }; continue; }
    const key = fieldByLabel.get(norm(m[1])) || m[1];
    const clean = x => x === '∅' ? '' : x;
    out[key] = { before: clean(m[2]), after: clean(m[3]) };
  }
  return out;
}

/* ---------- Conversão principal ---------- */
/**
 * sheets: { 'Pedidos': [[...cabeçalho], [...linha], …], 'Histórico': …, … }
 * Devolve { state, summary, warnings }.
 */
function buildStateFromReport(sheets) {
  const warnings = [];
  const fieldByLabel = reportFieldIndex();
  const orderSheet = findSheet(sheets, 'Pedidos');
  if (!orderSheet || !orderSheet.length) throw Error('Este arquivo não é um relatório completo do portal: a aba “Pedidos” não foi encontrada.');
  const header = orderSheet[0].map(norm);
  const columnKeys = header.map(h => REPORT_COMPUTED.includes(h) ? null : fieldByLabel.get(h) || null);
  if (!columnKeys.includes('id') || !columnKeys.includes('pv')) throw Error('Este arquivo não é um relatório completo do portal: faltam as colunas “Identificador do registro” e “Pedido de venda (PV)” na aba Pedidos.');
  const unknown = header.filter((h, i) => h && !columnKeys[i] && !REPORT_COMPUTED.includes(h));
  if (unknown.length) warnings.push('Colunas ignoradas na aba Pedidos: ' + unknown.join(', '));
  const legacy = !!findSheet(sheets, 'Atualizações locais') || header.includes(norm('Tempo de atraso na origem'));

  /* Pedidos ativos */
  const ids = new Set();
  const orders = [];
  for (const r of orderSheet.slice(1)) {
    if (!r || !r.some(v => cellText(v) !== '')) continue;
    const o = { ...Object.fromEntries(ORDER_KEYS.map(k => [k, ''])), id: '', origin: 'local', row: 'Cadastro local', createdAt: '', updatedAt: '' };
    columnKeys.forEach((key, i) => {
      if (!key) return;
      const raw = r[i];
      o[key] = DATE_KEYS.includes(key) ? toISODate(raw) : ['createdAt', 'updatedAt'].includes(key) ? parseStamp(raw) : cellText(raw);
    });
    if (!o.pv && !o.client && !o.status) continue;
    if (!o.id || ids.has(o.id)) { if (o.id) warnings.push(`Identificador repetido (${o.id}); o registro do PV ${o.pv} recebeu um novo identificador.`); o.id = createId(); }
    ids.add(o.id);
    orders.push(o);
  }
  if (!orders.length) throw Error('A aba “Pedidos” do relatório não tem nenhum pedido.');

  /* Histórico */
  const kindFromLabel = KIND_FROM_LABEL();
  const historySheet = findSheet(sheets, 'Histórico', 'Historico');
  const history = sheetObjects(historySheet).map((e, i) => {
    const rawKind = cellText(pick(e, 'Tipo de alteração'));
    const kind = kindFromLabel[norm(rawKind)] || rawKind || 'updated';
    return {
      seq: Number(pick(e, 'Número do evento', 'Nº')) || 0,
      orderId: cellText(pick(e, 'Identificador do pedido')),
      kind,
      changes: parseChanges(pick(e, 'Campos alterados (antes e depois)', 'Campos alterados (antes → depois)', 'Campos alterados'), fieldByLabel),
      actor: cellText(pick(e, 'Responsável')) || 'Não identificado',
      at: parseStamp(pick(e, 'Data e hora')),
      _line: i
    };
  });
  // Ordem cronológica; sem número de evento, a ordem da data decide.
  const allSeq = history.length && history.every(e => e.seq > 0) && new Set(history.map(e => e.seq)).size === history.length;
  history.sort((a, b) => allSeq ? a.seq - b.seq : String(a.at).localeCompare(String(b.at)) || a._line - b._line);
  history.forEach((e, i) => { if (!allSeq) e.seq = i + 1; delete e._line; });
  const eventsById = new Map();
  for (const e of history) { if (!eventsById.has(e.orderId)) eventsById.set(e.orderId, []); eventsById.get(e.orderId).push(e); }

  /* Promessa original: primeira previsão de entrega registrada no histórico */
  let recoveredPromises = 0;
  for (const o of orders) {
    if (valid(o.originalDue)) continue;
    let first = '';
    for (const e of eventsById.get(o.id) || []) {
      const c = e.changes?.due;
      if (!c) continue;
      if (valid(c.before)) { first = c.before; break; }
      if (valid(c.after)) { first = c.after; break; }
    }
    o.originalDue = first || o.due;
    if (first && first !== o.due) recoveredPromises++;
  }

  /* Pedidos excluídos: dados do momento da exclusão, recuperados do histórico */
  const trash = [];
  for (const t of sheetObjects(findSheet(sheets, 'Registros excluídos', 'Registros excluidos'))) {
    const id = cellText(pick(t, 'Identificador do pedido', 'Identificador do registro'));
    if (!id || ids.has(id) || trash.some(x => x.id === id)) continue;
    const deletion = [...(eventsById.get(id) || [])].reverse().find(e => e.kind === 'deleted');
    const o = { ...Object.fromEntries(ORDER_KEYS.map(k => [k, ''])), id, origin: 'local', row: 'Cadastro local', createdAt: '', updatedAt: '' };
    if (deletion) {
      for (const [k, v] of Object.entries(deletion.changes)) if (k !== 'id') o[k] = v.before;
    } else warnings.push(`Pedido excluído ${cellText(pick(t, 'Pedido de venda (PV)', 'PV')) || id} sem registro no histórico: só PV e cliente foram recuperados.`);
    o.pv = o.pv || cellText(pick(t, 'Pedido de venda (PV)', 'PV'));
    o.client = o.client || cellText(pick(t, 'Cliente'));
    if (!o.originalDue) o.originalDue = o.due;
    o.deletedAt = parseStamp(pick(t, 'Data de exclusão')) || deletion?.at || '';
    o.deletedBy = cellText(pick(t, 'Excluído por')) || (deletion && deletion.actor !== 'Não identificado' ? deletion.actor : '');
    trash.push(o);
  }

  /* Transferências Virtuais */
  const decisionMap = { PENDENTE: 'pending', PENDING: 'pending', RECUSADA: 'declined', 'NAO NECESSARIA': 'declined', DECLINED: 'declined', CRIADA: 'created', CREATED: 'created' };
  const transferFlows = {};
  for (const f of sheetObjects(findSheet(sheets, 'Transferências', 'Transferencias'))) {
    const id = cellText(pick(f, 'Identificador do pedido'));
    if (!id) continue;
    const source = { number: cellText(pick(f, 'Source.number', 'OS de origem')), received: toISODate(pick(f, 'Source.received', 'Recebimento da OS')), createdAt: parseStamp(pick(f, 'Source.created At', 'Source.createdAt')) };
    const sourceId = cellText(pick(f, 'Source.id'));
    if (sourceId) source.id = sourceId;
    const rawDecision = cellText(pick(f, 'Decisão sobre transferência virtual', 'Decisão'));
    const flow = { source, decision: decisionMap[norm(rawDecision)] || rawDecision || 'pending', virtual: null, updatedAt: parseStamp(pick(f, 'Atualizado em')) };
    const virtualData = cellText(pick(f, 'Dados da transferência virtual'));
    if (virtualData) {
      try { const v = JSON.parse(virtualData); if (v && typeof v === 'object') flow.virtual = v; }
      catch { warnings.push(`Transferência Virtual do pedido ${id}: dados em formato desconhecido (“${virtualData.slice(0, 60)}”), não importados.`); }
    } else if (cellText(pick(f, 'Nº Virtual'))) {
      flow.virtual = { id: '', number: cellText(pick(f, 'Nº Virtual')), status: cellText(pick(f, 'Situação Virtual')), start: toISODate(pick(f, 'Abertura')), due: toISODate(pick(f, 'Previsão')), end: toISODate(pick(f, 'Conclusão')), notes: cellText(pick(f, 'Observações')) };
    }
    if (!ids.has(id) && !trash.some(t => t.id === id)) warnings.push(`Transferência ligada a um pedido que não está no relatório (${id}).`);
    transferFlows[id] = flow;
  }

  /* Agendamento de Entrega (credenciais nunca são importadas) */
  let schedule = null, droppedCredentials = 0;
  const scheduleSheet = findSheet(sheets, 'Agendamento');
  if (scheduleSheet && scheduleSheet.length) {
    const standard = { EMPRESA: 'EMPRESA', LINK: 'LINK', 'PORTAL OU LINK DE AGENDAMENTO': 'LINK', 'CONTATO PARA DUVIDAS': 'CONTATO DO CLIENTE (Duvidas)', 'CONTATO DO CLIENTE (DUVIDAS)': 'CONTATO DO CLIENTE (Duvidas)', OBSERVACOES: 'OBSERVAÇÃO', OBSERVACAO: 'OBSERVAÇÃO' };
    const secret = ['LOGIN', 'SENHA', 'USUARIO', 'PASSWORD', 'CPF', 'PLACA'];
    const head = scheduleSheet[0].map(h => cellText(h));
    const target = head.map(h => secret.some(s => norm(h).includes(s)) ? null : standard[norm(h)] || h || null);
    const columns = ['EMPRESA', 'LINK', 'CONTATO DO CLIENTE (Duvidas)', 'OBSERVAÇÃO'];
    for (const t of target) if (t && !columns.includes(t)) columns.push(t);
    const rows = [];
    for (const r of scheduleSheet.slice(1)) {
      if (!r || !r.some(v => cellText(v) !== '')) continue;
      const row = Object.fromEntries(columns.map(c => [c, '']));
      head.forEach((h, i) => {
        const value = cellText(r[i]);
        if (!target[i]) { if (value) droppedCredentials++; return; }
        if (value) row[target[i]] = row[target[i]] ? row[target[i]] + ' · ' + value : value;
      });
      if (Object.values(row).some(Boolean)) rows.push(row);
    }
    schedule = { columns, rows };
    if (droppedCredentials) warnings.push(`${droppedCredentials} credenciais (login, senha ou dados pessoais) da aba Agendamento não foram importadas, por segurança.`);
  }

  /* Informações do relatório */
  const info = Object.fromEntries((findSheet(sheets, 'Relatório', 'Relatorio') || []).slice(1).filter(r => r && r[0]).map(r => [norm(r[0]), r[1]]));
  const generatedAt = parseStamp(info[norm('Data e hora (formato ISO)')] || info[norm('Gerado em')] || '');
  const expected = Number(info[norm('Pedidos ativos')]);
  if (expected && expected !== orders.length) warnings.push(`O relatório informa ${expected} pedidos ativos, mas ${orders.length} foram lidos.`);
  const expectedHistory = Number(info[norm('Eventos no histórico')]);
  if (expectedHistory && expectedHistory !== history.length) warnings.push(`O relatório informa ${expectedHistory} eventos no histórico, mas ${history.length} foram lidos.`);

  const bases = {};
  for (const o of orders) bases[o.base || 'Sem base'] = (bases[o.base || 'Sem base'] || 0) + 1;

  return {
    state: { format: 'acro-portal-v1', panel: CFG.panel, revision: 0, updatedAt: '', orders, transferFlows, schedule, trash, history },
    summary: { source: legacy ? 'portal antigo' : 'portal novo', generatedAt, orders: orders.length, trash: trash.length, flows: Object.keys(transferFlows).length, schedule: schedule ? schedule.rows.length : 0, history: history.length, recoveredPromises, bases },
    warnings
  };
}

/**
 * Mescla o relatório com a base atual: pedidos do relatório substituem os
 * equivalentes (mesmo identificador ou, na falta dele, mesmo PV + cliente);
 * pedidos que só existem no portal são mantidos. Histórico, excluídos,
 * transferências e agendamento são somados sem duplicar.
 */
function mergeReportState(current, incoming) {
  const out = structuredClone(current);
  const byId = new Map(out.orders.map((o, i) => [o.id, i]));
  const pvKey = o => norm(o.pv) + '|' + norm(o.client);
  const byPv = new Map(out.orders.map((o, i) => [pvKey(o), i]));
  const idMap = new Map();
  let added = 0, updated = 0;
  for (const o of incoming.orders) {
    let i = byId.get(o.id);
    if (i === undefined && o.pv) { i = byPv.get(pvKey(o)); if (i !== undefined) idMap.set(o.id, out.orders[i].id); }
    if (i === undefined) { out.orders.push(o); byId.set(o.id, out.orders.length - 1); added++; continue; }
    const keep = out.orders[i];
    const next = { ...keep, ...o, id: keep.id, createdAt: keep.createdAt || o.createdAt };
    if (valid(keep.originalDue) && (!valid(o.originalDue) || keep.originalDue < o.originalDue)) next.originalDue = keep.originalDue;
    if (JSON.stringify(next) !== JSON.stringify(keep)) { out.orders[i] = next; updated++; }
  }
  const mapId = id => idMap.get(id) || id;
  const activeIds = new Set(out.orders.map(o => o.id));
  for (const t of incoming.trash) { const id = mapId(t.id); if (!activeIds.has(id) && !out.trash.some(x => x.id === id)) out.trash.push({ ...t, id }); }
  for (const [id, f] of Object.entries(incoming.transferFlows)) out.transferFlows[mapId(id)] = f;
  const signature = e => [e.orderId, e.kind, e.at, JSON.stringify(e.changes || {})].join('§');
  const seen = new Set(out.history.map(signature));
  for (const e of incoming.history) { const ev = { ...e, orderId: mapId(e.orderId) }; if (!seen.has(signature(ev))) { out.history.push(ev); seen.add(signature(ev)); } }
  out.history.sort((a, b) => String(a.at).localeCompare(String(b.at)) || (a.seq || 0) - (b.seq || 0));
  out.history.forEach((e, i) => { e.seq = i + 1; });
  if (incoming.schedule) {
    const base = out.schedule || structuredClone(window.ACRO_SCHEDULE_SEED || { columns: incoming.schedule.columns, rows: [] });
    for (const c of incoming.schedule.columns) if (!base.columns.includes(c)) base.columns.push(c);
    const rowKey = r => norm(r.EMPRESA) + '|' + norm(r.LINK);
    const index = new Map(base.rows.map((r, i) => [rowKey(r), i]));
    for (const r of incoming.schedule.rows) { const i = index.get(rowKey(r)); if (i === undefined) base.rows.push(r); else base.rows[i] = { ...base.rows[i], ...Object.fromEntries(Object.entries(r).filter(([, v]) => v)) }; }
    out.schedule = base;
  }
  return { state: out, added, updated };
}
