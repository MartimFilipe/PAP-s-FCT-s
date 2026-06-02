-- ============================================
-- SCHEMA COMPLETO E DEFINITIVO PARA PAP & FCT Archive
-- Execute este script no SQL Editor do Supabase Dashboard
-- ============================================
-- Este script cria tudo do zero e não depende da tabela utilizadores

-- ============================================
-- PARTE 1: LIMPAR TUDO DA TABELA UTILIZADORES
-- ============================================

-- Desabilitar RLS primeiro (importante!)
ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- Remover TODAS as políticas de utilizadores
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT policyname 
    FROM pg_policies 
    WHERE tablename = 'utilizadores' 
    AND schemaname = 'public'
  ) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.utilizadores', r.policyname);
    RAISE NOTICE 'Política removida: %', r.policyname;
  END LOOP;
END $$;

-- ============================================
-- PARTE 2: EXTENSÕES E TIPOS
-- ============================================

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tipo ENUM para roles
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'professor', 'aluno_inicial', 'aluno_final');
    RAISE NOTICE 'Enum user_role criado';
  ELSE
    RAISE NOTICE 'Enum user_role já existe';
  END IF;
END $$;

-- ============================================
-- PARTE 3: TABELA PROFILES (LIGADA A AUTH.USERS)
-- ============================================

-- Remover tabela profiles se existir (vamos recriar)
DROP TABLE IF EXISTS public.profiles CASCADE;

-- Criar tabela profiles do zero
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE,
  role user_role NOT NULL DEFAULT 'aluno_inicial',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION public.handle_profile_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- Trigger para updated_at
DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_profile_updated();

-- ============================================
-- PARTE 4: CRIAR PERFIS DOS UTILIZADORES DO AUTH.USERS
-- ============================================

-- Criar perfis diretamente dos utilizadores do auth.users
-- (Não depende da tabela utilizadores)
INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
SELECT 
  au.id,
  COALESCE(au.raw_user_meta_data->>'nome', 
           CASE 
             WHEN au.email = 'professor@pap.local' THEN 'Professor/a'
             WHEN au.email = 'aluno.inicial@pap.local' THEN 'Aluno Inicial'
             WHEN au.email = 'aluno.final@pap.local' THEN 'Aluno Final'
             ELSE SPLIT_PART(au.email, '@', 1)
           END) AS nome,
  au.email,
  CASE 
    WHEN au.email = 'professor@pap.local' THEN 'professor'::user_role
    WHEN au.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::user_role
    WHEN au.email = 'aluno.final@pap.local' THEN 'aluno_final'::user_role
    ELSE 'aluno_inicial'::user_role
  END AS role,
  au.created_at,
  NOW()
FROM auth.users au
WHERE au.email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ON CONFLICT (id) DO UPDATE
SET 
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  updated_at = NOW();

-- ============================================
-- PARTE 5: CONFIGURAR RLS PARA PROFILES (SEM RECURSÃO)
-- ============================================

-- Habilitar RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas (se existirem)
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_delete_admin" ON public.profiles;

-- Política 1: Todos os utilizadores autenticados podem ler perfis
-- Esta política é SIMPLES e NÃO causa recursão
CREATE POLICY "profiles_read_all_auth" ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Política 2: Utilizadores podem atualizar o próprio perfil
-- Usa auth.uid() diretamente, SEM verificar a tabela profiles
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Política 3: Permite inserir o próprio perfil (para criação automática)
CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- ============================================
-- PARTE 6: TABELAS DE DOMÍNIO (ALUNOS, PAPS, FCTS)
-- ============================================

