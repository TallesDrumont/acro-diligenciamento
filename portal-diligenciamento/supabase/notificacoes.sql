-- =====================================================================
-- ACRO | Diligenciamento — "Ciente" das notificações de entrega (v1.8)
-- ---------------------------------------------------------------------
-- Uma linha por usuário, pedido, previsão de entrega e faixa de aviso.
-- Tabela nova: não altera a base de pedidos nem o Ecossistema ACRO.
-- Sem políticas de leitura: o acesso é só pelas funções abaixo, e cada
-- usuário lê e grava apenas as próprias linhas.
-- =====================================================================
create table if not exists public.diligenciamento_ciencias (
  usuario   uuid not null references auth.users (id) on delete cascade,
  painel    text not null check (painel in ('RJ', 'PR')),
  pedido_id text not null check (length(pedido_id) between 1 and 100),
  prazo     date not null,
  faixa     smallint not null check (faixa between 0 and 90),
  criado_em timestamptz not null default now(),
  primary key (usuario, painel, pedido_id, prazo, faixa)
);
alter table public.diligenciamento_ciencias enable row level security;
revoke all on public.diligenciamento_ciencias from anon, authenticated;

create or replace function public.dil_ciencias(p_painel text)
returns table (pedido_id text, prazo date, faixa smallint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform dil_verificar_acesso(p_painel);
  return query select c.pedido_id, c.prazo, c.faixa from diligenciamento_ciencias c
    where c.usuario = auth.uid() and c.painel = p_painel and c.prazo >= current_date - 1;
end $$;

create or replace function public.dil_ciente(p_painel text, p_pedido text, p_prazo date, p_faixa int, p_ciente boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform dil_verificar_acesso(p_painel);
  if p_ciente then
    insert into diligenciamento_ciencias (usuario, painel, pedido_id, prazo, faixa)
    values (auth.uid(), p_painel, p_pedido, p_prazo, p_faixa) on conflict do nothing;
  else
    delete from diligenciamento_ciencias c where c.usuario = auth.uid() and c.painel = p_painel
      and c.pedido_id = p_pedido and c.prazo = p_prazo and c.faixa = p_faixa;
  end if;
end $$;

revoke all on function public.dil_ciencias(text), public.dil_ciente(text, text, date, int, boolean) from public, anon;
grant execute on function public.dil_ciencias(text), public.dil_ciente(text, text, date, int, boolean) to authenticated;
