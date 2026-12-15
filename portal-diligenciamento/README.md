# ACRO | Diligenciamento de Pedidos

Portal web para o setor de diligenciamento: do pedido à entrega, com as prioridades à vista.
Recriação gratuita do portal antigo (`acro-diligenciamento-gerencial.talles-drumont.chatgpt.site`),
feita só com HTML, CSS e JavaScript puros. Não tem servidor pago nem etapa de compilação.
Desde a versão 1.2 a base fica no banco gratuito do **Ecossistema ACRO** (Supabase), com a mesma entrada
(e-mail e código) da equipe.

---

## 1. Como abrir (sem instalar nada)

| Situação | O que fazer |
|---|---|
| Testar no seu computador | Dê dois cliques em `index.html`. Ele abre em qualquer navegador (Chrome, Edge, Firefox ou Safari). |
| Acessar de qualquer lugar, inclusive no celular | Publique no GitHub Pages (gratuito). Veja o [passo a passo](docs/PUBLICACAO.md). |

Na primeira abertura a base está vazia. Para carregar os dados, clique em **⚙ Dados e sincronização** e escolha uma das opções:

- **Importar backup**: use o arquivo `ACRO-backup-pedidos.json` gerado no portal antigo (botão “Exportar backup”, no fim da página antiga). A seção 5 explica como levar também as Transferências Virtuais.
- **Importar relatório completo** (recomendado): use o arquivo `ACRO-relatorio-completo-….xlsx`, gerado pelo botão “Baixar relatório Excel” do portal antigo. Ele traz a base inteira: pedidos, histórico, excluídos, Transferências Virtuais e Agendamento. Veja a seção 5.
- **Importar planilha**: use a planilha de diligenciamento (aba `Diligenciamento`, cabeçalho na linha 8, 28 colunas).
- Ou cadastre os pedidos em **+ Novo pedido**.

### Dois painéis: RJ e PR

Como no portal antigo, cada filial tem o seu painel, com **base de dados própria**. Pedidos, histórico, excluídos e transferências de um painel não aparecem no outro.

| Painel | Endereço | Diferenças |
|---|---|---|
| **Painel RJ** (padrão) | `index.html` | Vendedores da equipe RJ, transferências “NO RIO” e tela de Agendamento de Entrega |
| **Painel PR** | `pr.html` (atalho para `index.html?painel=PR`) | Vendedora GISELE TEIXEIRA, transferências “NO PR”, base iniciada em 03/11/2026 e sem Agendamento |

O botão **Painel PR** / **Painel RJ** do menu lateral alterna entre eles. Os dois perfis ficam configurados em `js/config.js` (`ACRO_PANELS`).

## 2. Onde ficam os dados

**Base compartilhada (padrão desde a versão 1.2).** Os pedidos de cada painel ficam no banco do Ecossistema ACRO
(projeto Supabase `ecossistema-acro`), nas tabelas `diligenciamento_estado` e `diligenciamento_backups`, criadas por
`supabase/diligenciamento.sql`. Elas não alteram nada do Ecossistema.

- **Entrada:** o mesmo e-mail e código do Ecossistema ACRO. Como os dois portais ficam em `tallesdrumont.github.io`, quem já entrou no Ecossistema entra direto aqui.
- **Quem acessa:** só perfis ativos com a área **diligenciamento** liberada. O banco confere a cada leitura e gravação; a chave pública em `js/config.js` sozinha não dá acesso a nada.
- **Toda alteração fica gravada:** cada gravação vai para o banco e o histórico registra o nome de quem alterou.
- **Duas pessoas ao mesmo tempo:** cada gravação confere a revisão. Se outra pessoa gravou antes, nada se perde: o portal avisa quem gravou e pede para clicar em **Atualizar pedidos**.
- **Atualização automática:** a cada 45 segundos o portal confere se alguém gravou e atualiza a tela (se você estiver editando, ele só avisa).
- **Cópias de segurança:** o banco guarda a versão anterior na primeira gravação de cada dia e antes de cada importação, por 60 dias. Elas aparecem em **⚙ Dados e sincronização → Cópias de segurança no banco**, com botão para baixar.
- **Sem internet:** o portal mostra a última cópia guardada no navegador, sem permitir gravar, e volta sozinho quando a conexão retorna.
- **Primeira entrada num navegador que tinha base local:** se a base compartilhada estiver vazia, o portal oferece enviar os pedidos salvos naquele navegador.