-- Tabela de alunos
CREATE TABLE IF NOT EXISTS public.alunos (
  idaluno BIGSERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT UNIQUE,
  curso TEXT,
  ano_letivo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- Trigger para alunos
DROP TRIGGER IF EXISTS trg_alunos_updated ON public.alunos;
CREATE TRIGGER trg_alunos_updated
  BEFORE UPDATE ON public.alunos
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Tabela de PAPs
CREATE TABLE IF NOT EXISTS public.paps (
  idpap BIGSERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  ano INT2 NOT NULL,
  idaluno BIGINT NULL REFERENCES public.alunos(idaluno) ON DELETE SET NULL ON UPDATE CASCADE,
  area TEXT,
  descricao TEXT,
  relatorio_path TEXT,
  nota INT2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger para PAPs
DROP TRIGGER IF EXISTS trg_paps_updated ON public.paps;
CREATE TRIGGER trg_paps_updated
  BEFORE UPDATE ON public.paps
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Índices para PAPs
CREATE INDEX IF NOT EXISTS idx_paps_ano ON public.paps(ano DESC);
CREATE INDEX IF NOT EXISTS idx_paps_area ON public.paps(area);
CREATE INDEX IF NOT EXISTS idx_paps_idaluno ON public.paps(idaluno);

-- Full-text search para PAPs
ALTER TABLE public.paps
  DROP COLUMN IF EXISTS search_tsv;

ALTER TABLE public.paps
  ADD COLUMN search_tsv TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('portuguese', COALESCE(titulo, '')), 'A') ||
    setweight(to_tsvector('portuguese', COALESCE(area, '')), 'B') ||
    setweight(to_tsvector('portuguese', COALESCE(descricao, '')), 'C')
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_paps_tsv ON public.paps USING GIN (search_tsv);

-- Tabela de FCTs
CREATE TABLE IF NOT EXISTS public.fcts (
  idfct BIGSERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  ano INT2 NOT NULL,
  idaluno BIGINT NULL REFERENCES public.alunos(idaluno) ON DELETE SET NULL ON UPDATE CASCADE,
  area TEXT,
  descricao TEXT,
  relatorio_path TEXT,
  nota INT2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger para FCTs
DROP TRIGGER IF EXISTS trg_fcts_updated ON public.fcts;
CREATE TRIGGER trg_fcts_updated
  BEFORE UPDATE ON public.fcts
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Índices para FCTs
CREATE INDEX IF NOT EXISTS idx_fcts_ano ON public.fcts(ano DESC);
CREATE INDEX IF NOT EXISTS idx_fcts_area ON public.fcts(area);
CREATE INDEX IF NOT EXISTS idx_fcts_idaluno ON public.fcts(idaluno);

-- Full-text search para FCTs
ALTER TABLE public.fcts
  DROP COLUMN IF EXISTS search_tsv;

ALTER TABLE public.fcts
  ADD COLUMN search_tsv TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('portuguese', COALESCE(titulo, '')), 'A') ||
    setweight(to_tsvector('portuguese', COALESCE(area, '')), 'B') ||
    setweight(to_tsvector('portuguese', COALESCE(descricao, '')), 'C')
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_fcts_tsv ON public.fcts USING GIN (search_tsv);

-- ============================================
-- PARTE 7: FUNÇÕES AUXILIARES
-- ============================================

-- Função para upsert aluno
CREATE OR REPLACE FUNCTION public.upsert_aluno(_nome TEXT, _email TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  _idaluno BIGINT;
BEGIN
  IF COALESCE(_email, '') <> '' THEN
    SELECT idaluno INTO _idaluno FROM public.alunos WHERE email = _email LIMIT 1;
  END IF;
  IF _idaluno IS NULL AND COALESCE(_nome, '') <> '' THEN
    SELECT idaluno INTO _idaluno FROM public.alunos WHERE nome = _nome LIMIT 1;
  END IF;
  IF _idaluno IS NULL THEN
    INSERT INTO public.alunos (nome, email) 
    VALUES (COALESCE(_nome, ''), NULLIF(_email, '')) 
    RETURNING idaluno INTO _idaluno;
  END IF;
  RETURN _idaluno;
END;
$$;

-- Função para verificar se é professor
CREATE OR REPLACE FUNCTION public.is_professor() 
RETURNS BOOLEAN
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.profiles p 
    WHERE p.id = auth.uid() 
    AND p.role = 'professor'
  )
$$;

-- Função para verificar se é admin
CREATE OR REPLACE FUNCTION public.is_admin() 
RETURNS BOOLEAN
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.profiles p 
    WHERE p.id = auth.uid() 
    AND p.role = 'admin'
  )
