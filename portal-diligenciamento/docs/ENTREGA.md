# Documento de entrega — Ecossistema de Diligenciamento ACRO

**Data:** 08/12/2026 · **Versão:** 1.13 (atualizada em 29/12/2026, veja as seções 6 a 17; notificações da 1.8 em `docs/NOTIFICACOES.md`) · **Referência analisada:** `https://acro-diligenciamento-gerencial.talles-drumont.chatgpt.site/`

---

## 1. Fontes utilizadas e divergências

| Fonte | Situação |
|---|---|
| Portal antigo | Analisado por completo: telas, textos, filtros, regras de cálculo, validações dos formulários, relatórios e fluxos (Transferência Virtual, histórico, lixeira, alertas). |
| Dossiês do projeto CASA NOVA (Ecossistema Diligenciamento) | **Não recebidos.** A pasta `02. DILIGENCIAMENTO` estava vazia, o projeto “Ecossistema Diligenciamento” não tinha documentos e o projeto CASA NOVA não pode ser acessado a partir desta sessão. |

**Consequência:** nesta versão, **todas as regras vêm do portal antigo**. A orientação era dar prioridade aos dossiês
em caso de divergência, mas sem acesso a eles não foi possível compará-los. Quando o dossiê for disponibilizado, confira os pontos abaixo.
Eles concentram as decisões de negócio do portal, e todos podem ser ajustados em `js/config.js` ou `js/core.js`:

| # | Ponto a validar com o dossiê | Onde ajustar |
|---|---|---|
| 1 | Lista de situações (status) e em que etapa do funil cada uma cai | `config.js` (`editStatuses`) e `core.js` (`classify`) |
| 2 | Critério de “Concluído” (hoje: FINALIZADO ou FATURADO) e de “Revisar” (hoje: sem status, PARCIAL, REFAZER ou data final com status aberto) | `core.js` (`classify`) |
| 3 | Ordem de prioridade (hoje: atrasados → sem prazo → vence em até 7 dias → demais) | `core.js` (`rank`) |
| 4 | Regra de serviço: fim da inspeção + aprovação do cliente transformam o pedido em PRODUTO | `core.js` (`normalizeService`) |
| 5 | Janela do alerta de fornecedor (hoje: 7 dias) | `core.js` (`milestoneAlerts`) |
| 6 | Lista de vendedores, bases e categorias de atraso | `config.js` |
| 7 | Layout da planilha de origem (aba `Diligenciamento`, cabeçalho na linha 8, 28 colunas) | `config.js` (`sheetName`, `headerRow`, `columns`) |
| 8 | Regras próprias do **Painel PR** (vendedores, data de início da base, destino “NO PR”) | `config.js` (`ACRO_PANELS.PR`) |

---

## 2. Funcionalidades recriadas

### Estrutura e navegação
- [x] Barra superior “ACRO — Gestão Inteligente de Pedidos” e menu lateral recolhível, com logotipo e as telas: **Dashboard e funil, Pedidos, Serviços, Agendamento de Entrega, Qualidade da base**
- [x] **Painel PR** como painel separado, com base própria, igual ao portal antigo (`/diligenciamentoPR/`): vendedora GISELE TEIXEIRA, “PREVISTO PARA ESTAR NO PR” e “RECEBIMENTO NO PR”, base iniciada em 03/11/2026 e sem a tela de Agendamento. O botão do menu alterna entre **Painel RJ** e **Painel PR**
- [x] Barra de ferramentas: Consultar inconsistências, Baixar relatório Excel, Atualizar pedidos, Alertas (n), Pedidos excluídos e Identificar responsável
- [x] Data de referência editável; todos os prazos são recalculados na data escolhida
- [x] Layout responsivo para computador, tablet e celular

### Filtros e indicadores
- [x] Busca por PV, cliente, PO, OC, OS (inclusive a Virtual) e NF
- [x] Filtros de Base, Vendedor, Cliente, Referência (com OC, com OS, com ambas ou uma OC/OS específica) e Situação (calculada ou status do pedido), e o botão Limpar filtros
- [x] Atalho **Atrasos sem justificativa (n)**
- [x] Coluna “Resumo da operação”: Registros na visão, Em aberto, Em atraso, Concluídos e Entregas no prazo (%)

