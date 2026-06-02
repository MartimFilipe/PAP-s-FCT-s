-- Script COMPLETO para resolver o problema de recursão infinita
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- Este script resolve o problema de "infinite recursion detected in policy for relation 'utilizadores'"

-- ============================================
-- PARTE 1: Remover políticas problemáticas da tabela utilizadores
-- ============================================

-- Remover TODAS as políticas RLS da tabela utilizadores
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

-- Desabilitar RLS na tabela utilizadores
ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- ============================================
-- PARTE 2: Criar tabela profiles se não existir
-- ============================================

-- Criar enum user_role se não existir
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'professor', 'aluno_inicial', 'aluno_final');
  END IF;
END $$;

-- Criar tabela profiles se não existir
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE,
  role user_role NOT NULL DEFAULT 'aluno_inicial',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Criar trigger para updated_at
CREATE OR REPLACE FUNCTION public.handle_profile_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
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
-- PARTE 3: Migrar dados de utilizadores para profiles
-- ============================================

-- Migrar dados de utilizadores para profiles
-- Mapear papel -> role
DO $$
DECLARE
  user_record RECORD;
  auth_user_id UUID;
BEGIN
  -- Para cada utilizador na tabela utilizadores
  FOR user_record IN 
    SELECT * FROM public.utilizadores
  LOOP
    -- Tentar encontrar o utilizador no auth.users pelo email
    SELECT id INTO auth_user_id
    FROM auth.users
    WHERE email = user_record.email
    LIMIT 1;
    
    -- Se encontrou o utilizador no auth.users, criar/atualizar perfil
    IF auth_user_id IS NOT NULL THEN
      INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
      VALUES (
        auth_user_id,
        user_record.nome,
        user_record.email,
        CASE 
          WHEN user_record.papel = 'professor' THEN 'professor'::user_role
          WHEN user_record.papel = 'aluno_inicial' THEN 'aluno_inicial'::user_role
          WHEN user_record.papel = 'aluno_final' THEN 'aluno_final'::user_role
          WHEN user_record.papel = 'admin' THEN 'admin'::user_role
          ELSE 'aluno_inicial'::user_role
        END,
        COALESCE(user_record.created_at, NOW()),
        COALESCE(user_record.updated_at, NOW())
      )
      ON CONFLICT (id) DO UPDATE
      SET 
        nome = EXCLUDED.nome,
        email = EXCLUDED.email,
        role = EXCLUDED.role,
        updated_at = NOW();
      
      RAISE NOTICE 'Perfil criado/atualizado para: % (ID: %)', user_record.email, auth_user_id;
    ELSE
      RAISE NOTICE 'Utilizador não encontrado no auth.users: %', user_record.email;
    END IF;
  END LOOP;
END $$;

-- ============================================
-- PARTE 4: Configurar políticas RLS para profiles
-- ============================================

-- Habilitar RLS na tabela profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas de profiles
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.profiles;

-- Política 1: Todos os utilizadores autenticados podem ler perfis
CREATE POLICY "profiles_read_all_auth" ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Política 2: Utilizadores podem atualizar o próprio perfil
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Política 3: Apenas admins podem alterar roles
-- Esta política NÃO causa recursão porque verifica diretamente o role
CREATE POLICY "profiles_update_role_admin_only" ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM public.profiles p
      WHERE p.id = auth.uid() 
      AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM public.profiles p
      WHERE p.id = auth.uid() 
      AND p.role = 'admin'
    )
  );

-- ============================================
-- PARTE 5: Verificar resultado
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
SELECT COUNT(*) as total_profiles FROM public.profiles;

-- Verificar perfis criados
SELECT id, nome, email, role, created_at 
FROM public.profiles 
ORDER BY created_at DESC;

-- ============================================
-- PARTE 6: Limpeza (OPCIONAL)
-- ============================================

-- Se quiser remover a tabela utilizadores (descomente apenas se tiver certeza):
-- DROP TABLE IF EXISTS public.utilizadores CASCADE;

-- ============================================
-- FIM DO SCRIPT
-- ============================================

-- Após executar este script:
-- 1. Verifique se não há erros
-- 2. Verifique se os perfis foram criados corretamente
-- 3. Teste o login novamente
-- 4. O erro "infinite recursion" deve estar resolvido

