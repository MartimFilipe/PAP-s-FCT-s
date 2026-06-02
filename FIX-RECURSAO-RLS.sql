-- ============================================
-- CORRIGIR RECURSÃO INFINITA NAS POLÍTICAS RLS
-- Execute este script para corrigir o erro de recursão
-- ============================================

-- ============================================
-- PARTE 1: REMOVER TODAS AS POLÍTICAS ANTIGAS
-- ============================================

-- Remover todas as políticas de utilizadores que causam recursão
DROP POLICY IF EXISTS "Todos podem ver utilizadores" ON utilizadores;
DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON utilizadores;
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON utilizadores;

-- Remover políticas de turmas
DROP POLICY IF EXISTS "Todos podem ver turmas" ON turmas;
DROP POLICY IF EXISTS "Admins e professores podem gerir turmas" ON turmas;

-- Remover políticas de aluno_turma
DROP POLICY IF EXISTS "Todos podem ver aluno_turma" ON aluno_turma;
DROP POLICY IF EXISTS "Admins e professores podem gerir aluno_turma" ON aluno_turma;

-- Remover políticas de fct_sumarios
DROP POLICY IF EXISTS "Alunos podem ver seus sumários" ON fct_sumarios;
DROP POLICY IF EXISTS "Alunos finais podem criar sumários" ON fct_sumarios;
DROP POLICY IF EXISTS "Alunos podem atualizar seus sumários pendentes" ON fct_sumarios;
DROP POLICY IF EXISTS "Admins e professores podem aprovar sumários" ON fct_sumarios;
DROP POLICY IF EXISTS "Admins e professores podem eliminar sumários" ON fct_sumarios;

-- ============================================
-- PARTE 2: CRIAR POLÍTICAS SIMPLES PARA UTILIZADORES (SEM RECURSÃO)
-- ============================================

-- Política: Todos autenticados podem ver utilizadores (sem verificar role)
CREATE POLICY "Todos podem ver utilizadores" 
ON utilizadores FOR SELECT 
TO authenticated
USING (true);

-- Política: Apenas admins podem gerir utilizadores (usando profiles para evitar recursão)
CREATE POLICY "Apenas admins podem gerir utilizadores" 
ON utilizadores FOR ALL 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- ============================================
-- PARTE 3: ATUALIZAR POLÍTICAS DE PROJECTS PARA USAR PROFILES PRIMEIRO
-- ============================================

-- Remover políticas antigas de projects
DROP POLICY IF EXISTS "Todos podem ver projects aprovados" ON projects;
DROP POLICY IF EXISTS "Alunos podem ver seus projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem ver todos projects" ON projects;
DROP POLICY IF EXISTS "Alunos finais podem criar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem criar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;

-- Política: TODOS autenticados podem ver projects aprovados
CREATE POLICY "Todos podem ver projects aprovados" 
ON projects FOR SELECT 
TO authenticated
USING (
  status = 'approved' OR status IS NULL
);

-- Política: Alunos finais podem ver seus próprios projects (incluindo pendentes)
CREATE POLICY "Alunos podem ver seus projects" 
ON projects FOR SELECT 
TO authenticated
USING (
  created_by = auth.uid()
);

-- Política: Admins e professores podem ver TODOS os projects (usando profiles para evitar recursão)
CREATE POLICY "Admins e professores podem ver todos projects" 
ON projects FOR SELECT 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
);

-- Política: Alunos finais podem criar projects (status = pending)
CREATE POLICY "Alunos finais podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'aluno_final'
  )
  AND status = 'pending'
  AND created_by = auth.uid()
);

-- Política: Admins e professores podem criar projects (qualquer status)
CREATE POLICY "Admins e professores podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
);

-- Política: Admins e professores podem atualizar projects
CREATE POLICY "Admins e professores podem atualizar projects" 
ON projects FOR UPDATE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
);

-- Política: Admins e professores podem eliminar projects
CREATE POLICY "Admins e professores podem eliminar projects" 
ON projects FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 4: VERIFICAR SE OS PROJETOS AINDA EXISTEM
-- ============================================

-- Verificar quantos projetos existem
SELECT 
  'Total de projetos' AS tipo,
  COUNT(*) AS total
FROM projects
UNION ALL
SELECT 
  'PAPs' AS tipo,
  COUNT(*) AS total