### Dashboard e funil
- [x] Funil kanban com Comercial, Compras, Transferência, Produção/serviço, Faturamento, Entrega/coleta, Concluídos e Cancelados, com cores por situação e legenda
- [x] “Onde estão os pedidos”: barras por etapa
- [x] “Risco de prazo”: vencido, vence em até 7 dias, acima de 7 dias e sem prazo
- [x] “Prioridades de diligenciamento”: os 6 mais críticos
- [x] **Dashboard gerencial**: indicadores, gráfico mensal, distribuição, etapas, ciclo médio, % de atrasos justificados, ranking por cliente e por vendedor, filtros próprios e **Imprimir / salvar PDF**

### Pedidos
- [x] Tabela operacional com promessa original × reprogramada, prazo, inspeção, OC (em vermelho até ser recebida), OS, Transferência Virtual e justificativa
- [x] Ordenação (prioridade, início, previsão, cliente, PV), paginação de 15 em 15 e **Exportar CSV**
- [x] **+ Novo pedido** com todas as validações do portal antigo: PV duplicado, datas invertidas, tipo PRODUTO/SERVIÇO, campos de serviço e Transferência Virtual
- [x] **Ficha do pedido** com as 6 etapas (Comercial, Compras, Transferência, Produção/serviço, Faturamento/frete, Entrega), observações e pontos de atenção
- [x] **Edição completa**: conclusão exige data de finalização; atrasos e “entregue no prazo” são recalculados; a NF de retorno é exigida quando marcada como SIM
- [x] **Promessa original preservada** na primeira reprogramação
- [x] **Justificativa de atraso** com categoria (ATRASO)
- [x] **Transferência Virtual** depois da OS concluída: decidir, criar, atualizar, recusar e revisar o vínculo
- [x] **Histórico de alterações** por pedido (antes → depois, responsável declarado, data e hora)
- [x] **Excluir** pedido com **restauração** em “Pedidos excluídos”
- [x] **Alertas de marcos**: inspeção vencida, aprovação do cliente pendente ou vencida, prazo do fornecedor e promessa original ultrapassada

### Outras telas
- [x] **Serviços**: inspeção, previsão de aprovação, aprovação e o botão “Atualizar inspeção”
- [x] **Agendamento de Entrega**: busca, filtro por tipo e links clicáveis para sites e e-mails
- [x] **Qualidade da base**: 12 verificações de consistência
- [x] **Base operacional completa**: as 28 colunas na ordem original, com grupos e **Exportar as 28 colunas**

### Relatórios e dados
- [x] **Relatório Excel completo** com as abas Pedidos, Serviços, Transferências, Agendamento, Histórico, Registros excluídos e Relatório
- [x] **Backup e importação**: aceita o backup do portal antigo e o backup do portal novo
- [x] **Importação do Relatório completo** (.xlsx do portal antigo ou do novo), nos modos *substituir* e *mesclar* (versão 1.1)

### Itens novos, que não existiam no portal antigo
- [x] **Importação da planilha Excel** (aba Diligenciamento, linha 8), nos modos *mesclar* e *substituir*, e **modelo de planilha vazio**
- [x] Agendamento de Entrega **editável** pela tela
- [x] Base e categoria de atraso no cadastro e na justificativa
- [x] Backup diário automático no Google Drive (modo nuvem, últimos 30 dias)
- [x] Planilha-espelho opcional no Google Sheets

---

## 3. Adaptações para manter o portal gratuito

