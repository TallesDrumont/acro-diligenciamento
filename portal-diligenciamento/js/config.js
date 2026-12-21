/* =====================================================================
 * ACRO | Diligenciamento — Configuração central
 * ---------------------------------------------------------------------
 * Este é o ÚNICO arquivo que normalmente precisa ser editado para
 * adaptar o portal: listas de vendedores, situações, colunas da
 * planilha e, opcionalmente, o endereço da sincronização em nuvem.
 * ===================================================================== */
'use strict';

window.ACRO_CONFIG = {
  /* Nome exibido no topo, no rodapé e nos relatórios. */
  appName: 'ACRO — Gestão Inteligente de Pedidos',
  unitName: 'Diligenciamento RJ',

  /* Início da nova base operacional (exibido no cabeçalho e no rodapé). */
  baseStart: '2026-09-24',

  /* Logotipo: coloque o arquivo em assets/ e informe o caminho,
   * por exemplo 'assets/logo.png'. Vazio = logotipo em texto. */
  logoUrl: '',

  /* ------------------------------------------------------------------
   * Sincronização em nuvem (OPCIONAL e GRATUITA)
   * Deixe syncUrl vazio para trabalhar apenas no navegador (modo local).
   * Para compartilhar os dados entre computadores, publique o arquivo
   * apps-script/Code.gs como "App da Web" no Google Apps Script e cole
   * aqui a URL terminada em /exec (veja docs/PUBLICACAO.md, Parte 2).
   * A URL também pode ser informada pela tela "Configurações".
   * ------------------------------------------------------------------ */
  syncUrl: '',

  /* ------------------------------------------------------------------
   * Base compartilhada (recomendado): Supabase do Ecossistema ACRO.
   * Com url e key preenchidos, o portal pede o e-mail e o código do
   * Ecossistema ACRO e grava tudo no banco (tabelas diligenciamento_*,
   * criadas por supabase/diligenciamento.sql). A key é a chave pública
   * "anon" do projeto: ela sozinha não dá acesso a nada, porque o banco
   * exige login e a área "diligenciamento" no perfil.
   * Deixe url vazio para voltar ao modo local ou ao Google Apps Script.
   * ------------------------------------------------------------------ */
  supabase: {
    url: 'https://qmqgahurngqotgxaeiso.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFtcWdhaHVybmdxb3RneGFlaXNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NTYzODMsImV4cCI6MjExMjIzMjM4M30.HR1Ty8wn2enBzPyg3FKk9hyA1bbT_aanBbpjkGhRQRE'
  },

  /* Vendedores oferecidos nos formulários. */
  sellers: ['ANA FREITAS', 'CARLOS OLIVEIRA', 'CAROLINA CONCEIÇÃO', 'CRISTIANI RAMOS', 'JONATAN SOUZA', 'RÔMULO PESTANA', 'TAMARA PEREIRA'],

  /* Bases operacionais conhecidas (outras aparecem automaticamente). */
  bases: ['PR', 'RJ', 'SP'],

  /* Situações disponíveis no cadastro de um novo pedido. */
  newOrderStatuses: ['NOVO PEDIDO', 'TRANSFERÊNCIA', 'EXPEDIÇÃO', 'FABRICAÇÃO', 'COMPRAS', 'AGENDAMENTO'],
  newServiceStatuses: ['AG. INSPEÇÃO', 'SERVIÇO'],

  /* Situações disponíveis na edição de um pedido. */
  editStatuses: ['NOVO PEDIDO', 'COMPRAS', 'TRANSFERÊNCIA', 'FABRICAÇÃO', 'INSPEÇÃO', 'AG. INSPEÇÃO', 'AG. APROVAÇÃO CLIENTE', 'AG. FATURAMENTO', 'EXPEDIÇÃO', 'AGENDADO', 'CLIENTE RETIRA', 'ENTREGA PARCIAL', 'FINALIZADO', 'FATURADO', 'CANCELADO'],
  serviceOnlyStatuses: ['SERVIÇO', 'AG. SERVIÇO'],

  /* Categorias do campo ATRASO (ficha do pedido → Entrega, e justificativa de atraso).
   * DILIGENCIAMENTO, EXPEDIÇÃO SP, EXPEDIÇÃO RJ e TRANSPORTE incluídas em 15/12/2026. */
  // v1.7: saíram PRODUÇÃO e EXPEDIÇÃO; entraram PRODUÇÃO RJ e PRODUÇÃO SP.
  // Pedidos que já tinham uma opção retirada mantêm o valor, exibido como "(opção antiga)".
  delayCategories: ['COMPRAS', 'AGENDAMENTO', 'ESTOQUE', 'PRODUÇÃO RJ', 'PRODUÇÃO SP', 'COMERCIAL', 'TRANSFERÊNCIA', 'CLIENTE', 'DILIGENCIAMENTO', 'EXPEDIÇÃO SP', 'EXPEDIÇÃO RJ', 'TRANSPORTE'],

  /* Destino das transferências (aparece em "PREVISTO PARA ESTAR NO …"). */
  destination: 'RIO',
  destinationName: 'Rio',

  /* Mostrar a tela Agendamento de Entrega neste painel. */
  showSchedule: true,

  /* Planilha de origem: aba e linha do cabeçalho (importação Excel). */
  sheetName: 'Diligenciamento',
  headerRow: 8,

  /* As 28 colunas da aba Diligenciamento, na ordem original. */
  columns: [
    { key: 'status', label: 'STATUS' },
    { key: 'start', label: 'DATA (INICIO)' },
    { key: 'due', label: 'DATA PREVISTA DE ENTREGA' },
    { key: 'client', label: 'CLIENTE' },
    { key: 'pv', label: 'PV' },
    { key: 'po', label: 'PO' },
    { key: 'nf', label: 'NF' },
    { key: 'base', label: 'BASE' },
    { key: 'seller', label: 'VENDEDOR' },
    { key: 'oc', label: 'COMPRAS (OC)' },
    { key: 'supplier', label: 'FORNCEDOR' },
    { key: 'ocStart', label: 'ABERTURA DA OC (DATA)' },
    { key: 'ocDue', label: 'DATA PREVISTA DE ENTREGA DA OC' },
    { key: 'ocEnd', label: 'DATA DE ENTREGA DA OC' },
    { key: 'os', label: 'TRANSFERÊNCIA (OS)' },
    { key: 'osStart', label: 'ABERTURA DA OS (DATA)' },
    { key: 'osDue', label: 'PREVISTO PARA ESTAR NO RIO' },
    { key: 'osEnd', label: 'RECEBIMENTO NO RIO' },
    { key: 'freight', label: 'FRETE (OC)' },
    { key: 'freightDate', label: 'DATA DO FRETE' },
    { key: 'carrier', label: 'TRANSPORTADORA' },
    { key: 'end', label: 'DATA DE FINALIZAÇÃO' },
    { key: 'refused', label: 'NF RECUSADA / MATERIAL' },
    { key: 'delaySource', label: 'TEMPO DE ATRASO' },
    { key: 'ontimeSource', label: 'ENTREGUE NO PRAZO' },
    { key: 'reason', label: 'MOTIVOS DO ATRASO' },
    { key: 'transferDelaySource', label: 'DIAS DE ATRASO DE TRANSFERENCIA' },
    { key: 'purchaseDelaySource', label: 'DIAS DE ATRASO COMPRAS' }
  ],

  /* Grupos de colunas exibidos no cabeçalho da base completa. */
  columnGroups: [['Status', 1], ['Comercial', 8], ['Compras', 5], ['Transferência', 4], ['Logística e acompanhamento', 10]]
};