$$;

-- ============================================
-- PARTE 8: VIEWS PARA API
-- ============================================

-- View para PAPs
CREATE OR REPLACE VIEW public.paps_api AS
SELECT
  p.idpap,
  p.titulo,
  p.ano,
  a.nome AS aluno,
  p.area,
  p.descricao,
  p.relatorio_path AS relatorio_url,
  p.nota AS nota_pap
FROM public.paps p
LEFT JOIN public.alunos a ON a.idaluno = p.idaluno;

-- View para FCTs
CREATE OR REPLACE VIEW public.fcts_api AS
SELECT
  f.idfct,
  f.titulo,
  f.ano AS anoletivo_fcts,
  a.nome AS aluno,
  f.area,
  f.descricao,
  f.relatorio_path AS relatorio_url,
  f.nota AS nota_fct
FROM public.fcts f
LEFT JOIN public.alunos a ON a.idaluno = f.idaluno;

-- View unificada para projetos
CREATE OR REPLACE VIEW public.projects_api AS
SELECT
  p.idpap AS id,
  'PAP'::TEXT AS tipo,
  p.titulo,
  a.nome AS aluno,
  p.ano AS ano,
  p.area,
  p.descricao AS ideia,
  p.relatorio_path AS relatorioUrl,
  p.nota AS nota
FROM public.paps p
LEFT JOIN public.alunos a ON a.idaluno = p.idaluno
UNION ALL
SELECT
  f.idfct AS id,
  'FCT'::TEXT AS tipo,
  f.titulo,
  a.nome AS aluno,
  f.ano AS ano,
  f.area,
  f.descricao AS ideia,
  f.relatorio_path AS relatorioUrl,
  f.nota AS nota
FROM public.fcts f
LEFT JOIN public.alunos a ON a.idaluno = f.idaluno;

-- Função de pesquisa
CREATE OR REPLACE FUNCTION public.search_projects(
  _q TEXT DEFAULT NULL,
  _tipo TEXT DEFAULT NULL,
  _ano INT DEFAULT NULL,
  _area TEXT DEFAULT NULL
)
RETURNS TABLE(
  id BIGINT,
  tipo TEXT,
  titulo TEXT,
  aluno TEXT,
  ano INT,
  area TEXT,
  ideia TEXT,
  relatorioUrl TEXT,
  nota INT2
)
LANGUAGE sql STABLE
AS $$
  WITH base AS (
    SELECT * FROM public.projects_api
  )
  SELECT * FROM base
  WHERE
    (_tipo IS NULL OR _tipo = '' OR LOWER(tipo) = LOWER(_tipo))
    AND (_ano IS NULL OR ano = _ano)
    AND (_area IS NULL OR _area = '' OR area = _area)
    AND (
      _q IS NULL OR _q = '' OR
      (LOWER(titulo) LIKE ('%' || LOWER(_q) || '%')
       OR LOWER(COALESCE(aluno, '')) LIKE ('%' || LOWER(_q) || '%'))
    )
  ORDER BY ano DESC, id DESC
$$;

-- ============================================
-- PARTE 9: RLS PARA TABELAS DE DOMÍNIO
-- ============================================

-- Habilitar RLS
ALTER TABLE public.alunos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fcts ENABLE ROW LEVEL SECURITY;

