/* =====================================================================
 * ACRO | Diligenciamento — Armazenamento (local e nuvem gratuita)
 * ---------------------------------------------------------------------
 * Todo o estado do portal fica em UM objeto JSON:
 *   { format, revision, updatedAt, orders[], transferFlows{},
 *     schedule{columns,rows}|null, trash[], history[] }
 *
 * Modo LOCAL (padrão): grava no localStorage do navegador. Use o
 *   backup JSON para levar os dados a outro computador.
 * Modo BASE COMPARTILHADA (padrão quando CFG.supabase está preenchido):
 *   grava no Supabase do Ecossistema ACRO, com login da equipe. Veja
 *   js/shared-store.js e supabase/diligenciamento.sql.
 * Modo NUVEM (opcional): grava num arquivo JSON do seu Google Drive
 *   através de um App da Web do Google Apps Script (gratuito, sem
 *   cartão). Cada gravação envia a revisão-base; se outra pessoa
 *   salvou antes, a gravação é recusada (sem perda de dados) e o
 *   portal pede para recarregar — mesmo comportamento do portal antigo.
 * ===================================================================== */
'use strict';

// Cada painel (RJ, PR…) tem a sua própria base no navegador.
const STORAGE_KEY = CFG.panel === 'RJ' ? 'acro.portal.state.v1' : 'acro.portal.state.' + CFG.panel.toLowerCase() + '.v1';
const SETTINGS_KEY = 'acro.portal.settings.v1';
const HISTORY_LIMIT = 6000;

