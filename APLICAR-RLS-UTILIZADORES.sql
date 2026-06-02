-- ============================================
-- APLICAR POLÍTICAS RLS USANDO TABELA UTILIZADORES
-- ============================================
-- Execute este script no Supabase SQL Editor
-- Este script atualiza as políticas RLS para usar a tabela 'utilizadores' em vez de 'profiles'

-- ============================================
-- PARTE 1: REMOVER POLÍTICAS ANTIGAS
-- ============================================

-- Remover TODAS as políticas de DELETE existentes
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "policy_delete_projects_admin_professor" ON projects;
DROP POLICY IF EXISTS "policy_delete_projects" ON projects;

-- ============================================
-- PARTE 2: CRIAR POLÍTICA DE DELETE USANDO UTILIZADORES
-- ============================================

-- Política: Apenas professores autenticados podem eliminar
-- Usa a tabela 'utilizadores' conforme o script de reorganização
CREATE POLICY "Apenas professores podem eliminar projects" 
ON projects FOR DELETE 
USING (
  auth.uid() IS NOT NULL AND
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

-- ============================================
-- PARTE 3: VERIFICAÇÃO
-- ============================================

-- Verificar se a política foi criada
SELECT 
  policyname,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'projects' 
AND cmd = 'DELETE';

-- Teste: Verificar se o utilizador atual tem permissão
SELECT 
  auth.uid() as user_id,
  u.role,
  u.nome,
  CASE 
    WHEN u.role = 'professor' THEN '✅ TEM PERMISSÃO PARA ELIMINAR'
    ELSE '❌ SEM PERMISSÃO'
  END as status
FROM utilizadores u
WHERE u.id = auth.uid();

