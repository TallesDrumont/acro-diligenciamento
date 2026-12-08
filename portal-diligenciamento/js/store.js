/* =====================================================================
 * ACRO | Diligenciamento — Armazenamento (local e nuvem gratuita)
 * ---------------------------------------------------------------------
 * Todo o estado do portal fica em UM objeto JSON:
 *   { format, revision, updatedAt, orders[], transferFlows{},
 *     schedule{columns,rows}|null, trash[], history[] }
 *
 * Modo LOCAL (padrão): grava no localStorage do navegador. Use o
 *   backup JSON para levar os dados a outro computador.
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
    const url = this.syncUrl();
    if (url) {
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
    this.state = this.readLocal();
    this.status = 'Dados neste navegador';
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
  async commit(mutate, events = []) {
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
      if (this.mode === 'cloud') {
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
      if (error.conflict) throw Error('O portal foi atualizado em outro computador. Copie o que digitou e clique em "Atualizar pedidos" antes de tentar novamente.');
      throw error;
    } finally { this.saving = false; }
    window.dispatchEvent(new Event('acro-saved'));
  },

  /** Substitui todo o estado (importação de backup ou de planilha). */
  async replaceAll(nextState, description) {
    const clean = this.sanitize(nextState);
    await this.commit(draft => {
      draft.orders = clean.orders; draft.transferFlows = clean.transferFlows;
      if (clean.schedule) draft.schedule = clean.schedule;
      draft.trash = clean.trash.length ? clean.trash : draft.trash;
      draft.history = clean.history.length ? clean.history : draft.history;
    }, [{ orderId: '', kind: 'imported', changes: { base: { before: '', after: description } } }]);
  }
};

/* ---------- Responsável declarado (sem login, como no portal antigo) ---------- */
const Actor = {
  get() { try { return sessionStorage.getItem('acro.declared-actor') || localStorage.getItem('acro.declared-actor') || ''; } catch { return ''; } },
  set(name) { const v = String(name || '').trim().slice(0, 100); sessionStorage.setItem('acro.declared-actor', v); localStorage.setItem('acro.declared-actor', v); return v; }
};

/** Compara dois registros e devolve {campo:{before,after}} das diferenças. */
function changesBetween(before, after) {
  const out = {};
  for (const k of ORDER_KEYS) if (String(before?.[k] ?? '') !== String(after?.[k] ?? '')) out[k] = { before: String(before?.[k] ?? ''), after: String(after?.[k] ?? '') };
  return out;
}
