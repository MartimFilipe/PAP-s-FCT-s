-- ============================================
-- FIX SIMPLES PARA ELIMINAÇÃO DE PROJETOS
-- ============================================
-- Execute este script no Supabase SQL Editor

-- 1. Garantir que RLS está ativado
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- 2. Remover TODAS as políticas de DELETE (para evitar conflitos)
DO $$ 
BEGIN
    -- Remover todas as políticas de DELETE
    DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
    DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;
    DROP POLICY IF EXISTS "Professores podem eliminar" ON projects;
    DROP POLICY IF EXISTS "Todos podem eliminar" ON projects;
    DROP POLICY IF EXISTS "policy_delete_projects" ON projects;
END $$;

-- 3. Criar UMA ÚNICA política de DELETE para admins e professores
CREATE POLICY "policy_delete_projects_admin_professor" 
ON projects FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- 4. Verificar se foi criada
SELECT 
  policyname,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'projects' 
AND cmd = 'DELETE';

-- 5. Teste: Verificar permissão do utilizador atual
-- (Execute enquanto está autenticado como professor)
SELECT 
  auth.uid() as user_id,
  p.role,
  p.nome,
  CASE 
    WHEN p.role IN ('admin', 'professor') THEN '✅ TEM PERMISSÃO PARA ELIMINAR'
    ELSE '❌ SEM PERMISSÃO'
  END as status
FROM public.profiles p
WHERE p.id = auth.uid();

