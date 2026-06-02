-- Script para corrigir políticas RLS da tabela utilizadores
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- Este script remove a recursão infinita nas políticas RLS

-- ============================================
-- PARTE 1: Remover TODAS as políticas RLS problemáticas
-- ============================================

-- Remover todas as políticas existentes da tabela utilizadores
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
-- PARTE 2: Desabilitar RLS temporariamente
-- ============================================

ALTER TABLE IF EXISTS public.utilizadores DISABLE ROW LEVEL SECURITY;

-- ============================================
-- PARTE 3: Recriar políticas RLS CORRETAS (sem recursão)
-- ============================================

-- Reabilitar RLS
ALTER TABLE IF EXISTS public.utilizadores ENABLE ROW LEVEL SECURITY;

-- Política 1: Todos podem ler utilizadores (para autenticação)
-- Esta política é simples e não causa recursão
CREATE POLICY "utilizadores_read_all" ON public.utilizadores
  FOR SELECT
  TO public
  USING (true);

-- Política 2: Utilizadores autenticados podem ver o próprio perfil
-- Usa auth.uid() diretamente, sem verificar a tabela utilizadores
CREATE POLICY "utilizadores_read_self" ON public.utilizadores
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = id::text);

-- Política 3: Apenas admins podem inserir/atualizar/eliminar
-- Verifica role diretamente sem causar recursão
CREATE POLICY "utilizadores_write_admin" ON public.utilizadores
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM public.utilizadores u
      WHERE u.id::text = auth.uid()::text 
      AND u.papel = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM public.utilizadores u
      WHERE u.id::text = auth.uid()::text 
      AND u.papel = 'admin'
    )
  );

-- ============================================
-- PARTE 4: Verificar políticas criadas
-- ============================================

-- Listar todas as políticas da tabela utilizadores
SELECT 
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'utilizadores'
AND schemaname = 'public'
ORDER BY policyname;

-- ============================================
-- PARTE 5: Testar acesso (opcional)
-- ============================================

-- Verificar se consegue ler a tabela
-- SELECT * FROM public.utilizadores LIMIT 5;

-- ============================================
-- NOTA IMPORTANTE:
-- ============================================
-- Se ainda houver problemas, pode desabilitar RLS completamente:
-- ALTER TABLE public.utilizadores DISABLE ROW LEVEL SECURITY;
--
-- OU migrar para a tabela profiles usando o script:
-- supabase-schema-complete.sql

