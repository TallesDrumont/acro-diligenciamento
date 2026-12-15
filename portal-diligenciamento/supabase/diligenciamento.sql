-- =====================================================================
-- ACRO | Diligenciamento — base compartilhada no Supabase do Ecossistema ACRO
-- ---------------------------------------------------------------------
-- Aplicado no projeto "ecossistema-acro" (sa-east-1) em 15/12/2026.
-- Usa os mesmos usuários e perfis do Ecossistema ACRO: entra quem tem a
-- área 'diligenciamento' liberada (função tem_acesso, do schema principal).
--
-- Tabelas próprias (não alteram nada do Ecossistema):
--   diligenciamento_estado   uma linha por painel (RJ, PR) com a base inteira
--                            em JSON, a revisão e quem gravou por último
--   diligenciamento_backups  cópias de segurança: a primeira gravação de cada
--                            dia e toda importação guardam a versão anterior
--                            (mantidas por 60 dias)
-- As tabelas não têm políticas de leitura: o acesso é só pelas funções dil_*,
-- que conferem o login e a área antes de ler ou gravar.
-- =====================================================================

create table if not exists public.diligenciamento_estado (
  painel              text primary key check (painel in ('RJ', 'PR')),
  revisao             bigint not null default 0,
  estado              jsonb not null default '{}'::jsonb,
  atualizado_em       timestamptz not null default now(),
  atualizado_por      uuid references auth.users (id) on delete set null,
  atualizado_por_nome text
);

create table if not exists public.diligenciamento_backups (
  id              bigserial primary key,
  painel          text not null check (painel in ('RJ', 'PR')),
  revisao         bigint not null,
  motivo          text not null,
  estado          jsonb not null,
  criado_em       timestamptz not null default now(),
  criado_por_nome text
);
create index if not exists diligenciamento_backups_painel_data on public.diligenciamento_backups (painel, criado_em desc);

alter table public.diligenciamento_estado  enable row level security;
alter table public.diligenciamento_backups enable row level security;
revoke all on public.diligenciamento_estado, public.diligenciamento_backups from anon, authenticated;
revoke all on sequence public.diligenciamento_backups_id_seq from anon, authenticated;

