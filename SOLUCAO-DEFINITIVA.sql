-- ============================================
-- SOLUÇÃO DEFINITIVA - Execute este SQL no Supabase Dashboard
-- ============================================
-- Este script resolve completamente o problema de recursão infinita
-- Execute TODO o script de uma vez no SQL Editor do Supabase

-- ============================================
-- PARTE 1: LIMPAR TUDO DA TABELA UTILIZADORES
-- ============================================

-- Desabilitar RLS primeiro (importante!)
ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- Remover TODAS as políticas de utilizadores (uma por uma)
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON public.utilizadores;
DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON public.utilizadores;
DROP POLICY IF EXISTS "Todos podem ver utilizadores" ON public.utilizadores;
DROP POLICY IF EXISTS "utilizadores_read_all" ON public.utilizadores;
DROP POLICY IF EXISTS "utilizadores_read_self" ON public.utilizadores;
DROP POLICY IF EXISTS "utilizadores_write_admin" ON public.utilizadores;
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.utilizadores;
DROP POLICY IF EXISTS "profiles_update_self" ON public.utilizadores;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.utilizadores;

-- Remover qualquer outra política que possa existir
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
-- PARTE 2: CRIAR ENUM E TABELA PROFILES
-- ============================================

-- Criar enum user_role se não existir
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'professor', 'aluno_inicial', 'aluno_final');
    RAISE NOTICE 'Enum user_role criado';
  ELSE
    RAISE NOTICE 'Enum user_role já existe';
  END IF;
END $$;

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

-- Criar função para updated_at
CREATE OR REPLACE FUNCTION public.handle_profile_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- Criar trigger
DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_profile_updated();

-- ============================================
-- PARTE 3: MIGRAR DADOS DE UTILIZADORES PARA PROFILES
-- ============================================

-- Migrar dados de utilizadores para profiles
-- Mapear papel -> role e ligar pelo email ao auth.users
INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
SELECT 
  au.id AS id,
  COALESCE(u.nome, '') AS nome,
  u.email AS email,
  CASE 
    WHEN u.papel = 'professor' THEN 'professor'::user_role
    WHEN u.papel = 'aluno_inicial' THEN 'aluno_inicial'::user_role
    WHEN u.papel = 'aluno_final' THEN 'aluno_final'::user_role
    WHEN u.papel = 'admin' THEN 'admin'::user_role
    ELSE 'aluno_inicial'::user_role
  END AS role,
  COALESCE(u.created_at, NOW()) AS created_at,
  COALESCE(u.updated_at, NOW()) AS updated_at
FROM public.utilizadores u
INNER JOIN auth.users au ON au.email = u.email
ON CONFLICT (id) DO UPDATE
SET 
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  updated_at = NOW();

-- Se não houver dados em utilizadores, criar perfis diretamente dos auth.users
-- (para os utilizadores que já existem no auth mas não estão em utilizadores)
INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
SELECT 
  au.id,
  COALESCE(au.raw_user_meta_data->>'nome', au.email) AS nome,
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
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- PARTE 4: CONFIGURAR RLS PARA PROFILES (SEM RECURSÃO)
-- ============================================

-- Habilitar RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas (se existirem)
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.profiles;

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

-- Política 3: Apenas admins podem inserir/eliminar
-- Verifica role SEM causar recursão (usa subquery simples)
CREATE POLICY "profiles_insert_admin" ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM public.profiles p
      WHERE p.id = auth.uid() 
      AND p.role = 'admin'
    )
    OR auth.uid() = id  -- Permite criar o próprio perfil
  );

CREATE POLICY "profiles_delete_admin" ON public.profiles
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM public.profiles p
      WHERE p.id = auth.uid() 
      AND p.role = 'admin'
    )
  );

-- ============================================
-- PARTE 5: VERIFICAÇÃO E TESTE
-- ============================================

-- Verificar políticas criadas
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
SELECT COUNT(*) as total_profiles FROM public.profiles;

-- Verificar perfis criados
SELECT id, nome, email, role, created_at 
FROM public.profiles 
ORDER BY created_at DESC;

-- Verificar se não há políticas em utilizadores
SELECT COUNT(*) as politicas_utilizadores 
FROM pg_policies 
WHERE tablename = 'utilizadores' 
AND schemaname = 'public';

-- ============================================
-- FIM DO SCRIPT
-- ============================================

-- Após executar este script:
-- 1. Verifique se não há erros
-- 2. Verifique se os perfis foram criados (deve mostrar 3 ou mais)
-- 3. Verifique se não há políticas em utilizadores (deve ser 0)
-- 4. Teste o login na aplicação

-- IMPORTANTE: Se ainda houver problemas, verifique:
-- - Se os utilizadores existem no auth.users
-- - Se os emails correspondem exatamente
-- - Se há outras políticas ou triggers que possam estar a causar problemas