| No portal antigo | No portal novo | Motivo |
|---|---|---|
| Servidor próprio com API (`/api/state`, `/api/history`, `/api/trash`, `/api/transfers`, `/api/restore`) | Site estático + armazenamento no navegador **ou** um arquivo JSON no Google Drive gravado por Google Apps Script | Elimina o servidor pago. GitHub Pages e Apps Script são gratuitos e não pedem cartão. |
| Histórico e lixeira no servidor | Histórico (até 6.000 eventos) e lixeira guardados junto com os dados | Mesma função, sem banco de dados. |
| Transferência Virtual processada no servidor | Processada no navegador, com as mesmas regras | Sem servidor. |
| Controle de conflito por revisão no servidor | Mantido: o Apps Script recusa gravações feitas sobre uma revisão antiga | Mesma proteção contra sobrescrita. |
| Painel PR guardado só no navegador, sem nuvem | Painel PR com as mesmas funções do RJ (nuvem opcional, relatório Excel, alertas, excluídos e histórico) | O mesmo script gratuito atende os dois painéis, cada um com o seu arquivo no Drive. |
| Dados embutidos no código da página | Código sem dados; eles entram por importação | O GitHub Pages gratuito exige repositório público. |
| Credenciais do Agendamento liberadas pelo servidor | **Não armazenadas** | Um site estático não tem como proteger senhas. |
| Logotipo em imagem embutida | Logotipo em texto por padrão; a imagem oficial pode ser colocada em `assets/` | A imagem original não foi extraída para não pesar o código. Basta copiar o arquivo e configurar `logoUrl`. |
| Biblioteca Excel sempre carregada | Carregada só quando necessária, do CDN gratuito da SheetJS | A página fica mais leve. |

---

## 4. Pendências e limitações

| # | Pendência ou limitação | Impacto | Como resolver |
|---|---|---|---|
| P1 | **Dossiês CASA NOVA não recebidos** | As regras seguem o portal antigo e não foram confrontadas com os dossiês | Disponibilizar o dossiê do Ecossistema Diligenciamento na pasta e revisar os 8 pontos da seção 1 |
| P2 | **Dados atuais não vêm no código** | O portal novo abre vazio em cada navegador novo | Importar o Relatório completo do portal antigo (README, seção 5.1); leva menos de 1 minuto. Com a nuvem ativa, basta importar uma vez |
| P3 | **Dados do Painel PR**: no portal antigo eles ficavam só no navegador de quem usava o painel (não havia nuvem no PR) | A migração precisa ser feita no computador da equipe PR | Exportar “Transferir dados entre endereços → Exportar dados locais” nesse computador e importar no Painel PR novo (README, seção 5) |
| P4 | **Logins e senhas do Agendamento** não foram migrados | A equipe precisa de outro lugar para as credenciais | Usar um gerenciador de senhas corporativo |
| P5 | **Dados pessoais do motorista** (nome, CPF, telefone e placa) foram retirados da lista pública de agendamento | Precisam ser cadastrados de novo, se ainda forem necessários | Cadastrar pela tela; ficam só no navegador ou no Drive |
| P6 | ~~Sem login individual~~ **Resolvido na versão 1.2** | A entrada usa o login do Ecossistema ACRO e o histórico registra o usuário conectado | — |
| P7 | ~~Modo local não compartilha dados entre computadores~~ **Resolvido na versão 1.2** | A base fica no banco do Ecossistema ACRO e todos os computadores veem a mesma | — |
| P8 | **Funções que precisam de internet**: Excel (biblioteca SheetJS) e o modo nuvem | Sem internet, a geração e a importação de Excel ficam indisponíveis | O restante funciona offline |
| P9 | O **Apps Script** não pôde ser executado neste ambiente de desenvolvimento | O fluxo de nuvem foi validado só em código e lógica; o modo local foi testado de ponta a ponta | Fazer o teste da Parte 2 do guia ao publicar |
| P10 | Quem recebe a URL do App da Web e a chave tem acesso total aos dados | É o mesmo nível de proteção do portal antigo, que era público | Trocar a `ACCESS_KEY` sempre que alguém sair da equipe |

---

## 5. Testes realizados (modo local, navegador Chromium)

Todos foram aprovados no computador (1440×900) e no celular (390×844):

