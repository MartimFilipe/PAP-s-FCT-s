-- ============================================
-- CORREÇÃO ESPECÍFICA PARA ELIMINAÇÃO POR PROFESSORES
-- ============================================
-- Execute este script no Supabase SQL Editor
-- para garantir que professores podem eliminar projetos

-- Verificar se RLS está ativado
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Remover TODAS as políticas de DELETE existentes para evitar conflitos
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Professores podem eliminar" ON projects;
DROP POLICY IF EXISTS "Todos podem eliminar" ON projects;

-- Criar política de DELETE para admins e professores
-- Esta política permite que admins e professores eliminem QUALQUER projeto
CREATE POLICY "Admins e professores podem eliminar projects" 
ON projects FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- Verificar se a política foi criada
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'projects' 
AND cmd = 'DELETE';

-- Teste: Verificar se o utilizador atual tem permissão
-- (Execute isto enquanto está autenticado como professor)
SELECT 
  auth.uid() as user_id,
  p.role,
  p.nome,
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'professor')
    ) THEN 'TEM PERMISSÃO'
    ELSE 'SEM PERMISSÃO'
  END as permissao_delete
FROM public.profiles p
WHERE p.id = auth.uid();

