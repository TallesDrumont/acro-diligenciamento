/* =====================================================================
 * ACRO | Diligenciamento — Relatórios
 * ---------------------------------------------------------------------
 * 1) Relatório Excel completo (várias abas), gerado no navegador.
 * 2) Dashboard gerencial para impressão ou "Salvar como PDF".
 * ===================================================================== */
'use strict';

const REPORT_HEADERS = {
  status: 'Situação original', start: 'Data de início', due: 'Previsão de entrega', client: 'Cliente', pv: 'Pedido de venda (PV)', po: 'Pedido de compra do cliente (PO)', nf: 'Nota fiscal', base: 'Base', seller: 'Vendedor',
  oc: 'Ordem de compra (OC)', supplier: 'Fornecedor', ocStart: 'Abertura da ordem de compra', ocDue: 'Previsão de entrega da compra', ocEnd: 'Entrega da compra',
  os: 'Ordem de transferência (OS)', osStart: 'Abertura da transferência', osDue: 'Previsão de chegada da transferência', osEnd: 'Recebimento da transferência',
  freight: 'Frete da compra', freightDate: 'Data do frete', carrier: 'Transportadora', end: 'Data de finalização', refused: 'Nota fiscal ou material recusado',
  delaySource: 'Tempo de atraso', ontimeSource: 'Entrega no prazo', reason: 'Motivo do atraso', delayCategory: 'ATRASO', transferDelaySource: 'Dias de atraso da transferência', purchaseDelaySource: 'Dias de atraso da compra',
  id: 'Identificador do registro', row: 'Linha na origem', origin: 'Origem do cadastro', createdAt: 'Criado em', updatedAt: 'Atualizado em', orderType: 'Tipo do pedido', notes: 'Observações', originalDue: 'Promessa original',
  virtualTransfer: 'Transferência virtual', virtualOs: 'OS da transferência virtual', virtualOsStart: 'Início da transferência virtual', virtualOsDue: 'Previsão da transferência virtual', virtualOsEnd: 'Recebimento da transferência virtual',
  returnInvoice: 'Nota fiscal de retorno', returnInvoiceNumber: 'Número da nota fiscal de retorno', serviceType: 'Tipo de serviço', inspectionDue: 'Previsão de inspeção', inspectionEnd: 'Fim da inspeção', approvalDue: 'Previsão de aprovação do cliente', clientApproval: 'Aprovação do cliente'
};
const reportLabel = k => REPORT_HEADERS[k] || String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());

function reportSheet(XLSX, workbook, name, headers, rows) {
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  if (headers.length) {
    sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, rows.length), c: headers.length - 1 } }) };
    sheet['!cols'] = headers.map((h, i) => ({ wch: Math.min(40, Math.max(14, h.length, ...rows.slice(0, 100).map(r => String(r[i] ?? '').length))) }));
  }
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