importação do backup no formato do portal antigo · indicadores · funil com 8 colunas · ficha do pedido · criação de Transferência Virtual ·
reprogramação com a promessa original preservada · histórico · bloqueio de conclusão sem data · bloqueio de PV duplicado · cadastro de pedido ·
justificativa (o pedido sai da lista “sem justificativa”) · exclusão e restauração · alerta de inspeção vencida · qualidade · serviços ·
agendamento · Painel PR (base isolada, vendedora, rótulos “NO PR”, sem agendamento, importação do arquivo antigo do PR, atalho `pr.html` e retorno ao RJ sem perder dados) · dashboard gerencial · CSV de 28 colunas · relatório Excel com 7 abas · modelo Excel · backup e restauração ·
importação de planilha (mesclar: 1 pedido novo e 1 atualizado, com datas do Excel e no formato DD/MM/AAAA) · persistência após recarregar ·
menu no celular · nenhum erro no console.

---

## 6. Versão 1.1 — atualização da base pelo Relatório completo (15/12/2026)

**Arquivo usado:** `basededados/ACRO-relatorio-completo-20261215T164952Z.xlsx`, gerado pelo portal antigo em 15/12/2026 às 13:49 (8 abas).

**Conteúdo do arquivo:** 228 pedidos ativos (RJ 178, SP 47, PR 2 e 1 sem base), 1.346 eventos de histórico, 6 pedidos excluídos,
43 Transferências Virtuais (todas com decisão pendente), 32 linhas de agendamento (sem login nem senha) e 2.561 atualizações locais.

**O que mudou no portal**
- Novo bloco **“Atualizar pela base do portal antigo”** em ⚙ Dados e sincronização, com o botão **Importar relatório completo** e os modos *substituir* e *mesclar*.
- O botão **Importar planilha** reconhece o relatório completo e o encaminha para essa importação.
- Backup automático da base atual antes de qualquer importação que altere uma base com dados.
- Aviso quando o relatório parece ser de outro painel (por exemplo, relatório do RJ no Painel PR).
- Novo arquivo `js/report-import.js`; ajustes em `js/data-tools.js`, `js/main.js`, `css/style.css`, `index.html` e na documentação.

**Conferências feitas com o arquivo real**

| Conferência | Resultado |
|---|---|
| Pedidos, histórico, excluídos, transferências e agendamento lidos | 228 · 1.346 · 6 · 43 · 32 (iguais à aba “Relatório” do arquivo) |
| Valores dos pedidos × aba “Atualizações locais” (último valor de cada campo) | 2.561 de 2.561 iguais |
| Situação, etapa, dias de atraso e pontos de atenção calculados pelo portal novo × colunas calculadas do portal antigo (referência 14/12/2026) | 228 de 228 pedidos iguais |
| Promessas originais recuperadas do histórico | 63 pedidos reprogramados |
| Pedidos excluídos reconstruídos com os dados do momento da exclusão | 6 de 6, restauráveis |
| Ida e volta: relatório gerado pelo portal novo e importado num navegador limpo | 0 diferenças em pedidos, histórico, excluídos, transferências e agendamento |
| Mesclar o mesmo relatório sobre a base já importada | 0 pedidos novos, 0 alterados e nenhum evento duplicado |
| Painel PR recebendo o relatório do RJ | Aviso exibido; nada alterado ao cancelar |
| Telas (dashboard, pedidos, ficha, histórico, serviços, agendamento, qualidade, excluídos, alertas) no computador e no celular | Sem erros no console |

---

## 7. Versão 1.2 — base compartilhada com o login do Ecossistema ACRO (15/12/2026)

**Problema relatado:** a base importada num computador não aparecia em outro. Na versão 1.1 o portal trabalhava em modo local, e cada navegador guardava a própria base.

**Solução:** a base passou para o banco do Ecossistema ACRO (Supabase, projeto `ecossistema-acro`, plano gratuito), que já tinha os 9 perfis da equipe com a área **diligenciamento** liberada.