FROM projects
WHERE tipo = 'PAP'
UNION ALL
SELECT 
  'FCTs' AS tipo,
  COUNT(*) AS total
FROM projects
WHERE tipo = 'FCT'
UNION ALL
SELECT 
  'Aprovados' AS tipo,
  COUNT(*) AS total
FROM projects
WHERE status = 'approved' OR status IS NULL
UNION ALL
SELECT 
  'Pendentes' AS tipo,
  COUNT(*) AS total
FROM projects
WHERE status = 'pending';

-- Se não houver projetos, inserir dados de exemplo
DO $$
DECLARE
  project_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO project_count FROM projects;
  
  IF project_count = 0 THEN
    RAISE NOTICE '⚠️ Nenhum projeto encontrado! Inserindo dados de exemplo...';
    
    INSERT INTO projects (titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota, status)
    VALUES
      ('Sistema de Gestão de Biblioteca Escolar', 'PAP', '2024/2025', 'Martim Silva', 'martim@example.com', 'TGPSI', '2024/2025', 'Programação', 'Gestão de acervo, empréstimos e relatórios.', 18, 'approved'),
      ('Portal de PAPs e FCTs', 'PAP', '2024/2025', 'Beatriz Sousa', 'beatriz@example.com', 'TGPSI', '2024/2025', 'Programação', 'Portal para consulta e pesquisa de projetos.', 17, 'approved'),
      ('Aplicação de Tarefas com Notificações', 'PAP', '2023/2024', 'Rafael Gomes', 'rafael@example.com', 'TGPSI', '2023/2024', 'Programação', 'App web para gerir tarefas com alertas por e‑mail.', 16, 'approved'),
      ('Dashboard de Vendas para Pequenos Negócios', 'PAP', '2023/2024', 'Sofia Pinto', 'sofia@example.com', 'TGPSI', '2023/2024', 'Data/BI', 'Dashboard com KPIs e gráficos interativos.', 19, 'approved'),
      ('App Mobile de Gestão de Treinos', 'PAP', '2022/2023', 'Diogo Costa', 'diogo@example.com', 'TGPSI', '2022/2023', 'Mobile', 'Aplicação híbrida para planear e registar treinos.', 15, 'approved'),
      ('Website Institucional para ONG Local', 'FCT', '2024/2025', 'Inês Rocha', 'ines@example.com', 'TGPSI', '2023/2024', 'Web Design', 'Site institucional responsive para ONG local.', 18, 'approved'),
      ('Suporte e Manutenção de Rede Escolar', 'FCT', '2024/2025', 'João Marques', 'joao@example.com', 'TGPSI', '2024/2025', 'Redes', 'Inventário de equipamentos e monitorização básica.', 17, 'approved'),
      ('Automação de Relatórios em Excel', 'FCT', '2022/2023', 'Carla Ferreira', 'carla@example.com', 'TGPSI', '2022/2023', 'Automação', 'Macros e scripts para geração automática de relatórios.', 16, 'approved'),
      ('Landing Page para Evento Municipal', 'FCT', '2024/2025', 'Luís Ribeiro', 'luis@example.com', 'TGPSI', '2024/2025', 'Front-end', 'Landing responsiva com formulário de inscrição.', 18, 'approved'),
      ('Protótipo de Chatbot para Atendimento', 'FCT', '2023/2024', 'Ana Mendes', 'ana@example.com', 'TGPSI', '2023/2024', 'IA', 'Chatbot FAQ integrado no site da organização.', 17, 'approved');
    
    RAISE NOTICE '✅ 10 projetos de exemplo inseridos!';
  ELSE
    RAISE NOTICE '✅ % projetos encontrados na base de dados', project_count;
  END IF;
END $$;

-- ============================================
-- PARTE 5: VERIFICAÇÃO FINAL
-- ============================================

-- Verificar políticas criadas
SELECT 
  tablename,
  policyname,
  cmd
FROM pg_policies 
WHERE tablename IN ('projects', 'utilizadores')
ORDER BY tablename, cmd;

-- Verificar projetos novamente
SELECT COUNT(*) as total_projetos FROM projects;

-- ============================================
-- FIM DO SCRIPT
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ Políticas RLS corrigidas!';
  RAISE NOTICE '✅ Recursão infinita resolvida!';
  RAISE NOTICE '✅ Agora as políticas usam "profiles" em vez de "utilizadores" para evitar recursão';
END $$;