async function exportExcelReport() {
  const button = $('exportExcelReport');
  button.disabled = true; button.textContent = 'Preparando relatório…';
  try {
    const XLSX = await loadXLSX();
    const generated = new Date(), reference = $('asof').value || todayISO(), s = Store.state;
    if (!s.orders.length && !s.trash.length) { alert('Não há registros operacionais disponíveis para incluir no relatório.'); return; }
    const wb = XLSX.utils.book_new();
    const keys = [...CFG.columns.map(c => c.key), ...ORDER_KEYS.filter(k => !CFG.columns.some(c => c.key === k)), 'id', 'origin', 'row', 'createdAt', 'updatedAt'];
    reportSheet(XLSX, wb, 'Pedidos', [...keys.map(reportLabel), 'Situação calculada', 'Etapa atual', 'Dias em atraso na data de referência', 'Dias até a previsão', 'Pontos de atenção'],
      s.orders.map(o => { const r = classify(o, reference); return [...keys.map(k => o[k] ?? ''), r.state, r.stage, r.late, r.remaining ?? '', r.issues.join('; ')]; }));
    const services = serviceRows(s.orders);
    reportSheet(XLSX, wb, 'Serviços', ['PV', 'Cliente', 'Tipo de serviço', 'Início', 'Previsão de inspeção', 'Fim da inspeção', 'Previsão de aprovação', 'Aprovação do cliente', 'Tipo atual'], services.map(x => [x.pv, x.client, x.type, x.start, x.due, x.end, x.approvalDue, x.approval, x.orderType]));
    const byId = new Map([...s.orders, ...s.trash].map(o => [o.id, o]));
    reportSheet(XLSX, wb, 'Transferências', ['Identificador do pedido', 'PV', 'Cliente', 'OS de origem', 'Recebimento da OS', 'Decisão', 'Nº Virtual', 'Situação Virtual', 'Abertura', 'Previsão', 'Conclusão', 'Observações', 'Atualizado em'],
      Object.entries(s.transferFlows).map(([id, f]) => { const o = byId.get(id) || {}, v = f.virtual || {}; return [id, o.pv || '', o.client || '', f.source?.number || '', f.source?.received || '', f.decision || '', v.number || '', v.status || '', v.start || '', v.due || '', v.end || '', v.notes || '', f.updatedAt || '']; }));
    const sched = scheduleData();
    reportSheet(XLSX, wb, 'Agendamento', sched.columns, sched.rows.map(r => sched.columns.map(c => r[c] || '')));
    reportSheet(XLSX, wb, 'Histórico', ['Nº', 'Identificador do pedido', 'PV', 'Cliente', 'Tipo de alteração', 'Campos alterados (antes → depois)', 'Responsável', 'Data e hora'],
      s.history.map(e => { const o = byId.get(e.orderId) || {}; return [e.seq, e.orderId || '', o.pv || '', o.client || '', KIND_LABELS[e.kind] || e.kind, Object.entries(e.changes || {}).map(([k, v]) => `${label(k)}: ${v.before || '∅'} → ${v.after || '∅'}`).join(' | '), e.actor || '', stamp(e.at)]; }));
    reportSheet(XLSX, wb, 'Registros excluídos', ['Identificador do pedido', 'PV', 'Cliente', 'Data de exclusão', 'Excluído por'], s.trash.map(o => [o.id, o.pv || '', o.client || '', stamp(o.deletedAt), o.deletedBy || '']));
    reportSheet(XLSX, wb, 'Relatório', ['Informação', 'Valor'], [['Gerado em', generated.toLocaleString('pt-BR')], ['Origem', Store.backend === 'supabase' ? 'Base compartilhada do Ecossistema ACRO (revisão ' + s.revision + ')' : Store.mode === 'cloud' ? 'Base sincronizada (Google Drive)' : 'Base deste navegador'], ['Pedidos ativos', s.orders.length], ['Serviços', services.length], ['Transferências virtuais', Object.keys(s.transferFlows).length], ['Linhas de agendamento', sched.rows.length], ['Eventos no histórico', s.history.length], ['Registros excluídos', s.trash.length], ['Data de referência dos indicadores', date(reference)], ['Filtros da tela', 'Nenhum; o relatório inclui todos os registros'], ['Credenciais', 'Não armazenadas nem exportadas']]);
    XLSX.writeFile(wb, `ACRO-relatorio-completo-${generated.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}.xlsx`);
  } catch (error) {
    alert('Não foi possível gerar o relatório completo. ' + (error?.message || 'Verifique a conexão e tente novamente.'));
  } finally { button.disabled = false; button.textContent = 'Baixar relatório Excel'; }
}

/* ---------- Dashboard gerencial ---------- */
let managementSelection = { base: '', type: '' };