| Item | Como ficou |
|---|---|
| Onde ficam os dados | Tabelas `diligenciamento_estado` (uma linha por painel, RJ e PR) e `diligenciamento_backups`, criadas por `supabase/diligenciamento.sql`. Nada do Ecossistema foi alterado |
| Entrada | Mesmo e-mail e código do Ecossistema ACRO; sessão compartilhada entre os dois portais |
| Permissão | Funções `dil_carregar`, `dil_salvar`, `dil_revisao`, `dil_backups` e `dil_backup`, que exigem login e a área diligenciamento. As tabelas não podem ser lidas diretamente |
| Gravação simultânea | Controle de revisão no banco, com uma gravação por vez por painel; conflito avisa quem gravou |
| Histórico | O responsável é o usuário conectado (não é mais declarado) |
| Cópias de segurança | Primeira gravação do dia e toda importação, mantidas por 60 dias, com download pela tela |
| Migração | Na primeira entrada, se a base compartilhada estiver vazia, o portal oferece enviar a base salva naquele navegador |
| Sem internet | Mostra a última cópia do navegador, sem gravar, e reconecta sozinho |
| Registro de acesso | Cada entrada é registrada em `acessos_log` do Ecossistema, na área `diligenciamento` |

**Testes**

| Teste | Resultado |
|---|---|
| Funções no banco real (13 verificações, todas desfeitas ao final): sem login, base vazia, gravação, conflito de revisão, cópia diária, cópia de importação, leitura, lista e download de cópias, painel inválido, estrutura inválida | Aprovado |
| Acesso sem login, pela API pública | Recusado (401) para as funções e para as tabelas |
| Corpo de 2,9 MB enviado à API | Aceito pelo servidor (sem limite de tamanho atingido) |
| Dois computadores (com o banco simulado): A envia a base local (228 pedidos), B entra com outro usuário e vê a mesma base | Aprovado |
| B altera um pedido pela tela de edição; o histórico registra o nome de B | Aprovado |
| A recebe a alteração de B sem recarregar | Aprovado |
| A tenta gravar com a revisão antiga | Recusado com aviso de quem gravou; nada perdido |
| Importação do relatório completo na base compartilhada | Aprovado, com cópia de segurança no banco |
| Usuário sem a área diligenciamento | Entrada recusada com aviso |
| Sem internet e volta da conexão | Somente leitura; reconexão automática |
| Sair da conta | Apaga a cópia do navegador e preserva a base local antiga |
| Celular | Aprovado |

---

## 8. Versão 1.3 — novo layout do topo das telas (15/12/2026)

Os mostradores do **Resumo da operação** trocaram de lugar com os **filtros**:

| Área | Antes | Agora |
|---|---|---|
| Mostradores (registros, em aberto, em atraso, concluídos, entregas no prazo) | Coluna à direita, um embaixo do outro | Faixa no topo da página, lado a lado, com uma cor de destaque por indicador e o resumo do recorte (registros, PVs e data de referência) |
| Filtros (busca, base, vendedor, cliente, referência, situação) e atalho “Atrasos sem justificativa” | Bloco no topo da página | Coluna à direita, fixa ao rolar a página |

- Os mostradores continuam respeitando os filtros, como antes.
- Em telas menores (tablet e celular) a ordem fica: mostradores, filtros e depois o conteúdo.
- Nas telas Serviços e Agendamento de Entrega, mostradores e filtros continuam ocultos, como antes.
- Conferido em 1440, 1280, 1024 e 390 pixels de largura, sem erros no console.

---

## 9. Versão 1.4 — novas categorias de atraso (15/12/2026)

A lista **ATRASO** (ficha do pedido → Entrega, e a janela de justificativa de atraso) ganhou quatro opções: **DILIGENCIAMENTO**, **EXPEDIÇÃO SP**, **EXPEDIÇÃO RJ** e **TRANSPORTE**.
As oito categorias anteriores continuam iguais, inclusive **EXPEDIÇÃO**, que já está gravada em pedidos da base. A lista fica em `js/config.js` (`delayCategories`).

---

## 10. Versão 1.5 — filtros logo abaixo do resumo da operação (16/12/2026)

A coluna de filtros da direita (versão 1.3) virou uma **faixa logo abaixo do Resumo da operação**. A ordem das telas agora é: mostradores, filtros e o conteúdo (funil, pedidos ou qualidade), todos com a largura inteira da página.

