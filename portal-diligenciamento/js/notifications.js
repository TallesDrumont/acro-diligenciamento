/* =====================================================================
 * ACRO | Diligenciamento — Notificações de prazo de entrega (v1.8)
 * ---------------------------------------------------------------------
 * - Central: sino no topo, com os pedidos em aberto que entraram nas
 *   faixas de aviso (CFG.deadlineAlerts.days, hoje 7 e 3 dias).
 * - Aviso do Windows: notificação do navegador, uma vez por pedido em
 *   cada faixa. Cada pessoa ativa no próprio navegador, e o portal
 *   precisa estar aberto em uma aba (pode estar minimizado).
 * - Quem vê o quê: vendedor vê os seus pedidos; administrador e
 *   diligenciamento veem todos.
 * - "Ciente" vale só para quem clicou e para aquela faixa e data: volta
 *   a avisar na faixa seguinte ou se a previsão de entrega mudar.
 * Sempre usa a data de hoje (Brasília), não a data de referência da tela.
 * ===================================================================== */
'use strict';

/* Configuração dos avisos.
 * days: faixas, em dias antes da previsão de entrega.
 * seeAllRoles: papéis do Ecossistema ACRO que veem os pedidos de todos.
 * sellerAliases: 'NOME NO LOGIN': 'VENDEDOR NO PEDIDO', quando diferem. */
CFG.deadlineAlerts = {
  days: [7, 3],
  seeAllRoles: ['admin', 'diligenciamento'],
  sellerAliases: { 'ROMULO SILVA': 'RÔMULO PESTANA' }
};

/** Faixa de aviso do pedido hoje (a menor que se aplica), ou null. */
function alertBand(o, ref = todayISO()) {
  const s = norm(o.status);
  if (['FINALIZADO', 'FATURADO'].includes(s) || s.includes('CANCEL') || !valid(o.due)) return null;
  if (valid(o.end) && o.end <= ref) return null; // já tem data de finalização
  const left = diff(o.due, ref);
  if (left < 0) return null;
  return [...CFG.deadlineAlerts.days].sort((a, b) => a - b).find(d => left <= d) ?? null;
}
const daysLeftText = n => n === 0 ? 'Vence hoje' : n === 1 ? 'Vence amanhã' : `Faltam ${n} dias`;

