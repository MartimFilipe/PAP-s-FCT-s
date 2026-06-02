-- ============================================
-- CORRIGIR VISUALIZAÇÃO DE PROJETOS PARA ADMIN E ALUNO INICIAL
-- Execute este script no Supabase SQL Editor
-- ============================================

-- ============================================
-- PARTE 1: VERIFICAR ESTADO ATUAL
-- ============================================

-- Verificar quantos projetos existem
SELECT 
  COUNT(*) as total_projetos,
  COUNT(CASE WHEN status = 'approved' OR status IS NULL THEN 1 END) as aprovados,
  COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendentes,
  COUNT(CASE WHEN tipo = 'PAP' THEN 1 END) as paps,
  COUNT(CASE WHEN tipo = 'FCT' THEN 1 END) as fcts
FROM projects;

-- Verificar políticas RLS atuais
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
ORDER BY policyname;

-- Verificar se RLS está ativo
SELECT 
  tablename, 
  rowsecurity 
FROM pg_tables 
WHERE tablename = 'projects';

-- ============================================
-- PARTE 2: REMOVER TODAS AS POLÍTICAS ANTIGAS
-- ============================================

-- Remover TODAS as políticas de projects para começar do zero
DROP POLICY IF EXISTS "Todos podem ver projects" ON projects;
DROP POLICY IF EXISTS "Todos podem ver projects aprovados" ON projects;
DROP POLICY IF EXISTS "Alunos podem ver seus projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem ver todos projects" ON projects;
DROP POLICY IF EXISTS "Alunos finais podem criar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem criar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem inserir projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "policy_delete_projects_admin_professor" ON projects;

-- ============================================
-- PARTE 3: CRIAR POLÍTICAS CORRETAS (SEM RECURSÃO)
-- ============================================

-- IMPORTANTE: Usar apenas a tabela 'profiles' para verificar roles
-- NUNCA usar 'utilizadores' dentro das políticas de 'projects'

-- Política 1: TODOS autenticados podem ver projects aprovados (status = 'approved' ou NULL)
-- Isto permite que aluno_inicial veja FCTs aprovadas
CREATE POLICY "Todos podem ver projects aprovados" 
ON projects FOR SELECT 
TO authenticated
USING (
  status = 'approved' OR status IS NULL
);

-- Política 2: Admins e professores podem ver TODOS os projects (incluindo pendentes)
-- Usa apenas 'profiles' para evitar recursão
CREATE POLICY "Admins e professores podem ver todos projects" 
ON projects FOR SELECT 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'professor')
  )
);

-- Política 3: Alunos finais podem ver seus próprios projects (incluindo pendentes)
CREATE POLICY "Alunos podem ver seus projects" 
ON projects FOR SELECT 
TO authenticated
USING (
  created_by = auth.uid()
);

-- ============================================
-- PARTE 4: POLÍTICAS DE INSERT (CRIAR)
-- ============================================

-- Política: Alunos finais podem criar projects (status = pending)
CREATE POLICY "Alunos finais podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'aluno_final'
  )
  AND (status = 'pending' OR status IS NULL)
);

-- Política: Admins e professores podem criar projects (status = approved)
CREATE POLICY "Admins e professores podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 5: POLÍTICAS DE UPDATE (ATUALIZAR)
-- ============================================

-- Política: Admins e professores podem atualizar projects
CREATE POLICY "Admins e professores podem atualizar projects" 
ON projects FOR UPDATE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'professor')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 6: POLÍTICAS DE DELETE (ELIMINAR)
-- ============================================

-- Política: Admins e professores podem eliminar projects
CREATE POLICY "Admins e professores podem eliminar projects" 
ON projects FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 7: INSERIR PROJETOS DE EXEMPLO SE NÃO HOUVER NENHUM
-- ============================================

DO $$
DECLARE
  project_count INTEGER;
BEGIN
  -- Contar projetos existentes
  SELECT COUNT(*) INTO project_count FROM projects;
  
  -- Se não houver projetos, inserir alguns de exemplo
  IF project_count = 0 THEN
    RAISE NOTICE 'Nenhum projeto encontrado. Inserindo projetos de exemplo...';
    
    -- Inserir projetos de exemplo (FCTs aprovadas para aluno_inicial ver)
    INSERT INTO projects (titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota, status, created_at, updated_at)
    VALUES
      ('Sistema de Gestão de Inventário', 'FCT', '2023/2024', 'João Silva', 'joao@example.com', 'TGPSI', '2023/2024', 'Desenvolvimento Web', 'Sistema completo de gestão de inventário com interface web moderna.', 18, 'approved', NOW(), NOW()),
      ('Aplicação Mobile para Turismo', 'FCT', '2023/2024', 'Maria Santos', 'maria@example.com', 'TGPSI', '2023/2024', 'Mobile', 'App mobile para guia turístico com mapas e informações locais.', 17, 'approved', NOW(), NOW()),
      ('Plataforma E-learning', 'FCT', '2022/2023', 'Pedro Costa', 'pedro@example.com', 'TGPSI', '2022/2023', 'Desenvolvimento Web', 'Plataforma completa de ensino online com vídeos e quizzes.', 19, 'approved', NOW(), NOW()),
      ('Sistema de Gestão de Biblioteca', 'PAP', '2023/2024', 'Ana Ferreira', 'ana@example.com', 'TGPSI', '2023/2024', 'Desenvolvimento Web', 'Sistema para gestão de empréstimos e catálogo de livros.', 16, 'approved', NOW(), NOW()),
      ('Dashboard de Analytics', 'PAP', '2023/2024', 'Carlos Mendes', 'carlos@example.com', 'TGPSI', '2023/2024', 'Data Science', 'Dashboard interativo para análise de dados de vendas.', 18, 'approved', NOW(), NOW())
    ON CONFLICT DO NOTHING;
    
    RAISE NOTICE 'Projetos de exemplo inseridos com sucesso!';
  ELSE
    RAISE NOTICE 'Já existem % projetos na base de dados.', project_count;
  END IF;
END $$;

-- ============================================
-- PARTE 8: VERIFICAR RESULTADO FINAL
-- ============================================

-- Verificar projetos após correção
SELECT 
  COUNT(*) as total_projetos,
  COUNT(CASE WHEN status = 'approved' OR status IS NULL THEN 1 END) as aprovados,
  COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendentes,
  COUNT(CASE WHEN tipo = 'PAP' THEN 1 END) as paps,
  COUNT(CASE WHEN tipo = 'FCT' THEN 1 END) as fcts
FROM projects;

-- Listar políticas criadas
SELECT 
  policyname,
  cmd as operacao,
  CASE 
    WHEN qual LIKE '%profiles%' THEN 'Usa profiles (CORRETO)'
    WHEN qual LIKE '%utilizadores%' THEN 'Usa utilizadores (PODE CAUSAR RECURSÃO)'
    ELSE 'Outro'
  END as tipo_verificacao
FROM pg_policies 
WHERE tablename = 'projects'
ORDER BY policyname;

-- ============================================
-- FIM DO SCRIPT
-- ============================================
-- 
-- APÓS EXECUTAR ESTE SCRIPT:
-- 1. Recarregue a página no navegador (Ctrl+Shift+R)
-- 2. Verifique se os projetos aparecem na página inicial
-- 3. Se ainda não aparecer, verifique a consola do navegador (F12)
-- 4. Verifique se o utilizador tem um perfil na tabela 'profiles'
-- 
-- Para verificar o perfil do utilizador atual:
-- SELECT id, email, role FROM profiles WHERE email = 'seu-email@exemplo.com';
-- 
-- ============================================