- Na tela larga os filtros ficam em duas linhas de quatro colunas: busca (ocupando duas colunas), base e vendedor; cliente, referência, situação e **Limpar filtros**. O atalho **Atrasos sem justificativa** fica no rodapé da faixa.
- Em telas menores os filtros passam para três, duas e, no celular, uma coluna.
- Mostradores e filtros continuam ocultos nas telas Serviços e Agendamento de Entrega.
- Conferido em 1920, 1440, 1280, 1024, 800 e 390 pixels de largura, sem erros no console.
- O estilo e os scripts agora são chamados com o número da versão (`css/style.css?v=1.5`, `js/app.js?v=1.5` etc.). Assim o navegador não mistura a página nova com um estilo antigo guardado em cache. **A cada nova versão, troque esse número em `index.html`.**

---

## 11. Versão 1.6 — Carteira sem a coluna "Justificativa do atraso" (16/12/2026)

A tabela da **Carteira** (tela Pedidos) deixou de mostrar a coluna **Justificativa do atraso** e passou a ter 12 colunas. Nenhum dado foi apagado: a justificativa continua gravada no pedido e aparece:

- na **ficha do pedido**, etapa **Entrega**, em "Motivos do atraso". Quando o pedido está atrasado e sem justificativa, aparece **Justificativa pendente** em vermelho;
- no botão **Registrar justificativa** / **Editar justificativa**, logo abaixo da etapa Entrega. Ele abre a mesma janela de antes (motivo e categoria do atraso). Ao salvar, a ficha se atualiza na hora;
- no atalho **Atrasos sem justificativa**, que continua filtrando a Carteira;
- na exportação CSV e no relatório Excel, que mantêm a coluna.

A tabela **Prioridades de diligenciamento** do Dashboard continua com a coluna. Estilo e scripts passaram a ser chamados com `?v=1.6`.

---

## 12. Versão 1.7 — campo ATRASO: PRODUÇÃO RJ e PRODUÇÃO SP (21/12/2026)

A lista do campo **ATRASO**, que aparece na ficha do pedido e na janela de justificativa, ficou assim:

COMPRAS · AGENDAMENTO · ESTOQUE · **PRODUÇÃO RJ** · **PRODUÇÃO SP** · COMERCIAL · TRANSFERÊNCIA · CLIENTE · DILIGENCIAMENTO · EXPEDIÇÃO SP · EXPEDIÇÃO RJ · TRANSPORTE

- **Saíram:** PRODUÇÃO e EXPEDIÇÃO.
- **Entraram:** PRODUÇÃO RJ e PRODUÇÃO SP, no lugar da antiga PRODUÇÃO.

**Pedidos que já usavam as opções retiradas:** nenhum dado foi alterado. Em 21/12/2026 o Painel RJ tinha 7 pedidos com PRODUÇÃO (PVs 367890, 368508, 370402, 370644, 370901, 370906, 371116) e 3 com EXPEDIÇÃO (PVs 368743, 369378, 370269). O Painel PR não tinha nenhum. Nesses pedidos o campo mostra o valor como **"PRODUÇÃO (opção antiga)"** ou **"EXPEDIÇÃO (opção antiga)"**. O valor continua gravado mesmo quando outro campo do pedido é salvo. Para reclassificar, basta escolher a nova opção (PRODUÇÃO RJ/SP ou EXPEDIÇÃO RJ/SP) e salvar. A troca fica registrada no histórico do pedido.

A lista fica em `js/config.js` (`delayCategories`). Estilo e scripts passaram a ser chamados com `?v=1.7`.

---

## 13. Versão 1.9 — tema de Natal (23/12/2026)

Mesmo padrão visual do Painel de Faturamento, nos painéis RJ e PR: cabeçalho em degradê com filete limão, trenó com rastro dourado, pisca-pisca, neve, bolas, gorro no logotipo, pinheiros, presentes e rodapé “Boas festas!”.