const Notif = {
  acks: new Set(),
  loaded: false,
  acksFor: '',
  fresh: null,        // cópia mais nova da base, lida com o portal minimizado
  lastSync: 0,
  syncing: false,

  /** Os “Ciente” do usuário atual já foram lidos? */
  get acksReady() { return this.loaded && this.acksFor === this.userKey(); },
  shared() { return Store.backend === 'supabase'; },
  userKey() { return this.shared() ? (Shared.user?.id || '') : 'local'; },
  key(o, band) { return [o.id, o.due, band].join('|'); },

  /** null = sem identificação; '' = vê todos; senão, o nome do vendedor. */
  sellerScope() {
    if (!this.shared()) return '';
    if (!Shared.user || !Shared.profileRole) return null;
    if (CFG.deadlineAlerts.seeAllRoles.includes(Shared.profileRole)) return '';
    const name = norm(Shared.profileName);
    const alias = Object.entries(CFG.deadlineAlerts.sellerAliases).find(([login]) => norm(login) === name);
    return norm(alias ? alias[1] : name);
  },
  myOrders() {
    const scope = this.sellerScope();
    if (scope === null || !Store.state) return [];
    const orders = this.fresh && this.fresh.revision > Store.state.revision ? this.fresh.orders : Store.state.orders;
    return scope ? orders.filter(o => norm(o.seller) === scope) : orders;
  },
  items() {
    const ref = todayISO();
    return this.myOrders().map(o => ({ o, band: alertBand(o, ref) })).filter(x => x.band !== null)
      .map(x => ({ ...x, left: diff(x.o.due, ref), key: this.key(x.o, x.band) }))
      .map(x => ({ ...x, acked: this.acks.has(x.key) }))
      .sort((a, b) => a.left - b.left || String(a.o.client).localeCompare(String(b.o.client), 'pt-BR'));
  },
  overdueCount() {
    const ref = todayISO();
    return this.myOrders().map(o => classify(o, ref)).filter(o => o.open && o.late > 0).length;
  },

  /* ---------- Ciente (gravado na base compartilhada, por usuário) ---------- */
  async loadAcks() {
    const user = this.userKey();
    if (this.acksFor !== user) { this.acks = new Set(); this.loaded = false; this.acksFor = user; }
    if (!user) return;
    if (this.shared()) {
      const rows = await Shared.rpc('dil_ciencias', { p_painel: CFG.panel });
      if (this.userKey() !== user) return;
      this.acks = new Set((rows || []).map(r => [r.pedido_id, r.prazo, r.faixa].join('|')));
    } else {
      this.acks = new Set(this.read('acks', []));
    }
    this.loaded = true;
  },
  async setAck(item, on) {
    if (this.shared()) await Shared.rpc('dil_ciente', { p_painel: CFG.panel, p_pedido: item.o.id, p_prazo: item.o.due, p_faixa: item.band, p_ciente: on });
    if (on) this.acks.add(item.key); else this.acks.delete(item.key);
    if (!this.shared()) this.write('acks', [...this.acks]);
  },

  /* ---------- Preferências deste navegador, por usuário e painel ---------- */
  storageKey(name) { return ['acro.portal.notif', name, CFG.panel, this.userKey()].join('.'); },
  read(name, fallback) { try { return JSON.parse(localStorage.getItem(this.storageKey(name))) ?? fallback; } catch { return fallback; } },
  write(name, value) { try { localStorage.setItem(this.storageKey(name), JSON.stringify(value)); return true; } catch { return false; } },

  /* ---------- Aviso do Windows ---------- */
  supported() { return 'Notification' in window && window.isSecureContext; },
  windowsOn() { return this.supported() && Notification.permission === 'granted' && this.read('windows', false) === true; },
  show(title, body, tag, onclick) {
    try {
      const n = new Notification(title, { body, tag, icon: new URL('assets/favicon.svg', location.href).href, lang: 'pt-BR' });
      n.onclick = () => { window.focus(); n.close(); onclick?.(); };
      return true;
    } catch { return false; }
  },
  fireWindows() {
    if (!this.acksReady || !this.windowsOn()) return;
    const items = this.items(), sent = new Set(this.read('sent', []));
    const news = items.filter(x => !x.acked && !sent.has(x.key));
    if (!news.length) return;
    // Marca antes de mostrar: outra aba aberta não repete o aviso. Guarda só o que ainda está em alguma faixa.
    const live = new Set(items.map(x => x.key));
    if (!this.write('sent', [...new Set([...[...sent].filter(k => live.has(k)), ...news.map(x => x.key)])])) return;
    const line = x => `PV ${x.o.pv || 's/ nº'} · ${x.o.client || 'Sem cliente'}`;
    const one = news.length === 1;
    const title = one ? `${daysLeftText(news[0].left)}: PV ${news[0].o.pv || 's/ nº'}` : `${news.length} pedidos perto da entrega`;
    const body = one ? `${news[0].o.client || 'Sem cliente'}\nEntrega prevista: ${date(news[0].o.due)}`
      : news.slice(0, 3).map(x => `${line(x)} (${daysLeftText(x.left).toLowerCase()})`).join('\n') + (news.length > 3 ? `\ne mais ${news.length - 3}` : '');
    // Não interrompe uma edição ou janela já aberta: nesse caso o clique só traz o portal para a frente.
    this.show(title, body, 'acro-prazo-' + CFG.panel + '-' + Date.now(), () => { if (!document.querySelector('dialog[open]')) openNotifications(); });
  },

  /* ---------- Atualização ---------- */
  refresh() {
    const bell = $('notifBell');
    const n = this.acksReady ? this.items().filter(x => !x.acked).length : 0;
    $('notifCount').textContent = n > 99 ? '99+' : n;
    $('notifCount').hidden = !n;
    const text = n ? `Notificações: ${n} ${n === 1 ? 'pedido perto' : 'pedidos perto'} da entrega` : 'Notificações de entrega';
    bell.setAttribute('aria-label', text); bell.title = text;
    this.fireWindows();
  },
  /** Relê os "Ciente" e, com o portal minimizado, confere se a base mudou. */
  async sync() {
    if (this.syncing || Store.needsLogin || !Store.state) return;
    this.syncing = true; this.lastSync = Date.now();
    try {
      if (this.shared() && document.hidden) {
        const known = Math.max(Store.state.revision, this.fresh?.revision || 0);
        const r = await Shared.rpc('dil_revisao', { p_painel: CFG.panel });
        if (Number(r?.revisao) > known) {
          const full = await Shared.rpc('dil_carregar', { p_painel: CFG.panel });
          if (full?.estado) this.fresh = { revision: Number(full.revisao), orders: Store.sanitize(full.estado).orders };
        }
      }
      await this.loadAcks();
      this.refresh();
    } catch { /* sem conexão: tenta de novo na próxima verificação */ }
    finally { this.syncing = false; }
  },
  start() {
    $('notifBell').hidden = false;
    this.sync();
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this.acksReady || Date.now() - this.lastSync > 5 * 60000) this.sync(); else this.refresh();
    }, 60000);
  }
};