/* =====================================================================
 * PAINÉIS (RJ e PR)
 * ---------------------------------------------------------------------
 * Como no portal antigo, cada filial tem o SEU painel, com base de
 * dados própria (pedidos, histórico, excluídos e transferências não se
 * misturam). O botão do menu lateral alterna entre eles.
 *   Painel RJ: index.html            (padrão)
 *   Painel PR: pr.html  (= index.html?painel=PR)
 * Para criar outro painel, copie o bloco PR, troque o código e crie
 * um atalho como o pr.html.
 * ===================================================================== */
window.ACRO_PANELS = {
  RJ: {
    label: 'Painel RJ',
    unitName: 'Diligenciamento RJ',
    pageTitle: 'ACRO | Diligenciamento',
    operator: 'Área do diligenciador',
    sideTitle: 'Painel da filial RJ'
  },
  PR: {
    label: 'Painel PR',
    unitName: 'Diligenciamento PR',
    pageTitle: 'ACRO | Diligenciamento PR',
    operator: 'Área do diligenciador · PR',
    sideTitle: 'Painel da filial PR',
    baseStart: '2026-11-03',
    sellers: ['GISELE TEIXEIRA'],
    bases: ['PR'],
    destination: 'PR',
    destinationName: 'PR',
    showSchedule: false
  }
};

/* Aplica o painel escolhido (parâmetro ?painel=PR na URL). */
(function applyPanel() {
  const CFG = window.ACRO_CONFIG, panels = window.ACRO_PANELS;
  let id = 'RJ';
  try { id = (new URLSearchParams(location.search).get('painel') || 'RJ').toUpperCase(); } catch { /* arquivo local */ }
  if (!panels[id]) id = 'RJ';
  const { label, pageTitle, operator, sideTitle, ...overrides } = panels[id];
  Object.assign(CFG, overrides);
  CFG.panel = id;
  CFG.panelLabel = label;
  CFG.pageTitle = pageTitle;
  CFG.operator = operator;
  CFG.sideTitle = sideTitle;
  CFG.otherPanels = Object.entries(panels).filter(([k]) => k !== id).map(([k, p]) => ({ id: k, label: p.label, href: k === 'RJ' ? 'index.html' : 'index.html?painel=' + k }));
  for (const c of CFG.columns) {
    if (c.key === 'osDue') c.label = 'PREVISTO PARA ESTAR NO ' + CFG.destination;
    if (c.key === 'osEnd') c.label = 'RECEBIMENTO NO ' + CFG.destination;
  }
})();