const Store = {
  state: null,
  mode: 'local',          // 'local' | 'cloud'
  backend: 'local',       // 'local' | 'supabase' | 'appsscript'
  needsLogin: false,
  status: '',             // texto exibido no rodapé da barra lateral
  saving: false,

  emptyState() {
    return { format: 'acro-portal-v1', panel: CFG.panel, revision: 0, updatedAt: '', orders: [], transferFlows: {}, schedule: null, trash: [], history: [] };
  },

  /* ---------- Configurações do navegador (URL e chave da nuvem) ---------- */
  settings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { return {}; }
  },
  saveSettings(next) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...this.settings(), ...next }));
  },
  syncUrl() { return (this.settings().syncUrl || CFG.syncUrl || '').trim(); },
  syncKey() { return (this.settings().syncKey || '').trim(); },

  /** Valida e completa um estado recebido (local, nuvem ou backup). */
  sanitize(raw) {
    const s = { ...this.emptyState(), ...(raw && typeof raw === 'object' ? raw : {}) };
    if (!Array.isArray(s.orders)) throw Error('Estrutura inválida: lista de pedidos ausente.');
    s.orders = s.orders.filter(o => o && typeof o.id === 'string').map(o => ({ ...Object.fromEntries(ORDER_KEYS.map(k => [k, ''])), ...o }));
    for (const o of s.orders) for (const k of ORDER_KEYS) o[k] = o[k] == null ? '' : String(o[k]);
    s.transferFlows = s.transferFlows && typeof s.transferFlows === 'object' ? s.transferFlows : {};
    s.trash = Array.isArray(s.trash) ? s.trash : [];
    s.history = Array.isArray(s.history) ? s.history : [];
    s.revision = Number(s.revision) || 0;
    s.panel = CFG.panel;
    return s;
  },

  /* ---------- Carregamento ---------- */
  async load() {
    if (Shared.enabled()) return this.loadShared();
    const url = this.syncUrl();
    if (url) {
      this.backend = 'appsscript';
      this.mode = 'cloud';
      try {
        const remote = await this.cloudRequest({ action: 'load' });
        this.state = this.sanitize(remote.state);
        this.cacheLocal();
        this.status = 'Pedidos na nuvem · sincronizado ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        return;
      } catch (error) {
        // Sem conexão: abre a última cópia local, somente leitura até reconectar.
        this.state = this.readLocal();
        this.status = 'Nuvem indisponível · exibindo cópia local';
        this.offline = true;
        this.lastError = error.message;
        return;
      }
    }
    this.mode = 'local';
    this.backend = 'local';
    this.state = this.readLocal();
    this.status = 'Dados neste navegador';
  },

  /** Base compartilhada (Supabase do Ecossistema ACRO). */
  async loadShared() {
    this.mode = 'cloud'; this.backend = 'supabase';
    this.offline = false; this.needsLogin = false; this.loginError = '';
    try {
      if (!(await Shared.hasSession())) {
        this.needsLogin = true; this.state = this.emptyState(); this.status = 'Entre para ver a base compartilhada';
        return;
      }
      await Shared.loadProfile();
      const r = await Shared.rpc('dil_carregar', { p_painel: CFG.panel });
      this.state = r && r.estado ? this.sanitize({ ...r.estado, revision: r.revisao }) : this.emptyState();
      this.state.revision = Number(r?.revisao) || 0;
      this.remote = { by: r?.atualizado_por || '', at: r?.atualizado_em || '' };
      Shared.writeCache(this.state);
      this.status = 'Base compartilhada · ' + Shared.profileName;
    } catch (error) {
      if (error.auth || error.forbidden) {
        this.needsLogin = true; this.loginError = error.message; this.state = this.emptyState(); this.status = 'Entre para ver a base compartilhada';
        if (error.forbidden) await Shared.signOut();
        return;
      }
      const cached = Shared.readCache();
      this.state = cached ? this.sanitize(cached) : this.emptyState();
      this.offline = true; this.lastError = error.message;
      this.status = 'Base compartilhada indisponível · cópia deste navegador';
    }
  },

  /** Confere a cada minuto se outra pessoa gravou; atualiza a tela quando é seguro. */
  startWatch() {
    if (this.watching || this.backend !== 'supabase') return;
    this.watching = setInterval(() => this.checkRemote(), 45000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.checkRemote(); });
  },
  async checkRemote() {
    if (this.backend !== 'supabase' || this.needsLogin || this.saving || this.checking || document.hidden) return;
    this.checking = true;
    try {
      if (this.offline) { // a conexão voltou? recarrega tudo (perfil e base)
        await this.loadShared();
        if (!this.offline && !this.needsLogin) { afterSharedLoad(); notice('Conexão com a base compartilhada restabelecida.'); }
        return;
      }
      const r = await Shared.rpc('dil_revisao', { p_painel: CFG.panel });
      if (!r || Number(r.revisao) <= this.state.revision) return;
      const busy = (typeof editSession !== 'undefined' && editSession?.dirty) || document.querySelector('dialog[open]');
      if (busy) {
        if (this.notifiedRevision !== r.revisao) notice(`A base foi atualizada por ${r.atualizado_por || 'outra pessoa'}. Depois de concluir o que está fazendo, clique em “Atualizar pedidos”.`);
        this.notifiedRevision = r.revisao;
        return;
      }
      await this.loadShared();
      if (!this.needsLogin) { afterDataChange(); notice(`Base atualizada por ${r.atualizado_por || 'outra pessoa'} às ${new Date(r.atualizado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`); }
    } catch (error) {
      if (error.auth) { this.needsLogin = true; showLogin(error.message); }
    } finally { this.checking = false; }
  },

  readLocal() {
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? this.sanitize(JSON.parse(raw)) : this.emptyState(); }
    catch { return this.emptyState(); }
  },
  cacheLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); }
    catch { throw Error('O navegador recusou a gravação (armazenamento cheio ou bloqueado).'); }
  },

  /* ---------- Comunicação com o Google Apps Script ---------- */
  async cloudRequest(payload) {
    const url = this.syncUrl();
    // text/plain evita a verificação CORS prévia, que o Apps Script não atende.
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...payload, panel: CFG.panel, key: this.syncKey() }), redirect: 'follow' });
    if (!response.ok) throw Error('A nuvem respondeu com erro ' + response.status + '.');
    const result = await response.json();
    if (result.error) throw Object.assign(Error(result.error), { conflict: !!result.conflict });
    return result;
  },

  /**
   * Aplica uma alteração ao estado e grava.
   * mutate(draft) altera uma cópia; events = registros de histórico.
   * Em caso de falha, o estado em memória NÃO é alterado.
   */
  async commit(mutate, events = [], options = {}) {
    if (this.needsLogin) throw Error('Entre com o e-mail e o código do Ecossistema ACRO para gravar.');
    if (this.offline) throw Error('Sem conexão com a nuvem. Recarregue a página quando a conexão voltar; nada foi alterado.');
    if (this.saving) throw Error('Aguarde a gravação anterior terminar.');
    const draft = structuredClone(this.state);
    mutate(draft);
    const actor = Actor.get();
    const now = new Date().toISOString();
    let seq = draft.history.length ? draft.history[draft.history.length - 1].seq || draft.history.length : 0;
    for (const e of events) draft.history.push({ seq: ++seq, actor: actor || 'Não identificado', at: now, ...e });
    if (draft.history.length > HISTORY_LIMIT) draft.history = draft.history.slice(-HISTORY_LIMIT);
    draft.updatedAt = now;
    this.saving = true;
    try {
      if (this.backend === 'supabase') {
        const result = await Shared.rpc('dil_salvar', { p_painel: CFG.panel, p_revisao_base: this.state.revision, p_estado: draft, p_motivo: options.reason || null });
        if (result?.conflito) throw Object.assign(Error(`O portal foi atualizado por ${result.atualizado_por || 'outra pessoa'} às ${new Date(result.atualizado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Copie o que digitou e clique em "Atualizar pedidos" antes de tentar novamente.`), { conflict: true, shared: true });
        draft.revision = Number(result.revisao);
        this.state = draft;
        this.remote = { by: result.atualizado_por, at: result.atualizado_em };
        Shared.writeCache(draft);
        this.status = 'Base compartilhada · salvo ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      } else if (this.mode === 'cloud') {
        const result = await this.cloudRequest({ action: 'save', baseRevision: this.state.revision, state: draft });
        this.state = this.sanitize(result.state);
        this.cacheLocal();
        this.status = 'Pedidos na nuvem · salvo ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      } else {
        draft.revision = this.state.revision + 1;
        const previous = this.state;
        this.state = draft;
        try { this.cacheLocal(); } catch (e) { this.state = previous; throw e; }
        this.status = 'Dados neste navegador · salvo ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      }
    } catch (error) {
      if (error.conflict && error.shared) throw error;
      if (error.conflict) throw Error('O portal foi atualizado em outro computador. Copie o que digitou e clique em "Atualizar pedidos" antes de tentar novamente.');
      if (error.auth) { this.needsLogin = true; setTimeout(() => showLogin(error.message), 0); }
      throw error;
    } finally { this.saving = false; }
    window.dispatchEvent(new Event('acro-saved'));
  },

  /** Substitui todo o estado (importação de backup ou de planilha). */
  async replaceAll(nextState, description, options = {}) {
    const clean = this.sanitize(nextState);
    await this.commit(draft => {
      draft.orders = clean.orders; draft.transferFlows = clean.transferFlows;
      if (clean.schedule) draft.schedule = clean.schedule;
      draft.trash = clean.trash.length ? clean.trash : draft.trash;
      draft.history = clean.history.length ? clean.history : draft.history;
    }, [{ orderId: '', kind: 'imported', changes: { base: { before: '', after: description } } }], { reason: options.reason || description });
  }
};

/* ---------- Responsável declarado (sem login, como no portal antigo) ---------- */
const Actor = {
  get() {
    if (Store.backend === 'supabase' && Shared.profileName) return Shared.profileName; // usuário conectado
    try { return sessionStorage.getItem('acro.declared-actor') || localStorage.getItem('acro.declared-actor') || ''; } catch { return ''; }
  },
  set(name) { const v = String(name || '').trim().slice(0, 100); sessionStorage.setItem('acro.declared-actor', v); localStorage.setItem('acro.declared-actor', v); return v; }
};

/** Compara dois registros e devolve {campo:{before,after}} das diferenças. */
function changesBetween(before, after) {
  const out = {};
  for (const k of ORDER_KEYS) if (String(before?.[k] ?? '') !== String(after?.[k] ?? '')) out[k] = { before: String(before?.[k] ?? ''), after: String(after?.[k] ?? '') };
  return out;
}