-- Políticas de leitura (público)
DROP POLICY IF EXISTS "alunos_read_all" ON public.alunos;
CREATE POLICY "alunos_read_all" ON public.alunos FOR SELECT USING (true);

DROP POLICY IF EXISTS "paps_read_all" ON public.paps;
CREATE POLICY "paps_read_all" ON public.paps FOR SELECT USING (true);

DROP POLICY IF EXISTS "fcts_read_all" ON public.fcts;
CREATE POLICY "fcts_read_all" ON public.fcts FOR SELECT USING (true);

-- Políticas de escrita (apenas professores)
DROP POLICY IF EXISTS "alunos_write_prof" ON public.alunos;
CREATE POLICY "alunos_write_prof" ON public.alunos
  FOR INSERT TO authenticated 
  WITH CHECK (public.is_professor());

DROP POLICY IF EXISTS "alunos_update_prof" ON public.alunos;
CREATE POLICY "alunos_update_prof" ON public.alunos
  FOR UPDATE TO authenticated 
  USING (public.is_professor()) 
  WITH CHECK (public.is_professor());

DROP POLICY IF EXISTS "alunos_delete_prof" ON public.alunos;
CREATE POLICY "alunos_delete_prof" ON public.alunos
  FOR DELETE TO authenticated 
  USING (public.is_professor());

DROP POLICY IF EXISTS "paps_write_prof" ON public.paps;
CREATE POLICY "paps_write_prof" ON public.paps
  FOR INSERT TO authenticated 
  WITH CHECK (public.is_professor());

DROP POLICY IF EXISTS "paps_update_prof" ON public.paps;
CREATE POLICY "paps_update_prof" ON public.paps
  FOR UPDATE TO authenticated 
  USING (public.is_professor()) 
  WITH CHECK (public.is_professor());

DROP POLICY IF EXISTS "paps_delete_prof" ON public.paps;
CREATE POLICY "paps_delete_prof" ON public.paps
  FOR DELETE TO authenticated 
  USING (public.is_professor());

DROP POLICY IF EXISTS "fcts_write_prof" ON public.fcts;
CREATE POLICY "fcts_write_prof" ON public.fcts
  FOR INSERT TO authenticated 
  WITH CHECK (public.is_professor());

DROP POLICY IF EXISTS "fcts_update_prof" ON public.fcts;
CREATE POLICY "fcts_update_prof" ON public.fcts
  FOR UPDATE TO authenticated 
  USING (public.is_professor()) 
  WITH CHECK (public.is_professor());

DROP POLICY IF EXISTS "fcts_delete_prof" ON public.fcts;
CREATE POLICY "fcts_delete_prof" ON public.fcts
  FOR DELETE TO authenticated 
  USING (public.is_professor());

-- ============================================
-- PARTE 10: STORAGE BUCKET PARA RELATÓRIOS
-- ============================================

-- Criar bucket se não existir
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'reports') THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('reports', 'reports', true);
  END IF;
END $$;

-- Políticas de storage
DROP POLICY IF EXISTS "reports_read_all" ON storage.objects;
CREATE POLICY "reports_read_all"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'reports');

DROP POLICY IF EXISTS "reports_write_prof" ON storage.objects;
CREATE POLICY "reports_write_prof"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'reports' AND public.is_professor());

DROP POLICY IF EXISTS "reports_update_prof" ON storage.objects;
CREATE POLICY "reports_update_prof"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'reports' AND public.is_professor())
  WITH CHECK (bucket_id = 'reports' AND public.is_professor());

DROP POLICY IF EXISTS "reports_delete_prof" ON storage.objects;
CREATE POLICY "reports_delete_prof"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'reports' AND public.is_professor());

-- ============================================
-- PARTE 11: DADOS DE EXEMPLO (OPCIONAL)
-- ============================================

