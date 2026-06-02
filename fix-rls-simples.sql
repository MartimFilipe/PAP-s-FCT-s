-- Script SIMPLES e DIRETO para resolver recursão infinita
-- Execute este SQL no Supabase Dashboard > SQL Editor

-- ============================================
-- PASSO 1: Remover TODAS as políticas de utilizadores
-- ============================================

-- Desabilitar RLS primeiro
ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- Remover todas as políticas
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON public.utilizadores;
DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON public.utilizadores;
DROP POLICY IF EXISTS "Todos podem ver utilizadores" ON public.utilizadores;
DROP POLICY IF EXISTS "utilizadores_read_all" ON public.utilizadores;
DROP POLICY IF EXISTS "utilizadores_read_self" ON public.utilizadores;
DROP POLICY IF EXISTS "utilizadores_write_admin" ON public.utilizadores;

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
  END LOOP;
END $$;

-- ============================================
-- PASSO 2: Criar/Verificar tabela profiles
-- ============================================

-- Criar enum se não existir
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'professor', 'aluno_inicial', 'aluno_final');
  END IF;
END $$;

-- Criar tabela profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE,
  role user_role NOT NULL DEFAULT 'aluno_inicial',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger para updated_at
CREATE OR REPLACE FUNCTION public.handle_profile_updated()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_profile_updated();

-- ============================================
-- PASSO 3: Migrar dados de utilizadores para profiles
-- ============================================

-- Migrar dados (mapear papel -> role)
INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
SELECT 
  au.id,
  u.nome,
  u.email,
  CASE 
    WHEN u.papel = 'professor' THEN 'professor'::user_role
    WHEN u.papel = 'aluno_inicial' THEN 'aluno_inicial'::user_role
    WHEN u.papel = 'aluno_final' THEN 'aluno_final'::user_role
    WHEN u.papel = 'admin' THEN 'admin'::user_role
    ELSE 'aluno_inicial'::user_role
  END,
  COALESCE(u.created_at, NOW()),
  COALESCE(u.updated_at, NOW())
FROM public.utilizadores u
INNER JOIN auth.users au ON au.email = u.email
ON CONFLICT (id) DO UPDATE
SET 
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  updated_at = NOW();

-- ============================================
-- PASSO 4: Configurar RLS para profiles (SEM RECURSÃO)
-- ============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.profiles;

-- Política 1: Todos autenticados podem ler (SEM recursão)
CREATE POLICY "profiles_read_all_auth" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

-- Política 2: Utilizador pode atualizar próprio perfil (SEM recursão)
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ============================================
-- PASSO 5: Verificar
-- ============================================

-- Verificar perfis criados
SELECT COUNT(*) as total_profiles FROM public.profiles;

-- Verificar políticas
SELECT policyname FROM pg_policies WHERE tablename = 'profiles';

-- ============================================
-- FIM - Teste o login agora!
-- ============================================