-- ---------- Acesso: login + área 'diligenciamento' ----------
create or replace function public.dil_verificar_acesso(p_painel text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Entre com o e-mail e o código do Ecossistema ACRO.' using errcode = '28000';
  end if;
  if not tem_acesso('diligenciamento') then
    raise exception 'Seu perfil não tem acesso ao Diligenciamento. Fale com o administrador.' using errcode = '42501';
  end if;
  if p_painel is null or p_painel not in ('RJ', 'PR') then
    raise exception 'Painel inválido.' using errcode = '22023';
  end if;
end $$;

-- ---------- Leitura da base do painel ----------
create or replace function public.dil_carregar(p_painel text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.diligenciamento_estado;
begin
  perform dil_verificar_acesso(p_painel);
  select * into r from diligenciamento_estado where painel = p_painel;
  if not found or r.revisao = 0 then
    return jsonb_build_object('revisao', 0, 'estado', null, 'usuario', eu_nome());
  end if;
  return jsonb_build_object('revisao', r.revisao, 'estado', r.estado, 'atualizado_em', r.atualizado_em,
                            'atualizado_por', r.atualizado_por_nome, 'usuario', eu_nome());
end $$;

-- ---------- Consulta leve: só a revisão (para saber se alguém gravou) ----------
create or replace function public.dil_revisao(p_painel text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.diligenciamento_estado;
begin
  perform dil_verificar_acesso(p_painel);
  select * into r from diligenciamento_estado where painel = p_painel;
  if not found then return jsonb_build_object('revisao', 0); end if;
  return jsonb_build_object('revisao', r.revisao, 'atualizado_em', r.atualizado_em, 'atualizado_por', r.atualizado_por_nome);
end $$;

-- ---------- Gravação com controle de revisão ----------
-- p_revisao_base: a revisão que o navegador carregou. Se outra pessoa gravou
-- depois disso, nada é gravado e a resposta traz conflito = true.
-- p_motivo: preenchido nas importações e envios de base (gera cópia de segurança).
create or replace function public.dil_salvar(p_painel text, p_revisao_base bigint, p_estado jsonb, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r      public.diligenciamento_estado;
  v_nova bigint;
  v_nome text := coalesce(eu_nome(), 'Não identificado');
  v_hoje timestamptz := (date_trunc('day', now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo';
begin
  perform dil_verificar_acesso(p_painel);
  if p_estado is null or jsonb_typeof(p_estado -> 'orders') is distinct from 'array' then
    raise exception 'Estrutura inválida: lista de pedidos ausente.' using errcode = '22023';
  end if;
  if pg_column_size(p_estado) > 40 * 1024 * 1024 then
    raise exception 'Base grande demais para gravar (limite de 40 MB).' using errcode = '54000';
  end if;

  insert into diligenciamento_estado (painel) values (p_painel) on conflict (painel) do nothing;
  select * into r from diligenciamento_estado where painel = p_painel for update;  -- uma gravação por vez

  if r.revisao <> coalesce(p_revisao_base, -1) then
    return jsonb_build_object('conflito', true, 'revisao', r.revisao, 'atualizado_por', r.atualizado_por_nome, 'atualizado_em', r.atualizado_em);
  end if;

  -- Cópia de segurança da versão anterior: na primeira gravação do dia e em toda importação.
  if r.revisao > 0 and (p_motivo is not null or not exists (
       select 1 from diligenciamento_backups b where b.painel = p_painel and b.criado_em >= v_hoje)) then
    insert into diligenciamento_backups (painel, revisao, motivo, estado, criado_por_nome)
    values (p_painel, r.revisao, coalesce(left(p_motivo, 200), 'Cópia diária automática'), r.estado, v_nome);
    delete from diligenciamento_backups where painel = p_painel and criado_em < now() - interval '60 days';
  end if;

  v_nova := r.revisao + 1;
  update diligenciamento_estado
     set revisao = v_nova,
         estado = jsonb_set(p_estado, '{revision}', to_jsonb(v_nova)),
         atualizado_em = now(), atualizado_por = auth.uid(), atualizado_por_nome = v_nome
   where painel = p_painel;
  return jsonb_build_object('conflito', false, 'revisao', v_nova, 'atualizado_em', now(), 'atualizado_por', v_nome);
end $$;

-- ---------- Cópias de segurança ----------
create or replace function public.dil_backups(p_painel text)
returns table (id bigint, revisao bigint, motivo text, criado_em timestamptz, criado_por_nome text, pedidos int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform dil_verificar_acesso(p_painel);
  return query
    select b.id, b.revisao, b.motivo, b.criado_em, b.criado_por_nome, coalesce(jsonb_array_length(b.estado -> 'orders'), 0)
      from diligenciamento_backups b where b.painel = p_painel order by b.criado_em desc limit 100;
end $$;

create or replace function public.dil_backup(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b public.diligenciamento_backups;
begin
  select * into b from diligenciamento_backups where id = p_id;
  if not found then raise exception 'Cópia de segurança não encontrada.'; end if;
  perform dil_verificar_acesso(b.painel);
  return jsonb_build_object('painel', b.painel, 'revisao', b.revisao, 'motivo', b.motivo, 'criado_em', b.criado_em, 'estado', b.estado);
end $$;

-- ---------- Permissões: só usuários logados executam ----------
revoke all on function public.dil_verificar_acesso(text), public.dil_carregar(text), public.dil_revisao(text),
  public.dil_salvar(text, bigint, jsonb, text), public.dil_backups(text), public.dil_backup(bigint) from public, anon;
grant execute on function public.dil_verificar_acesso(text), public.dil_carregar(text), public.dil_revisao(text),
  public.dil_salvar(text, bigint, jsonb, text), public.dil_backups(text), public.dil_backup(bigint) to authenticated;
