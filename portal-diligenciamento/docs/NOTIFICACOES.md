# Versão 1.8 — notificações de prazo de entrega (23/12/2026)

**Central de notificações:** o sino no topo mostra quantos pedidos em aberto estão perto da data prevista de entrega. Há duas faixas: **de 4 a 7 dias** e **até 3 dias** (inclui os que vencem hoje). Cada aviso tem **Ver pedido** e **Ciente**.

**Aviso do Windows:** cada pessoa ativa no próprio navegador, dentro da central. O aviso sai uma vez por pedido em cada faixa. O portal precisa estar aberto em uma aba, que pode ficar minimizada.

**Regras**
- O vendedor vê só os seus pedidos. Administrador e diligenciamento veem todos.
- O **Ciente** vale só para quem clicou e fica gravado na base compartilhada. O pedido volta a avisar na faixa seguinte ou se a previsão de entrega mudar.
- Não geram aviso: pedidos finalizados, faturados, cancelados, com data de finalização preenchida ou já em atraso. A central mostra só a quantidade em atraso, com atalho para a lista.
- O login é ligado ao vendedor pelo nome. O login ROMULO SILVA está ligado ao vendedor RÔMULO PESTANA.

**Onde ajustar:** início de `js/notifications.js` (`deadlineAlerts`): dias, papéis que veem todos e nomes diferentes entre login e pedido. O estilo está em `css/notifications.css` e a tabela do Ciente em `supabase/notificacoes.sql`. Estilo e scripts passaram a ser chamados com `?v=1.8`.
