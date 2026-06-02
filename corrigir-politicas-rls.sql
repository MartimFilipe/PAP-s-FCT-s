-- Script para corrigir políticas RLS problemáticas
-- Execute este SQL no SQL Editor do Supabase Dashboard

-- 1. Remover todas as políticas RLS da tabela utilizadores (se existir)
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON public.utilizadores;
DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON public.utilizadores;
DROP POLICY IF EXISTS "Todos podem ver utilizadores" ON public.utilizadores;
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.utilizadores;
DROP POLICY IF EXISTS "profiles_update_self" ON public.utilizadores;
DROP POLICY IF EXISTS "profiles_update_role_admin_only" ON public.utilizadores;

-- 2. Desabilitar RLS na tabela utilizadores temporariamente (se existir)
ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- 3. Se a tabela utilizadores não for necessária, pode removê-la
-- (Descomente as linhas abaixo se quiser remover a tabela utilizadores)
-- DROP TABLE IF EXISTS public.utilizadores CASCADE;

-- 4. Verificar se a tabela profiles existe e tem as políticas corretas
-- Se não existir, criar a partir do supabase-schema-complete.sql

-- 5. Verificar políticas da tabela profiles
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

-- 6. Se houver problemas com políticas de profiles, recriar:
-- (Execute apenas se necessário)
-- DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
-- CREATE POLICY "profiles_read_all_auth" ON public.profiles 
--   FOR SELECT TO authenticated 
--   USING (true);

-- 7. Verificar se há recursão infinita nas políticas
-- Se houver, as políticas acima devem resolver o problema

-- NOTA: Se ainda houver problemas, execute o supabase-schema-complete.sql
-- para recriar toda a estrutura da base de dados corretamente