/* ---------- Central de notificações ---------- */
function windowsAlertMarkup() {
  const box = (text, actions = '') => `<section class="notif-windows"><div><h3>Aviso do Windows</h3><p>${text}</p></div><div class="notif-windows-actions">${actions}</div></section>`;
  if (!Notif.supported()) return box('Este navegador não permite avisos do Windows. Use o Chrome ou o Edge no computador.');
  if (Notification.permission === 'denied') return box('Bloqueado neste navegador. Clique no ícone à esquerda do endereço do site, permita <strong>Notificações</strong> e recarregue a página.');
  if (Notif.windowsOn()) return box('Ativado neste navegador. Mantenha o portal aberto em uma aba; ele pode ficar minimizado.', '<button class="quiet" id="notifTest" type="button">Testar aviso</button><button class="quiet" id="notifOff" type="button">Desativar</button>');
  return box('Receba o aviso no canto da tela, mesmo com o portal minimizado.', '<button class="primary-button" id="notifOn" type="button">Ativar aviso do Windows</button>');
}

function notificationCard(x) {
  return `<article class="milestone-item ${x.band === Math.min(...CFG.deadlineAlerts.days) ? 'late' : 'pending'}"><div>
    <h4>${esc(daysLeftText(x.left))} · ${esc(date(x.o.due))}</h4>
    <p>PV ${esc(x.o.pv || 'Não informado')} · ${esc(x.o.client || 'Sem cliente')}</p>
    <p>${esc(x.o.seller || 'Sem vendedor')} · ${esc(x.o.status || 'Sem status')}</p></div>
    <div class="notif-actions"><button class="quiet" data-notif-open="${esc(x.o.id)}" type="button">Ver pedido</button><button class="${x.acked ? 'quiet' : 'primary-button'}" data-notif-ack="${esc(x.key)}" type="button">${x.acked ? 'Desfazer ciente' : 'Ciente'}</button></div></article>`;
}

