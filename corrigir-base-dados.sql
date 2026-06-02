-- Script para corrigir políticas RLS e migrar de utilizadores para profiles
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- IMPORTANTE: Execute este script APÓS executar o supabase-schema-complete.sql

-- ============================================
-- PARTE 1: Remover políticas problemáticas da tabela utilizadores
-- ============================================

-- Remover todas as políticas RLS da tabela utilizadores
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'utilizadores' AND schemaname = 'public') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.utilizadores', r.policyname);
  END LOOP;
END $$;

-- Desabilitar RLS na tabela utilizadores
ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- ============================================
-- PARTE 2: Verificar e corrigir políticas da tabela profiles
-- ============================================

-- Remover políticas antigas de profiles (se existirem)
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.profiles;

-- Recriar políticas corretas para profiles (sem recursão)
-- Política 1: Todos os utilizadores autenticados podem ler perfis
CREATE POLICY "profiles_read_all_auth" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

-- Política 2: Utilizadores podem atualizar o próprio perfil (campos não privilegiados)
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id AND
    -- Verificar role sem causar recursão
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('aluno_inicial', 'aluno_final', 'professor', 'admin')
  );

-- Política 3: Apenas admins podem alterar roles
CREATE POLICY "profiles_update_role_admin_only" ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- ============================================
-- PARTE 3: Migrar dados de utilizadores para profiles (se necessário)
-- ============================================

-- Se a tabela utilizadores existir e tiver dados, migrar para profiles
-- NOTA: Execute apenas se necessário e se os utilizadores já existirem no auth.users
DO $$
DECLARE
  user_record RECORD;
BEGIN
  -- Verificar se a tabela utilizadores existe
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'utilizadores') THEN
    -- Para cada utilizador na tabela utilizadores, criar/atualizar perfil
    FOR user_record IN 
      SELECT u.*, au.id as auth_id
      FROM public.utilizadores u
      LEFT JOIN auth.users au ON au.email = u.email
      WHERE au.id IS NOT NULL
    LOOP
      -- Inserir ou atualizar perfil
      INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
      VALUES (user_record.auth_id, user_record.nome, user_record.email, user_record.role, NOW(), NOW())
      ON CONFLICT (id) DO UPDATE
      SET nome = EXCLUDED.nome,
          email = EXCLUDED.email,
          role = EXCLUDED.role,
          updated_at = NOW();
    END LOOP;
  END IF;
END $$;

-- ============================================
-- PARTE 4: Verificar estrutura final
-- ============================================

-- Verificar políticas da tabela profiles
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Verificar se há políticas problemáticas na tabela utilizadores
SELECT 
  schemaname,
  tablename,
  policyname
FROM pg_policies
WHERE tablename = 'utilizadores';

-- Verificar contagem de perfis
SELECT COUNT(*) as total_profiles FROM public.profiles;

-- ============================================
-- PARTE 5: Limpeza (OPCIONAL - Descomente se quiser remover a tabela utilizadores)
-- ============================================

-- ATENÇÃO: Descomente apenas se tiver certeza de que não precisa da tabela utilizadores
-- DROP TABLE IF EXISTS public.utilizadores CASCADE;

-- ============================================
-- FIM DO SCRIPT
-- ============================================

-- Após executar este script:
-- 1. Verifique se não há erros na consola
-- 2. Teste o login novamente
-- 3. Se ainda houver problemas, execute o supabase-schema-complete.sql novamente