-- Inserir alunos de exemplo
INSERT INTO public.alunos (nome, email, curso, ano_letivo) VALUES
('Martim Silva', 'martim@example.com', 'TGPSI', '2024/2025'),
('Beatriz Sousa', 'beatriz@example.com', 'TGPSI', '2024/2025'),
('Rafael Gomes', 'rafael@example.com', 'TGPSI', '2023/2024'),
('Sofia Pinto', 'sofia@example.com', 'TGPSI', '2023/2024'),
('Diogo Costa', 'diogo@example.com', 'TGPSI', '2022/2023'),
('Inês Rocha', 'ines@example.com', 'TGPSI', '2023/2024'),
('João Marques', 'joao@example.com', 'TGPSI', '2024/2025'),
('Carla Ferreira', 'carla@example.com', 'TGPSI', '2022/2023'),
('Luís Ribeiro', 'luis@example.com', 'TGPSI', '2024/2025'),
('Ana Mendes', 'ana@example.com', 'TGPSI', '2023/2024')
ON CONFLICT (email) DO NOTHING;

-- Inserir PAPs de exemplo
INSERT INTO public.paps (titulo, ano, idaluno, area, descricao) VALUES
('Sistema de Gestão de Biblioteca Escolar', 2025, 1, 'Programação', 'Gestão de acervo, empréstimos e relatórios.'),
('Portal de PAP''s e FCT''s', 2025, 2, 'Programação', 'Portal para consulta e pesquisa de projetos.'),
('Aplicação de Tarefas com Notificações', 2024, 3, 'Programação', 'App web para gerir tarefas com alertas por e‑mail.'),
('Dashboard de Vendas para Pequenos Negócios', 2024, 4, 'Data/BI', 'Dashboard com KPIs e gráficos interativos.'),
('App Mobile de Gestão de Treinos', 2023, 5, 'Mobile', 'Aplicação híbrida para planear e registar treinos.')
ON CONFLICT DO NOTHING;

-- Inserir FCTs de exemplo
INSERT INTO public.fcts (titulo, ano, idaluno, area, descricao) VALUES
('Website Institucional para ONG Local', 2024, 6, 'Web Design', 'Site institucional responsive para ONG local.'),
('Suporte e Manutenção de Rede Escolar', 2025, 7, 'Redes', 'Inventário de equipamentos e monitorização básica.'),
('Automação de Relatórios em Excel', 2023, 8, 'Automação', 'Macros e scripts para geração automática de relatórios.'),
('Landing Page para Evento Municipal', 2025, 9, 'Front-end', 'Landing responsiva com formulário de inscrição.'),
('Protótipo de Chatbot para Atendimento', 2024, 10, 'IA', 'Chatbot FAQ integrado no site da organização.')
ON CONFLICT DO NOTHING;

-- ============================================
-- PARTE 12: VERIFICAÇÃO FINAL
-- ============================================

-- Verificar políticas de profiles
SELECT 
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE tablename = 'profiles'
AND schemaname = 'public'
ORDER BY policyname;

-- Verificar contagem de perfis
SELECT COUNT(*) AS total_profiles FROM public.profiles;

-- Verificar perfis criados
SELECT id, nome, email, role, created_at 
FROM public.profiles 
ORDER BY created_at DESC;

-- Verificar se não há políticas em utilizadores
SELECT COUNT(*) AS politicas_utilizadores 
FROM pg_policies 
WHERE tablename = 'utilizadores' 
AND schemaname = 'public';

-- ============================================
-- FIM DO SCRIPT
-- ============================================

-- IMPORTANTE: 
-- 1. Certifique-se de que os utilizadores existem no auth.users:
--    - professor@pap.local
--    - aluno.inicial@pap.local
--    - aluno.final@pap.local
--
-- 2. Se os utilizadores não existirem, crie-os no Supabase Dashboard:
--    Authentication > Users > Add user > Create new user
--
-- 3. Após criar os utilizadores, execute este script novamente
--    para criar os perfis correspondentes
--
-- 4. Teste o login na aplicação