function managementMetrics(rows) {
  const open = rows.filter(o => o.open), done = rows.filter(o => o.done), late = open.filter(o => o.late > 0);
  const eligible = done.filter(o => valid(o.end) && valid(o.due)), onTime = eligible.filter(o => o.end <= o.due);
  const lead = done.filter(o => valid(o.start) && valid(o.end) && o.end >= o.start).map(o => diff(o.end, o.start));
  return { open, done, late, eligible, onTime, lead, justified: late.filter(hasReason) };
}
function managementBars(values, total) {
  const max = Math.max(1, ...values.map(v => v[1]));
  return values.map(([l, n]) => `<div class="mg-bar"><span>${esc(l)}</span><div><i style="width:${n / max * 100}%"></i></div><b>${n}</b><small>${total ? Math.round(n / total * 100) : 0}%</small></div>`).join('');
}
function managementRank(rows, key) {
  const map = new Map();
  for (const o of rows) { const l = o[key] || 'Não informado'; if (!map.has(l)) map.set(l, []); map.get(l).push(o); }
  const groups = [...map].map(([l, items]) => ({ l, total: items.length, open: items.filter(o => o.open).length, late: items.filter(o => o.open && o.late > 0).length })).sort((a, b) => b.late - a.late || b.open - a.open || a.l.localeCompare(b.l));
  return `<table><thead><tr><th>${key === 'client' ? 'Cliente' : 'Vendedor'}</th><th>Registros</th><th>Abertos</th><th>Atrasados</th><th>% dos abertos</th></tr></thead><tbody>${groups.slice(0, 8).map(g => `<tr><td>${esc(g.l)}</td><td>${g.total}</td><td>${g.open}</td><td>${g.late}</td><td>${g.open ? Math.round(g.late / g.open * 100) + '%' : '—'}</td></tr>`).join('') || '<tr><td colspan="5">Sem registros nesta seleção.</td></tr>'}</tbody></table><p class="mg-note">${Math.min(groups.length, 8)} de ${groups.length} grupos · ordenados por volume em atraso. Comparação de carteira, sem atribuir responsabilidade pelo atraso.</p>`;
}
function managementTimeline(rows, ref) {
  const anchor = new Date(ref + 'T12:00:00Z');
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - 5 + i, 1)), key = d.toISOString().slice(0, 7);
    return { label: d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }), starts: rows.filter(o => valid(o.start) && o.start <= ref && o.start.startsWith(key)).length, ends: rows.filter(o => o.done && valid(o.end) && o.end <= ref && o.end.startsWith(key)).length };
  });
  const max = Math.max(1, ...months.flatMap(m => [m.starts, m.ends])), y = n => 180 - n / max * 145;
  return `<div class="mg-legend"><span><i style="background:#c5d92f"></i>Inícios cadastrados</span><span><i style="background:#2bb38f"></i>Conclusões cadastradas</span></div>
  <svg class="mg-timeline" viewBox="0 0 600 222" role="img" aria-label="Inícios e conclusões por mês"><title>Inícios e conclusões por mês</title>
  ${[0, 1, 2, 3].map(i => { const v = Math.ceil(max * i / 3); return `<line x1="35" y1="${y(v)}" x2="580" y2="${y(v)}" class="grid"/><text x="25" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }).join('')}
  ${months.map((m, i) => `<rect x="${53 + i * 88}" y="${y(m.starts)}" width="43" height="${180 - y(m.starts)}" rx="4" fill="#c5d92f"><title>${esc(m.label)}: ${m.starts} inícios</title></rect><text x="${74 + i * 88}" y="${y(m.starts) - 8}" text-anchor="middle">${m.starts}</text><text x="${74 + i * 88}" y="210" text-anchor="middle">${esc(m.label)}</text>`).join('')}
  <polyline points="${months.map((m, i) => `${74 + i * 88},${y(m.ends)}`).join(' ')}" fill="none" stroke="#2bb38f" stroke-width="3"/>
  ${months.map((m, i) => `<circle cx="${74 + i * 88}" cy="${y(m.ends)}" r="4" fill="#2bb38f"><title>${esc(m.label)}: ${m.ends} conclusões</title></circle>`).join('')}</svg>
  <details class="mg-chart-data"><summary>Ver números do gráfico</summary><table><thead><tr><th>Mês</th><th>Inícios</th><th>Conclusões</th></tr></thead><tbody>${months.map(m => `<tr><td>${esc(m.label)}</td><td>${m.starts}</td><td>${m.ends}</td></tr>`).join('')}</tbody></table></details>`;
}

function generateManagement() {
  update();
  const ref = $('asof').value;
  const rows = App.filtered.filter(o => (!managementSelection.base || o.base === managementSelection.base) && (!managementSelection.type || o.orderType === managementSelection.type));
  const m = managementMetrics(rows);
  const pct = (n, d) => d ? (n / d * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—';
  const avg = m.lead.length ? (m.lead.reduce((a, b) => a + b, 0) / m.lead.length).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' dias' : '—';
  const cards = [['Carteira aberta', m.open.length, `${rows.length} pedidos na seleção`], ['Pedidos em atraso', m.late.length, `${pct(m.late.length, m.open.length)} dos abertos`], ['Conclusões no prazo', pct(m.onTime.length, m.eligible.length), `${m.onTime.length} de ${m.eligible.length} com datas válidas`], ['Concluídos', m.done.length, 'Conforme status cadastrado']];
  const filters = ['base', 'seller', 'client', 'state'].filter(k => $(k).value).map(k => ({ base: 'Base', seller: 'Vendedor', client: 'Cliente', state: 'Situação' }[k]) + ': ' + $(k).value);
  if ($('search').value) filters.push('Busca: ' + $('search').value);
  if (App.onlyMissingReasons) filters.push('Somente atrasos sem justificativa');
  const stages = STAGES.map(s => [s, m.open.filter(o => o.stage === s).length]);
  const soon = m.open.filter(o => o.remaining !== null && o.remaining >= 0 && o.remaining <= 7), noDue = m.open.filter(o => !valid(o.due));
  const dist = [['Abertos em atraso', m.late.length, '#e05b67'], ['Demais abertos', m.open.length - m.late.length, '#c5d92f'], ['Concluídos', m.done.length, '#2bb38f'], ['Cancelados', rows.filter(o => o.cancel).length, '#9aa7a2']];
  let offset = 0;
  const stops = dist.map(([, n, c]) => { const from = offset; offset += rows.length ? n / rows.length * 100 : 0; return `${c} ${from}% ${offset}%`; }).join(',');
  const priority = [...m.open].sort((a, b) => b.late - a.late || (a.due || '9999').localeCompare(b.due || '9999'));
  const bases = [...new Set(App.filtered.map(o => o.base).filter(Boolean))].sort();
  $('managementBody').innerHTML = `<article class="mg-report">
    <div class="mg-board">
      <header class="mg-brand-card"><div class="mg-kicker">DASHBOARD</div><h1>Controle de diligenciamento</h1><p>Referência<br><strong>${date(ref)}</strong></p><small>Atualizado ao gerar o painel</small></header>
      <section class="mg-kpis">${cards.map(([l, v, n], i) => `<article class="mg-kpi mg-tone-${i}"><span>${l}</span><strong>${v}</strong><small>${n}</small></article>`).join('')}</section>
      <section class="mg-panel mg-trend"><h2>Entradas e conclusões por mês</h2><p>Últimos seis meses até a referência · contagens pelas datas do cadastro</p>${managementTimeline(rows, ref)}<p class="mg-note">Não representa a carteira existente em cada mês. Datas ausentes e posteriores à referência não entram no gráfico.</p></section>
      <section class="mg-panel mg-distribution"><h2>Distribuição da carteira</h2><div class="mg-donut" style="background:${rows.length ? `conic-gradient(${stops})` : '#dfe7e2'}" role="img" aria-label="${esc(dist.map(([l, n]) => l + ': ' + n).join('; '))}"><div><strong>${rows.length}</strong><span>pedidos</span></div></div><div class="mg-distribution-legend">${dist.map(([l, n, c]) => `<div><i style="background:${c}"></i><span>${l}</span><b>${n}</b><small>${pct(n, rows.length)}</small></div>`).join('')}</div></section>
      <section class="mg-panel mg-stages"><h2>Carteira aberta por etapa</h2><p>Distribuição dos ${m.open.length} pedidos em acompanhamento</p>${managementBars(stages, m.open.length)}<div class="mg-secondary"><div><span>Ciclo médio concluído</span><b>${avg}</b><small>${m.lead.length} registros com início e fim</small></div><div><span>Atrasos justificados</span><b>${pct(m.justified.length, m.late.length)}</b><small>${m.justified.length} de ${m.late.length} atrasados</small></div></div></section>
      <section class="mg-panel mg-filters"><h2>Filtros da análise</h2><div class="mg-filter-row"><label>Base<select id="mgBase"><option value="">Todas</option>${bases.map(v => `<option ${v === managementSelection.base ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label><label>Tipo de pedido<select id="mgType"><option value="">Todos</option>${['PRODUTO', 'SERVIÇO'].map(v => `<option ${v === managementSelection.type ? 'selected' : ''}>${v}</option>`).join('')}</select></label><button class="quiet" id="mgClear" type="button">Limpar</button></div><p>${esc(filters.join(' · ') || 'Toda a carteira do painel principal')}</p><small>Filtros adicionais respeitam a seleção do painel principal.</small></section>
      <section class="mg-panel mg-detail"><h2>Detalhamento de prioridades</h2><p>${priority.length} pedidos abertos · maior atraso primeiro</p><div class="mg-priority-table"><table><thead><tr><th>Pedido / cliente</th><th>Etapa</th><th>Previsão</th><th>Situação</th></tr></thead><tbody>${priority.map(o => `<tr><td><button class="mg-order-link" data-mg-order="${esc(o.id)}" type="button">${esc(o.pv || 'Sem PV')}</button><small>${esc(o.client || 'Sem cliente')}</small></td><td>${esc(o.stage)}</td><td>${esc(date(o.due))}</td><td><span class="mg-status ${o.late ? 'is-late' : ''}">${o.late ? o.late + ' dias em atraso' : !valid(o.due) ? 'Sem prazo' : 'No prazo'}</span><small>${esc(o.late ? (o.reason || 'Sem justificativa') : o.status || 'Sem status')}</small></td></tr>`).join('') || '<tr><td colspan="4">Nenhum pedido aberto nesta seleção.</td></tr>'}</tbody></table></div><p class="mg-note">Clique no PV para abrir o pedido.</p></section>
    </div>
    <section class="mg-priorities"><span><b>${m.late.length - m.justified.length}</b> atrasos sem justificativa</span><span><b>${soon.length}</b> vencem em até 7 dias</span><span><b>${noDue.length}</b> abertos sem prazo</span><span><b>${rows.filter(o => o.state === 'Revisar').length}</b> situações a revisar</span></section>
    ${!rows.length ? '<p class="mg-empty">Nenhum pedido atende aos filtros selecionados.</p>' : ''}
    <details class="mg-more" open><summary>Análise por cliente e vendedor</summary><div class="mg-rank-grid"><section class="mg-panel"><h2>Carteira por cliente</h2>${managementRank(rows, 'client')}</section><section class="mg-panel"><h2>Carteira por vendedor</h2>${managementRank(rows, 'seller')}</section></div></details>
    <details class="mg-method"><summary>Critérios dos indicadores</summary><p>Unidade: registro de pedido. Concluídos: FINALIZADO ou FATURADO; não comprovam entrega física. Cancelados não compõem a carteira aberta. Casos a revisar permanecem abertos. PVs repetidos são mantidos.</p><p>Conclusão no prazo: data final até a previsão atual, apenas com as duas datas válidas. Ciclo médio: dias entre início e fim, excluindo datas ausentes ou invertidas. Atraso: dias corridos entre previsão e referência.</p><p>Este painel não mede produtividade individual nem metas. Os dados refletem a base carregada no momento da geração.</p></details>
    <footer class="mg-footer">ACRO · ${esc(CFG.unitName)} <span>Gerado em ${esc(new Date().toLocaleString('pt-BR'))}</span></footer></article>`;
  $('mgBase').onchange = e => { managementSelection.base = e.target.value; generateManagement(); };
  $('mgType').onchange = e => { managementSelection.type = e.target.value; generateManagement(); };
  $('mgClear').onclick = () => { managementSelection = { base: '', type: '' }; generateManagement(); };
  document.querySelectorAll('[data-mg-order]').forEach(b => { b.onclick = () => { $('managementDialog').close(); showDetail(b.dataset.mgOrder); }; });
  if (!$('managementDialog').open) $('managementDialog').showModal();
  $('managementDialog').scrollTop = 0;
}