- **Período:** aparece sozinho de 1º a 22 de dezembro, todo ano (alterado na versão 1.10; antes ia até 6 de janeiro).
- **Pausar:** o botão “Boas festas!”, no topo, para ou retoma os movimentos. A escolha vale para aquele navegador. Se o computador estiver configurado para reduzir animações, o tema já abre parado.
- **Desligar ou mudar as datas:** no início de `js/natal.js` (`ATIVO`, `INICIO` e `FIM`).
- **Ver fora de época:** acrescente `?natal=1` ao endereço (no Painel PR, `&natal=1`).
- **Arquivos:** `css/natal.css`, `js/natal.js` e as linhas que os chamam em `index.html`. O tema não lê nem grava pedidos.

---

## 14. Versão 1.10 — tema de Ano Novo (23/12/2026)

Mesmo padrão visual da versão de Ano Novo do Painel de Faturamento, nos painéis RJ e PR: balões com o ano velho virando o novo, fogos, confete, fio de luzes, estrelas, balões, champanhe, taças e a turma dançando no rodapé “Feliz 2027!”.

- **Período:** de 23 de dezembro a 6 de janeiro, todo ano. Em janeiro, os balões mostram só o ano novo. O ano é calculado pela data do computador.
- **Pausar:** botão “Feliz 2027!”, no topo. Usa a mesma preferência do tema de Natal, por navegador.
- **Desligar ou mudar as datas:** no início de `js/ano-novo.js` (`ATIVO`, `INICIO` e `FIM`). Para mudar o dia da troca, ajuste também o `FIM` em `js/natal.js`.
- **Ver fora de época:** `?anonovo=1` ou `?natal=1` no endereço (no Painel PR, `&anonovo=1` ou `&natal=1`).
- **Arquivos:** `css/ano-novo.css`, `js/ano-novo.js`, `js/natal.js` (datas) e as linhas que os chamam em `index.html`. O tema não lê nem grava pedidos.

---

## 15. Versão 1.11 — layout padrão (28/12/2026)

Os temas de Natal (1.9) e de Ano Novo (1.10) foram retirados dos painéis RJ e PR. O portal volta ao layout padrão e não muda mais em datas comemorativas.

- **O que mudou:** `index.html` deixou de chamar `css/natal.css`, `css/ano-novo.css`, `js/natal.js` e `js/ano-novo.js`. Os quatro arquivos continuam no repositório, sem uso.
- **Sem efeito:** as datas e os endereços `?natal=1` e `?anonovo=1` das seções 13 e 14 não valem mais.

---

## 16. Versão 1.12 — recado em nuvem (28/12/2026)

Uma nuvem com um recado bem-humorado aparece no canto da tela, uma única vez por navegador, para quem o cadastro indicar. Some com um clique ou depois de 25 segundos, e deixa de aparecer após 31/01/2027.

- **Ver a nuvem:** entre no portal com `?recado=1` no endereço (no Painel PR, `&recado=1`).
- **Retirar:** apague a linha que chama `js/recado.js` em `index.html`.
- O recado não lê nem grava pedidos.

---

## 17. Versão 1.13 — nuvem de hora em hora e tema de Halloween (29/12/2026)

Nos painéis RJ e PR.

- **Nuvem de mensagem:** aparece a cada hora cheia, no canto inferior direito, para quem entrou no portal. Quem abre no meio da hora vê a mensagem daquela hora, uma vez. Some com um clique ou em 20 segundos, e espera se houver uma caixa aberta. São 8 mensagens em rodízio, com uma versão neutra para quem usa o tema padrão.
- **Trocar as mensagens ou desligar a nuvem:** no início de `js/nuvem.js` (`HALLOWEEN`, `PADRAO` e `ATIVO`). Para ver na hora: `?nuvem=1` no endereço.
- **Tema de Halloween:** cada pessoa liga ou desliga no botão do topo; a escolha vale para aquele navegador. O vermelho de atraso e o verde de concluído não mudam.
- **Retirar o tema de todos:** `ATIVO = false` em `js/halloween.js`. Não há data para sair sozinho.
- **Arquivos:** `css/halloween.css`, `js/halloween.js`, `js/nuvem.js` e as linhas que os chamam em `index.html`. Nenhum lê nem grava pedidos.
