# Publicação passo a passo (100% gratuita)

São duas partes independentes:

- **Parte 1, publicar o site (GitHub Pages):** gera um endereço `https://…github.io/…` que abre em qualquer navegador, inclusive no celular.
- **Parte 2, sincronizar os dados (Google Apps Script):** opcional. Faz todos os computadores enxergarem a mesma base.

Nenhuma das duas pede cartão de crédito.

---

## Parte 1 — Publicar o site no GitHub Pages

Leva cerca de 10 minutos e não exige instalar nenhum programa.

1. **Crie uma conta gratuita** em <https://github.com/signup>. Se já tiver uma, entre nela.
2. **Crie o repositório:** clique em **+** (canto superior direito) → **New repository**.
   - *Repository name:* `acro-diligenciamento`. Esse nome entra no endereço do site.
   - Marque **Public**. O plano gratuito do GitHub Pages exige repositório público, e por isso o código não contém dados.
   - Clique em **Create repository**.
3. **Envie os arquivos:** na página do repositório, clique no link **uploading an existing file**.
   - Abra a pasta do portal no seu computador, selecione **todo o conteúdo** (`index.html`, `README.md` e as pastas `css`, `js`, `data`, `assets`, `docs`, `apps-script`) e arraste para a página.
   - Espere o envio terminar e clique em **Commit changes**.
   - Confira se o `index.html` ficou na raiz do repositório, e não dentro de uma subpasta.
4. **Ative o Pages:** abra **Settings** → **Pages** (menu à esquerda).
   - Em *Build and deployment* → *Source*, escolha **Deploy from a branch**.
   - Em *Branch*, escolha **main** e a pasta **/ (root)** e clique em **Save**.
5. **Aguarde de 1 a 2 minutos** e recarregue a página de Settings → Pages. Aparece o endereço do site, por exemplo
   `https://SEU-USUARIO.github.io/acro-diligenciamento/`.
6. **Teste** o endereço no computador e no celular. Para ter um atalho com ícone no celular, use o menu do navegador → **Adicionar à tela inicial**.

### Atualizar o site depois

- **Um arquivo:** abra o arquivo no GitHub → ícone de lápis (**Edit**) → altere → **Commit changes**.
- **Vários arquivos:** **Add file → Upload files**, arraste os arquivos novos. Os de mesmo nome são substituídos. Depois clique em **Commit changes**.
- O site é republicado sozinho em 1 a 2 minutos. Nos computadores, recarregue com `Ctrl+F5`.

### Alternativas gratuitas equivalentes

Qualquer hospedagem de site estático serve, porque o portal é só um conjunto de arquivos:

- **Cloudflare Pages:** <https://pages.cloudflare.com>. Plano gratuito, permite repositório privado.
- **Netlify Drop:** <https://app.netlify.com/drop>. Basta arrastar a pasta; plano gratuito.
- **Rede interna:** copie a pasta para um compartilhamento de rede e abra o `index.html`.

> Se a empresa preferir **não** deixar o código público, use o Cloudflare Pages com um repositório privado.
> Os dados não ficam no código em nenhum dos casos.

---

## Parte 2 — Sincronização gratuita entre computadores (Google Apps Script)

Sem esta parte, cada navegador guarda a própria base (modo local). Com ela, a base fica em um arquivo do seu
Google Drive e todos trabalham sobre os mesmos dados. Prefira uma conta Google corporativa ou uma conta
criada para o setor, porque o arquivo de dados fica no Drive dessa conta.

### 2.1 Criar o script

1. Acesse <https://script.google.com> com a conta escolhida → **Novo projeto**.
   - *Opcional, para ter uma planilha-espelho:* em vez disso, crie uma Planilha Google e use **Extensões → Apps Script**.
     A cada gravação, o script atualiza a aba **Pedidos** com as 28 colunas.
2. Apague o conteúdo do editor, cole o conteúdo de `apps-script/Code.gs` e salve (ícone de disquete).
   Dê um nome ao projeto, por exemplo `ACRO Diligenciamento – Sincronização`.

### 2.2 Definir a chave de acesso

3. Clique em **⚙ Configurações do projeto** (menu à esquerda) → role até **Propriedades do script** → **Adicionar propriedade do script**.
   - *Propriedade:* `ACCESS_KEY`
   - *Valor:* uma senha longa criada por você, por exemplo `Acro-Dilig-2026-x7Pq9`. Repasse essa chave apenas à equipe.
   - Clique em **Salvar propriedades do script**.

### 2.3 Publicar como App da Web

4. Clique em **Implantar → Nova implantação** → ícone de engrenagem → **App da Web**.
   - *Executar como:* **Eu**.
   - *Quem pode acessar:* **Qualquer pessoa**. O portal chama o script sem login do Google; a proteção é a chave de acesso.
   - Clique em **Implantar** → **Autorizar acesso** → escolha a conta → **Avançado → Acessar (não seguro)** → **Permitir**.
     O aviso aparece porque o script é seu e não foi verificado pelo Google. É o procedimento normal.
5. Copie a **URL do app da Web**, que termina em `/exec`.

### 2.4 Conectar o portal

6. Abra o portal → **⚙ Dados e sincronização** → cole a URL e a chave → **Testar conexão** → **Salvar e conectar**.
7. Para levar os dados que já estão no navegador para a nuvem: **Enviar dados deste navegador para a nuvem**.
8. Nos outros computadores, repita o passo 6. A URL pode ficar fixa para todos em `js/config.js` (`syncUrl`).
   A chave **nunca** vai no código; cada pessoa digita uma vez e ela fica guardada no navegador.

### 2.5 Atualizar o script sem mudar a URL

**Implantar → Gerenciar implantações → ✏️ Editar → Versão: Nova versão → Implantar.** A URL continua a mesma.

### Painéis RJ e PR

O mesmo script atende os dois painéis. Cada um grava o seu arquivo (`ACRO-diligenciamento-dados-RJ.json` e `…-PR.json`)
e o seu backup diário, e, se houver planilha vinculada, a sua aba (`Pedidos RJ` e `Pedidos PR`). Basta conectar
a mesma URL e a mesma chave nos dois painéis.

### Limites do plano gratuito

As cotas gratuitas do Google Apps Script atendem com folga uma equipe de diligenciamento: cada gravação leva
de 1 a 3 segundos e não há cobrança. Se o Google ficar fora do ar, o portal abre a última cópia local
somente para leitura e bloqueia gravações até a conexão voltar, para não perder dados.

---

## Teste rápido após publicar

1. Abra o site → **⚙ Dados e sincronização** → **Importar backup** (arquivo do portal antigo).
2. Confira os indicadores (Registros, Em aberto, Em atraso, Concluídos, Entregas no prazo) com o portal antigo na mesma data de referência.
3. Abra um pedido, edite e salve → **Ver histórico de alterações**.
4. No celular, abra o menu ☰ e navegue entre as telas.
5. Clique em **Painel PR**, importe o arquivo do PR e confira se os pedidos do RJ não aparecem lá. Depois volte com **Painel RJ**.