function renderNotifications(error = '') {
  const items = Notif.items(), pending = items.filter(x => !x.acked), acked = items.filter(x => x.acked);
  const days = [...CFG.deadlineAlerts.days].sort((a, b) => a - b), scope = Notif.sellerScope(), late = Notif.overdueCount();
  const groups = days.map((d, i) => [i ? `Faltam de ${days[i - 1] + 1} a ${d} dias` : `Faltam até ${d} dias`, pending.filter(x => x.band === d)]).filter(g => g[1].length);
  const intro = scope === null ? 'Não foi possível identificar o seu usuário. Clique em “Atualizar pedidos”.'
    : scope ? `Seus pedidos em aberto com entrega nos próximos ${days.at(-1)} dias.` : `Pedidos em aberto de todos os vendedores com entrega nos próximos ${days.at(-1)} dias.`;
  $('genericBody').innerHTML = `<p>${esc(intro)}</p>
    ${error ? `<p class="new-order-error" role="alert">${esc(error)}</p>` : ''}
    ${windowsAlertMarkup()}
    ${groups.map(([title, rows]) => `<section class="milestone-group"><h3>${esc(title)} <span>${rows.length}</span></h3>${rows.map(notificationCard).join('')}</section>`).join('') || (scope === null ? '' : `<div class="empty">${acked.length ? 'Você já deu ciente em todos os avisos.' : 'Nenhum pedido perto da entrega.'}</div>`)}
    ${acked.length ? `<details class="notif-acked"><summary>Com ciente (${acked.length})</summary>${acked.map(notificationCard).join('')}</details>` : ''}
    ${late ? `<div class="notif-late"><span><strong>${late}</strong> ${late === 1 ? 'pedido já está' : 'pedidos já estão'} em atraso e não ${late === 1 ? 'entra' : 'entram'} nestes avisos.</span><button class="quiet" id="notifLate" type="button">Ver em atraso</button></div>` : ''}
    <p class="hint">O “Ciente” vale só para você. O pedido volta a avisar na faixa seguinte ou se a previsão de entrega mudar.</p>`;

  const body = $('genericBody');
  body.querySelectorAll('[data-notif-open]').forEach(b => { b.onclick = () => { closeDialog(); showDetail(b.dataset.notifOpen); }; });
  body.querySelectorAll('[data-notif-ack]').forEach(b => {
    b.onclick = async () => {
      const item = items.find(x => x.key === b.dataset.notifAck), open = !!body.querySelector('.notif-acked')?.open;
      b.disabled = true;
      let message = '';
      try { await Notif.setAck(item, !item.acked); } catch (e) { message = e.message; }
      Notif.refresh();
      if (!$('genericDialog').open || !body.querySelector('.notif-windows')) return;
      renderNotifications(message);
      const details = body.querySelector('.notif-acked'); if (details) details.open = open;
    };
  });
  if ($('notifLate')) $('notifLate').onclick = () => {
    closeDialog(); $('reset').onclick(); $('asof').value = todayISO(); $('state').value = 'Em atraso';
    if (scope) $('seller').value = [...$('seller').options].find(o => norm(o.value) === scope)?.value || '';
    setTab('orders');
  };
  if ($('notifOn')) $('notifOn').onclick = async () => {
    const answer = await Notification.requestPermission();
    if (answer === 'granted') { Notif.write('windows', true); Notif.refresh(); }
    renderNotifications(answer === 'default' ? 'O navegador não recebeu a autorização. Clique em “Ativar” de novo e escolha Permitir.' : '');
  };
  if ($('notifOff')) $('notifOff').onclick = () => { Notif.write('windows', false); renderNotifications(); };
  if ($('notifTest')) $('notifTest').onclick = () => {
    if (!Notif.show('Aviso de teste', 'Os avisos de entrega do Diligenciamento vão aparecer aqui.', 'acro-teste-' + Date.now())) renderNotifications('O navegador não conseguiu mostrar o aviso.');
  };
}

async function openNotifications() {
  openDialog('Notificações de entrega', '', { wide: true });
  renderNotifications(Notif.acksReady ? '' : 'Ainda não foi possível ler os seus “Ciente”. A lista pode mostrar pedidos já marcados.');
}
