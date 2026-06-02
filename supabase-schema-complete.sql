-- ============================================
-- SCHEMA COMPLETO PARA PAP & FCT Archive
-- Execute este script no SQL Editor do Supabase
-- ============================================

-- 1. Extensões necessárias
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- 2. Tipo ENUM para roles
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('admin','professor','aluno_inicial','aluno_final');
  end if;
end$$;

-- 3. Tabela de perfis (ligada a auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text unique,
  role user_role not null default 'aluno_inicial',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Função para atualizar updated_at
create or replace function public.handle_profile_updated()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end$$;

-- Trigger para updated_at
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated
before update on public.profiles
for each row execute procedure public.handle_profile_updated();

-- RLS para profiles
alter table public.profiles enable row level security;

-- Políticas RLS para profiles
drop policy if exists "profiles_read_all_auth" on public.profiles;
create policy "profiles_read_all_auth"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (
  auth.uid() = id
  and (select role from public.profiles where id = auth.uid()) in ('aluno_inicial','aluno_final','professor','admin')
);

-- Função para verificar se é admin
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
$$;

drop policy if exists "profiles_update_role_admin_only" on public.profiles;
create policy "profiles_update_role_admin_only"
on public.profiles for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 4. Tabela de alunos
create table if not exists public.alunos (
  idaluno bigserial primary key,
  nome text not null,
  email text unique,
  curso text,
  ano_letivo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Função para atualizar updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end$$;

-- Trigger para alunos
drop trigger if exists trg_alunos_updated on public.alunos;
create trigger trg_alunos_updated
before update on public.alunos
for each row execute procedure public.touch_updated_at();

-- 5. Tabela de PAPs
create table if not exists public.paps (
  idpap bigserial primary key,
  titulo text not null,
  ano int2 not null,
  idaluno bigint null references public.alunos(idaluno) on delete set null on update cascade,
  area text,
  descricao text,
  relatorio_path text,
  nota int2,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger para PAPs
drop trigger if exists trg_paps_updated on public.paps;
create trigger trg_paps_updated
before update on public.paps
for each row execute procedure public.touch_updated_at();

-- Índices para PAPs
create index if not exists idx_paps_ano on public.paps(ano desc);
create index if not exists idx_paps_area on public.paps(area);
create index if not exists idx_paps_idaluno on public.paps(idaluno);

-- Full-text search para PAPs
alter table public.paps
  add column if not exists search_tsv tsvector generated always as (
    setweight(to_tsvector('portuguese', coalesce(titulo,'')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(area,'')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(descricao,'')), 'C')
  ) stored;

create index if not exists idx_paps_tsv on public.paps using gin (search_tsv);

-- 6. Tabela de FCTs
create table if not exists public.fcts (
  idfct bigserial primary key,
  titulo text not null,
  ano int2 not null,
  idaluno bigint null references public.alunos(idaluno) on delete set null on update cascade,
  area text,
  descricao text,
  relatorio_path text,
  nota int2,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger para FCTs
drop trigger if exists trg_fcts_updated on public.fcts;
create trigger trg_fcts_updated
before update on public.fcts
for each row execute procedure public.touch_updated_at();

-- Índices para FCTs
create index if not exists idx_fcts_ano on public.fcts(ano desc);
create index if not exists idx_fcts_area on public.fcts(area);
create index if not exists idx_fcts_idaluno on public.fcts(idaluno);

-- Full-text search para FCTs
alter table public.fcts
  add column if not exists search_tsv tsvector generated always as (
    setweight(to_tsvector('portuguese', coalesce(titulo,'')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(area,'')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(descricao,'')), 'C')
  ) stored;

create index if not exists idx_fcts_tsv on public.fcts using gin (search_tsv);

-- 7. Função para upsert aluno
create or replace function public.upsert_aluno(_nome text, _email text)
returns bigint
language plpgsql
as $$
declare
  _idaluno bigint;
begin
  if coalesce(_email,'') <> '' then
    select idaluno into _idaluno from public.alunos where email = _email limit 1;
  end if;
  if _idaluno is null and coalesce(_nome,'') <> '' then
    select idaluno into _idaluno from public.alunos where nome = _nome limit 1;
  end if;
  if _idaluno is null then
    insert into public.alunos (nome, email) values (coalesce(_nome,''), nullif(_email,'')) returning idaluno into _idaluno;
  end if;
  return _idaluno;
end$$;

-- 8. Views para API
create or replace view public.paps_api as
select
  p.idpap,
  p.titulo,
  p.ano,
  a.nome as aluno,
  p.area,
  p.descricao,
  p.relatorio_path as relatorio_url,
  p.nota as nota_pap
from public.paps p
left join public.alunos a on a.idaluno = p.idaluno;

create or replace view public.fcts_api as
select
  f.idfct,
  f.titulo,
  f.ano as anoletivo_fcts,
  a.nome as aluno,
  f.area,
  f.descricao,
  f.relatorio_path as relatorio_url,
  f.nota as nota_fct
from public.fcts f
left join public.alunos a on a.idaluno = f.idaluno;

create or replace view public.projects_api as
select
  p.idpap as id,
  'PAP'::text as tipo,
  p.titulo,
  a.nome as aluno,
  p.ano as ano,
  p.area,
  p.descricao as ideia,
  p.relatorio_path as relatorioUrl,
  p.nota as nota
from public.paps p
left join public.alunos a on a.idaluno = p.idaluno
union all
select
  f.idfct as id,
  'FCT'::text as tipo,
  f.titulo,
  a.nome as aluno,
  f.ano as ano,
  f.area,
  f.descricao as ideia,
  f.relatorio_path as relatorioUrl,
  f.nota as nota
from public.fcts f
left join public.alunos a on a.idaluno = f.idaluno;

-- 9. RLS para tabelas de domínio
alter table public.alunos enable row level security;
alter table public.paps enable row level security;
alter table public.fcts enable row level security;

-- Função para verificar se é professor
create or replace function public.is_professor() returns boolean
language sql stable as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'professor')
$$;

-- Políticas de leitura (público)
drop policy if exists "alunos_read_all" on public.alunos;
create policy "alunos_read_all" on public.alunos for select using (true);

drop policy if exists "paps_read_all" on public.paps;
create policy "paps_read_all" on public.paps for select using (true);

drop policy if exists "fcts_read_all" on public.fcts;
create policy "fcts_read_all" on public.fcts for select using (true);

-- Políticas de escrita (apenas professores)
drop policy if exists "alunos_write_prof" on public.alunos;
create policy "alunos_write_prof" on public.alunos
for insert to authenticated with check (public.is_professor());

drop policy if exists "alunos_update_prof" on public.alunos;
create policy "alunos_update_prof" on public.alunos
for update to authenticated using (public.is_professor()) with check (public.is_professor());

drop policy if exists "alunos_delete_prof" on public.alunos;
create policy "alunos_delete_prof" on public.alunos
for delete to authenticated using (public.is_professor());

drop policy if exists "paps_write_prof" on public.paps;
create policy "paps_write_prof" on public.paps
for insert to authenticated with check (public.is_professor());

drop policy if exists "paps_update_prof" on public.paps;
create policy "paps_update_prof" on public.paps
for update to authenticated using (public.is_professor()) with check (public.is_professor());

drop policy if exists "paps_delete_prof" on public.paps;
create policy "paps_delete_prof" on public.paps
for delete to authenticated using (public.is_professor());

drop policy if exists "fcts_write_prof" on public.fcts;
create policy "fcts_write_prof" on public.fcts
for insert to authenticated with check (public.is_professor());

drop policy if exists "fcts_update_prof" on public.fcts;
create policy "fcts_update_prof" on public.fcts
for update to authenticated using (public.is_professor()) with check (public.is_professor());

drop policy if exists "fcts_delete_prof" on public.fcts;
create policy "fcts_delete_prof" on public.fcts
for delete to authenticated using (public.is_professor());

-- 10. Função de pesquisa
create or replace function public.search_projects(_q text, _tipo text default null, _ano int default null, _area text default null)
returns table(
  id bigint,
  tipo text,
  titulo text,
  aluno text,
  ano int,
  area text,
  ideia text,
  relatorioUrl text,
  nota int2
) language sql stable as $$
  with base as (
    select * from public.projects_api
  )
  select * from base
  where
    (_tipo is null or _tipo = '' or lower(tipo) = lower(_tipo))
    and (_ano is null or ano = _ano)
    and (_area is null or _area = '' or area = _area)
    and (
      _q is null or _q = '' or
      (lower(titulo) like ('%'||lower(_q)||'%')
       or lower(coalesce(aluno,'')) like ('%'||lower(_q)||'%'))
    )
  order by ano desc, id desc
$$;

-- 11. Storage bucket para relatórios
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'reports') then
    insert into storage.buckets (id, name, public)
    values ('reports', 'reports', true);
  end if;
end$$;

-- Políticas de storage
drop policy if exists "reports_read_all" on storage.objects;
create policy "reports_read_all"
on storage.objects for select
to public
using (bucket_id = 'reports');

drop policy if exists "reports_write_prof" on storage.objects;
create policy "reports_write_prof"
on storage.objects for insert
to authenticated
with check (bucket_id = 'reports' and public.is_professor());

drop policy if exists "reports_update_prof" on storage.objects;
create policy "reports_update_prof"
on storage.objects for update
to authenticated
using (bucket_id = 'reports' and public.is_professor())
with check (bucket_id = 'reports' and public.is_professor());

drop policy if exists "reports_delete_prof" on storage.objects;
create policy "reports_delete_prof"
on storage.objects for delete
to authenticated
using (bucket_id = 'reports' and public.is_professor());

-- ============================================
-- DADOS DE EXEMPLO
-- ============================================

-- Inserir alunos de exemplo
insert into public.alunos (nome,email,curso,ano_letivo) values
('Martim Silva','martim@example.com','TGPSI','2024/2025'),
('Beatriz Sousa','beatriz@example.com','TGPSI','2024/2025'),
('Rafael Gomes','rafael@example.com','TGPSI','2023/2024'),
('Sofia Pinto','sofia@example.com','TGPSI','2023/2024'),
('Diogo Costa','diogo@example.com','TGPSI','2022/2023'),
('Inês Rocha','ines@example.com','TGPSI','2023/2024'),
('João Marques','joao@example.com','TGPSI','2024/2025'),
('Carla Ferreira','carla@example.com','TGPSI','2022/2023'),
('Luís Ribeiro','luis@example.com','TGPSI','2024/2025'),
('Ana Mendes','ana@example.com','TGPSI','2023/2024')
on conflict (email) do nothing;

-- Inserir PAPs de exemplo
insert into public.paps (titulo, ano, idaluno, area, descricao) values
('Sistema de Gestão de Biblioteca Escolar',2025,1,'Programação','Gestão de acervo, empréstimos e relatórios.'),
('Portal de PAP''s e FCT''s',2025,2,'Programação','Portal para consulta e pesquisa de projetos.'),
('Aplicação de Tarefas com Notificações',2024,3,'Programação','App web para gerir tarefas com alertas por e‑mail.'),
('Dashboard de Vendas para Pequenos Negócios',2024,4,'Data/BI','Dashboard com KPIs e gráficos interativos.'),
('App Mobile de Gestão de Treinos',2023,5,'Mobile','Aplicação híbrida para planear e registar treinos.')
on conflict do nothing;

-- Inserir FCTs de exemplo
insert into public.fcts (titulo, ano, idaluno, area, descricao) values
('Website Institucional para ONG Local',2024,6,'Web Design','Site institucional responsive para ONG local.'),
('Suporte e Manutenção de Rede Escolar',2025,7,'Redes','Inventário de equipamentos e monitorização básica.'),
('Automação de Relatórios em Excel',2023,8,'Automação','Macros e scripts para geração automática de relatórios.'),
('Landing Page para Evento Municipal',2025,9,'Front-end','Landing responsiva com formulário de inscrição.'),
('Protótipo de Chatbot para Atendimento',2024,10,'IA','Chatbot FAQ integrado no site da organização.')
on conflict do nothing;

-- ============================================
-- NOTA IMPORTANTE:
-- Os utilizadores devem ser criados manualmente no Supabase Auth
-- através do Dashboard ou usando a API. Depois, execute o seguinte
-- para criar os perfis correspondentes:
-- ============================================

-- Para criar os perfis após criar os utilizadores no Auth:
-- (Substitua os UUIDs pelos IDs reais dos utilizadores criados no Auth)

-- Exemplo (execute após criar os utilizadores no Auth):
/*
insert into public.profiles (id, nome, email, role) values
('UUID_DO_PROFESSOR', 'Professor/a', 'professor@pap.local', 'professor'),
('UUID_DO_ALUNO_INICIAL', 'Aluno Inicial', 'aluno.inicial@pap.local', 'aluno_inicial'),
('UUID_DO_ALUNO_FINAL', 'Aluno Final', 'aluno.final@pap.local', 'aluno_final')
on conflict (id) do update set
  nome = excluded.nome,
  email = excluded.email,
  role = excluded.role;
*/