Para voltar aos modos antigos, deixe `supabase.url` vazio em `js/config.js`:

| Modo | Como funciona | Quando usar |
|---|---|---|
| **Local** | Os dados ficam no próprio navegador (`localStorage`). Cada computador tem a sua base. | Uso individual ou testes. Faça backup diário em “Exportar backup”. |
| **Nuvem gratuita** | Os dados ficam em um arquivo JSON no **seu Google Drive**, gravado por um script do Google Apps Script (gratuito e sem cartão). Todos os computadores veem a mesma base. | Uso pela equipe. A configuração leva cerca de 10 minutos e está na [Parte 2 do guia](docs/PUBLICACAO.md#parte-2--sincronização-gratuita-entre-computadores-google-apps-script). |

No modo nuvem, cada gravação confere a versão da base. Se outra pessoa salvou antes de você,
o portal recusa a gravação sem perder nada e pede para clicar em **Atualizar pedidos**. É o mesmo
comportamento do portal antigo. O script também guarda um backup diário automático no Drive
e mantém os 30 últimos.

## 3. Estrutura do projeto

```
index.html            Página única com o layout (menu, filtros, telas e caixas de diálogo) — Painel RJ
pr.html               Atalho para o Painel PR (mesma página, base própria)
css/style.css         Identidade visual ACRO, layout responsivo e regras de impressão
js/config.js          ← ARQUIVO DE AJUSTES: vendedores, bases, situações, colunas, logotipo, URL da nuvem e painéis RJ/PR
js/core.js            Regras de negócio puras: datas, classificação, atraso, prioridade, alertas
js/store.js           Gravação (base compartilhada, local ou Apps Script), revisão, histórico e responsável
js/shared-store.js    Base compartilhada: entrada com o login do Ecossistema ACRO, leitura, cópias de segurança
js/app.js             Telas: indicadores, funil, pedidos, serviços, qualidade e base de 28 colunas
js/detail.js          Ficha do pedido (6 etapas), histórico e Transferência Virtual
js/forms.js           Novo pedido, edição, justificativa, exclusão/restauração e alertas
js/schedule.js        Agendamento de Entrega (agora editável)
js/reports.js         Relatório Excel completo e dashboard gerencial (imprimir/PDF)
js/report-import.js   Leitura do Relatório completo (.xlsx do portal antigo ou do novo) para atualizar a base
js/data-tools.js      Backup, importação de backup antigo, planilha Excel e sincronização
js/main.js            Inicialização e eventos
data/agendamento.js   Lista inicial de agendamento (sem credenciais nem dados pessoais)
supabase/diligenciamento.sql  Tabelas e funções da base compartilhada (já aplicadas no projeto ecossistema-acro)
assets/vendor/        Biblioteca supabase-js 2.45.4 (a mesma do Ecossistema ACRO, licença MIT)
apps-script/Code.gs   Alternativa antiga: sincronização pelo Google Drive (não usada com a base compartilhada)
assets/               Ícone e, se desejar, o logotipo (veja abaixo)
docs/PUBLICACAO.md    Passo a passo de publicação e sincronização
docs/ENTREGA.md       Funcionalidades recriadas, pendências, adaptações e divergências
```

## 4. Como atualizar o portal

**Ajustes simples** (vendedor novo, base nova, situação nova, logotipo): edite `js/config.js`.
- Vendedores: lista `sellers` (Painel RJ) e `ACRO_PANELS.PR.sellers` (Painel PR).
- Logotipo: copie o arquivo para `assets/logo.png` e preencha `logoUrl: 'assets/logo.png'`.
- URL da nuvem para toda a equipe: preencha `syncUrl`. A chave de acesso **não** vai no código: cada pessoa a informa uma vez na tela.

**Publicar a alteração:** no GitHub, abra o arquivo, clique no lápis (✏️ Edit), salve com **Commit changes**
e aguarde de 1 a 2 minutos. O GitHub Pages republica sozinho. Nos computadores, recarregue a página com `Ctrl+F5`.

**Os dados não são afetados** por atualizações do código, porque ficam no navegador ou no Google Drive, fora dos arquivos do site.

## 5. Atualizar a base a partir do portal antigo

### 5.1 Pelo Relatório completo (recomendado)

1. No portal antigo, clique em **Baixar relatório Excel**. O arquivo se chama `ACRO-relatorio-completo-AAAAMMDDTHHMMSSZ.xlsx`.
2. No portal novo, abra o painel certo (RJ ou PR) e clique em **⚙ Dados e sincronização → Importar relatório completo**.
3. Escolha o modo:
   - **Substituir** (padrão): a base do painel passa a ser exatamente a do relatório. Use enquanto o portal antigo ainda for o sistema oficial.
   - **Mesclar**: os pedidos do relatório atualizam os equivalentes (mesmo identificador ou mesmo PV + cliente) e os pedidos que só existem no portal novo são mantidos. Histórico, excluídos, transferências e agendamento são somados sem duplicar.
4. Confira o resumo (quantidade de pedidos, histórico, excluídos, Transferências Virtuais e agendamento) e confirme.

O que é importado de cada aba:

| Aba do relatório | No portal novo |
|---|---|
| Pedidos | Pedidos ativos, com todas as colunas do cadastro. As colunas calculadas (situação, etapa, dias de atraso) são recalculadas pelo portal |
| Histórico | Histórico de alterações de cada pedido (antes → depois). A **promessa original** de cada pedido é a primeira previsão de entrega registrada nele |
| Registros excluídos | Pedidos excluídos, com os dados que tinham no momento da exclusão (recuperados do histórico), prontos para restaurar |
| Transferências | Vínculos de Transferência Virtual |
| Agendamento | Portais e contatos. **Logins e senhas nunca são importados** |
| Atualizações locais e Relatório | Apenas conferência (não são gravadas) |

Se a base já tiver pedidos, o portal baixa um backup `.json` dela antes de importar. O arquivo também é aceito pelo botão **Importar planilha** (o portal reconhece o relatório sozinho).
O relatório gerado pelo portal novo também pode ser importado, o que serve para levar a base de um navegador para outro.

> **Atenção ao publicar no GitHub:** a pasta `basededados/` e qualquer relatório `.xlsx` ou backup `.json` contêm pedidos, clientes e notas fiscais. **Nunca envie esses arquivos para o repositório**, que é público. Envie só os arquivos do site (seção 3).

### 5.2 Pelo backup JSON (com Transferências Virtuais)

O botão “Exportar backup” do portal antigo leva pedidos e alterações, mas **não** leva o vínculo das
Transferências Virtuais. Para levar tudo, abra o portal antigo no Chrome, pressione `F12`, abra a aba **Console**,
cole o código abaixo e pressione Enter. Ele só lê os dados e baixa um arquivo; não altera nada.

```js
(() => { const s = cloudStore.snapshot; const blob = new Blob([JSON.stringify({ format: 'acro-local-v1', orders: s.orders, edits: s.edits, transferFlows: s.transferFlows }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ACRO-backup-completo.json'; a.click(); })();
```

Depois, no portal novo, use **⚙ Dados e sincronização → Importar backup** com esse arquivo.

**Painel PR:** no portal antigo, abra o Painel PR **no mesmo computador e navegador onde a equipe PR trabalha**, porque lá os dados ficavam só no navegador. Clique em “Transferir dados entre endereços → Exportar dados locais”, que gera o arquivo `diligenciamentoPR-dados-locais.json`. No portal novo, abra o **Painel PR** e importe esse arquivo em **⚙ Dados e sincronização → Importar backup**.

## 6. Requisitos

- Um navegador atual, no computador ou no celular.
- Internet só é necessária para: (a) gerar ou importar arquivos Excel, porque a biblioteca SheetJS é carregada
  de `cdn.sheetjs.com` sob demanda; (b) o modo nuvem. O restante funciona sem conexão.

## 7. Segurança e privacidade

- O GitHub Pages gratuito exige **repositório público**. Por isso o código **não contém nenhum pedido, cliente ou credencial**:
  os dados entram depois, pela tela, e ficam no navegador ou no seu Google Drive.
- Não publique a pasta `basededados/` nem relatórios e backups: eles contêm a base de pedidos.
- Com a base compartilhada, os pedidos ficam no banco do Ecossistema ACRO e só são lidos depois da entrada com e-mail e código. Para dar ou tirar acesso, use a administração de usuários do Ecossistema ACRO (área **diligenciamento** do perfil).
- Ao clicar em **Sair da conta**, a cópia da base guardada naquele navegador é apagada.
- Logins e senhas de portais de clientes **não** são armazenados. Use um gerenciador de senhas da empresa.
- A identificação do responsável é declarada, sem login, como no portal antigo.
- No modo nuvem, só quem tem a **chave de acesso** lê ou grava os dados.
