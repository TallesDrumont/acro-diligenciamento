/* =====================================================================
 * ACRO | Diligenciamento — Base compartilhada (Supabase do Ecossistema ACRO)
 * ---------------------------------------------------------------------
 * Quando CFG.supabase está preenchido, a base do painel fica no Supabase
 * do Ecossistema ACRO (tabelas diligenciamento_*, veja supabase/
 * diligenciamento.sql) e todos os computadores veem a mesma base.
 * - Entrada com o MESMO e-mail e código do Ecossistema ACRO. Como os dois
 *   portais ficam no mesmo endereço (tallesdrumont.github.io), quem já
 *   entrou no Ecossistema entra aqui sem digitar de novo.
 * - Só quem tem a área "diligenciamento" no perfil lê ou grava (o banco
 *   confere a cada chamada).
 * - Cada gravação confere a revisão: se outra pessoa gravou antes, nada é
 *   perdido e o portal pede para atualizar.
 * - O nome do usuário conectado vai para o histórico de alterações.
 * ===================================================================== */
'use strict';

const SHARED_CACHE_KEY = 'acro.portal.shared.' + CFG.panel.toLowerCase() + '.v1';

const Shared = {
  client: null,
  user: null,
  profileName: '',
  profileRole: '',

  enabled() { return !!(CFG.supabase && CFG.supabase.url && CFG.supabase.key); },

  /** Carrega a biblioteca supabase-js (cópia local; se falhar, CDN). */
  async createClientFn() {
    if (window.__acroCreateClient) return window.__acroCreateClient;
    const sources = ['assets/vendor/sb.min.js', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm'];
    for (const src of sources) {
      try {
        const mod = await import(new URL(src, location.href).href);
        if (typeof mod.createClient === 'function') return (window.__acroCreateClient = mod.createClient);
      } catch { /* tenta a próxima fonte */ }
    }
    throw Object.assign(Error('Não foi possível carregar o acesso à base compartilhada. Verifique a conexão com a internet.'), { network: true });
  },

  async init() {
    if (this.client) return this.client;
    const createClient = await this.createClientFn();
    // Mesmas opções do Ecossistema ACRO: a sessão é compartilhada entre os dois portais.
    this.client = createClient(CFG.supabase.url, CFG.supabase.key, { auth: { persistSession: true, autoRefreshToken: true } });
    return this.client;
  },

  /** Traduz erros do Supabase para mensagens claras; marca os de login e de rede. */
  translate(error) {
    const text = String(error?.message || error || '');
    if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(text) || error?.name === 'AuthRetryableFetchError' || error?.status === 0)
      return Object.assign(Error('Sem conexão com a base compartilhada. Verifique a internet.'), { network: true });
    if (/JWT|session|not authenticated|Entre com o e-mail|refresh token/i.test(text) || error?.code === '28000' || error?.status === 401 && !/permission denied/i.test(text))
      return Object.assign(Error('Sua sessão expirou. Entre novamente com o e-mail e o código do Ecossistema ACRO.'), { auth: true });
    if (/não tem acesso ao Diligenciamento/i.test(text)) return Object.assign(Error(text), { forbidden: true });
    if (/permission denied|row-level security/i.test(text) || error?.code === '42501')
      return Object.assign(Error('Seu perfil não tem permissão para esta ação. Fale com o administrador.'), { forbidden: true });
    return Error(text || 'Erro desconhecido na base compartilhada.');
  },

  async hasSession() {
    const sb = await this.init();
    const { data } = await sb.auth.getSession();
    return !!data?.session;
  },

  /** Confere o perfil do Ecossistema ACRO (ativo e com a área Diligenciamento). */
  async loadProfile() {
    const sb = await this.init();
    const { data: userData, error: userError } = await sb.auth.getUser();
    if (userError) { const e = this.translate(userError); throw e.network ? e : Object.assign(Error('Sua sessão expirou. Entre novamente com o e-mail e o código do Ecossistema ACRO.'), { auth: true }); }
    if (!userData?.user) throw Object.assign(Error('Sua sessão expirou. Entre novamente com o e-mail e o código do Ecossistema ACRO.'), { auth: true });
    const user = userData.user;
    const { data, error } = await sb.from('perfis').select('nome, ativo, papel, acessos').eq('id', user.id).maybeSingle();
    if (error) throw this.translate(error);
    if (!data) throw Object.assign(Error('Seu usuário ainda não tem perfil no Ecossistema ACRO. Fale com o administrador.'), { forbidden: true });
    if (!data.ativo) { await sb.auth.signOut(); throw Object.assign(Error('Seu acesso está desativado. Fale com o administrador.'), { auth: true }); }
    if (!(data.acessos || []).includes('diligenciamento') && data.papel !== 'admin')
      throw Object.assign(Error('Seu perfil não tem a área Diligenciamento liberada. Fale com o administrador do Ecossistema ACRO.'), { forbidden: true });
    this.user = user;
    this.profileName = data.nome || user.email;
    this.profileRole = data.papel || '';
    return data;
  },

  async signIn(email, code) {
    const sb = await this.init();
    const { error } = await sb.auth.signInWithPassword({ email: String(email || '').trim().toLowerCase(), password: String(code || '') });
    if (error) throw Error(/invalid/i.test(error.message) ? 'E-mail ou código incorretos.' : this.translate(error).message);
    await this.loadProfile();
  },

  async signOut() {
    try { localStorage.removeItem(SHARED_CACHE_KEY); } catch { /* sem armazenamento */ }
    this.user = null; this.profileName = ''; this.profileRole = '';
    try { const sb = await this.init(); await sb.auth.signOut(); } catch { /* sessão já encerrada */ }
  },

  async rpc(fn, args) {
    const sb = await this.init();
    let result;
    try { result = await sb.rpc(fn, args); }
    catch (error) { throw this.translate(error); }
    if (result.error) throw this.translate({ ...result.error, status: result.status });
    return result.data;
  },

  /** Registro de acesso no Ecossistema ACRO (tabela acessos_log), sem bloquear o portal. */
  logAccess() {
    if (!this.user || !this.client) return;
    this.client.from('acessos_log').insert({ usuario: this.user.id, nome: this.profileName, area: 'diligenciamento' }).then(() => {}, () => {});
  },

  readCache() {
    try { const raw = localStorage.getItem(SHARED_CACHE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  },
  writeCache(state) {
    try { localStorage.setItem(SHARED_CACHE_KEY, JSON.stringify(state)); } catch { /* cópia local é opcional */ }
  }
};

/* ---------- Tela de entrada (mesmo e-mail e código do Ecossistema ACRO) ---------- */
function showLogin(message = '') {
  const d = $('loginDialog');
  $('loginError').textContent = message;
  $('loginError').hidden = !message;
  $('loginPanel').textContent = CFG.panelLabel;
  if (!d.open) d.showModal();
  setTimeout(() => (($('loginEmail').value ? $('loginCode') : $('loginEmail')).focus()), 50);
}

function bindLogin() {
  const d = $('loginDialog');
  d.addEventListener('cancel', e => e.preventDefault()); // não fecha com Esc: a base exige entrada
  try { // último e-mail usado neste portal (só se for um e-mail válido)
    const last = localStorage.getItem('acro.portal.last-email') || '';
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(last)) $('loginEmail').value = last;
  } catch { /* sem armazenamento */ }
  $('loginForm').onsubmit = async e => {
    e.preventDefault();
    const button = $('loginSubmit');
    button.disabled = true; button.textContent = 'Entrando…';
    $('loginError').hidden = true;
    try {
      const email = $('loginEmail').value;
      await Shared.signIn(email, $('loginCode').value);
      try { localStorage.setItem('acro.portal.last-email', email.trim().toLowerCase()); } catch { /* opcional */ }
      $('loginCode').value = '';
      await Store.load();
      if (Store.needsLogin) { showLogin(Store.loginError || 'Não foi possível entrar.'); return; }
      d.close();
      afterSharedLoad();
    } catch (error) {
      $('loginError').textContent = error.message; $('loginError').hidden = false;
    } finally { button.disabled = false; button.textContent = 'Entrar'; }
  };
}

/** Depois de carregar a base compartilhada: rótulos, acesso e envio da base local. */
async function afterSharedLoad() {
  $('operatorLabel').textContent = CFG.operator + ' · ' + Shared.profileName;
  refreshActorLabel();
  afterDataChange();
  Store.startWatch();
  Notif.start();
  if (Store.offline) { notice('Base compartilhada indisponível: ' + (Store.lastError || '') + ' Exibindo a última cópia deste navegador; alterações ficam bloqueadas até reconectar.', 'error'); return; }
  if (!afterSharedLoad.logged) { Shared.logAccess(); afterSharedLoad.logged = true; }
  await offerLocalMigration();
}

/** Base compartilhada vazia e este navegador com pedidos salvos localmente: oferece o envio. */
async function offerLocalMigration() {
  if (Store.state.revision > 0 || Store.state.orders.length) return;
  const local = Store.readLocal();
  if (!local.orders.length && !local.trash.length) {
    notice(`A base compartilhada do ${CFG.panelLabel} está vazia. Abra “⚙ Dados e sincronização” e importe o relatório completo do portal antigo.`);
    return;
  }
  const when = local.updatedAt ? ` (última gravação neste navegador: ${stamp(local.updatedAt)})` : '';
  if (!confirm(`A base compartilhada do ${CFG.panelLabel} ainda está vazia.\n\nEste navegador tem ${local.orders.length} pedidos, ${local.history.length} eventos de histórico e ${local.trash.length} pedidos excluídos salvos só nele${when}.\n\nEnviar esses dados para a base compartilhada, para que todos os computadores vejam?`)) {
    notice('A base compartilhada continua vazia. Você pode enviar os dados deste navegador depois, em “⚙ Dados e sincronização”.');
    return;
  }
  try {
    await Store.replaceAll(local, `Base enviada do navegador de ${Shared.profileName}`, { reason: 'Envio da base local' });
    afterDataChange();
    notice(`${Store.state.orders.length} pedidos enviados para a base compartilhada. Agora todos os computadores veem a mesma base.`);
  } catch (error) { notice(error.message, 'error'); }
}

/* ---------- Cópias de segurança guardadas no banco ---------- */
async function sharedBackupsMarkup() {
  try {
    const rows = await Shared.rpc('dil_backups', { p_painel: CFG.panel });
    if (!rows?.length) return '<p class="hint">Ainda não há cópias. A primeira é feita na primeira gravação de amanhã ou na próxima importação.</p>';
    return `<div class="table-wrap"><table class="backup-table"><thead><tr><th>Data</th><th>Motivo</th><th>Pedidos</th><th>Revisão</th><th></th></tr></thead><tbody>${rows.map(b => `<tr><td>${esc(stamp(b.criado_em))}</td><td>${esc(b.motivo)}${b.criado_por_nome ? ' · ' + esc(b.criado_por_nome) : ''}</td><td>${b.pedidos}</td><td>${b.revisao}</td><td><button class="quiet small" data-backup-id="${b.id}" type="button">Baixar</button></td></tr>`).join('')}</tbody></table></div>`;
  } catch (error) { return `<p class="error-text">${esc(error.message)}</p>`; }
}

async function downloadSharedBackup(id) {
  const b = await Shared.rpc('dil_backup', { p_id: Number(id) });
  const payload = { ...b.estado, format: 'acro-portal-v1', panel: b.painel, exportedAt: new Date().toISOString(), backupOf: { revisao: b.revisao, motivo: b.motivo, criadoEm: b.criado_em } };
  downloadBlob(`ACRO-copia-${b.painel}-rev${b.revisao}-${String(b.criado_em).slice(0, 10)}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
}
