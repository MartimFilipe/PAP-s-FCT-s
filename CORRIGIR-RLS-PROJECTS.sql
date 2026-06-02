-- ============================================
-- CORREÇÃO DAS POLÍTICAS RLS PARA PROJECTS
-- ============================================
-- Execute este script no Supabase SQL Editor
-- para corrigir as políticas RLS que estão a impedir a criação de projetos

-- Remover TODAS as políticas antigas de INSERT para evitar conflitos
DROP POLICY IF EXISTS "Todos podem ver projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem inserir projects" ON projects;
DROP POLICY IF EXISTS "Alunos finais podem criar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem criar projects" ON projects;
DROP POLICY IF EXISTS "Todos podem ver projects aprovados" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem ver todos projects" ON projects;
DROP POLICY IF EXISTS "Alunos podem ver seus projects" ON projects;

-- ============================================
-- POLÍTICAS DE SELECT (VER)
-- ============================================

-- Política: Todos autenticados podem ver projects aprovados
CREATE POLICY "Todos podem ver projects aprovados" 
ON projects FOR SELECT 
TO authenticated
USING (
  status = 'approved' OR status IS NULL
);

-- Política: Admins e professores podem ver TODOS os projects (incluindo pending)
CREATE POLICY "Admins e professores podem ver todos projects" 
ON projects FOR SELECT 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- Política: Alunos finais podem ver seus próprios projects pendentes
CREATE POLICY "Alunos podem ver seus projects" 
ON projects FOR SELECT 
TO authenticated
USING (
  created_by = auth.uid() OR
  status = 'approved' OR status IS NULL
);

-- ============================================
-- POLÍTICAS DE INSERT (CRIAR)
-- ============================================

-- Política: Alunos finais podem criar projects (vão para pending)
-- NOTA: Esta política permite que alunos finais criem projetos com status 'pending'
-- Se o status não for especificado, será definido como 'pending' no código
CREATE POLICY "Alunos finais podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role = 'aluno_final'
  )
  AND (status = 'pending' OR status IS NULL)
);

-- Política: Admins e professores podem criar projects (qualquer status)
CREATE POLICY "Admins e professores podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- ============================================
-- POLÍTICAS DE UPDATE (ATUALIZAR)
-- ============================================

-- Remover políticas antigas de UPDATE
DROP POLICY IF EXISTS "Apenas professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem atualizar projects" ON projects;

-- Política: Admins e professores podem atualizar projects
CREATE POLICY "Admins e professores podem atualizar projects" 
ON projects FOR UPDATE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- ============================================
-- POLÍTICAS DE DELETE (ELIMINAR)
-- ============================================

-- Remover políticas antigas de DELETE
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;

-- Política: Admins e professores podem eliminar projects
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

-- ============================================
-- VERIFICAÇÃO
-- ============================================

-- Verificar se as políticas foram criadas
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
WHERE tablename = 'projects'
ORDER BY cmd, policyname;

