-- ============================================
-- SCHEMA COMPLETO PARA A APLICAÇÃO PAP/FCT
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- Este script cria/atualiza toda a estrutura da base de dados
-- ============================================

-- ============================================
-- PARTE 1: CRIAR TABELA PROJECTS (COM STATUS E CREATED_BY)
-- ============================================

-- Criar tabela de projetos (unificada para PAPs e FCTs)
CREATE TABLE IF NOT EXISTS projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('PAP', 'FCT')),
  ano VARCHAR(9) NOT NULL,
  aluno VARCHAR(100) NOT NULL,
  aluno_email VARCHAR(100),
  aluno_curso VARCHAR(100),
  aluno_ano_letivo VARCHAR(9),
  area VARCHAR(100),
  descricao TEXT,
  relatorio_url TEXT,
  relatorio_path VARCHAR(255),
  nota INTEGER CHECK (nota >= 0 AND nota <= 20),
  status VARCHAR(20) DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Adicionar colunas se não existirem (para atualizações)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'projects' AND column_name = 'status') THEN
    ALTER TABLE projects ADD COLUMN status VARCHAR(20) DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'));
    RAISE NOTICE 'Coluna status adicionada';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'projects' AND column_name = 'created_by') THEN
    ALTER TABLE projects ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
    RAISE NOTICE 'Coluna created_by adicionada';
  END IF;
END $$;

-- Criar índices para performance
CREATE INDEX IF NOT EXISTS idx_projects_tipo ON projects(tipo);
CREATE INDEX IF NOT EXISTS idx_projects_ano ON projects(ano);
CREATE INDEX IF NOT EXISTS idx_projects_area ON projects(area);
CREATE INDEX IF NOT EXISTS idx_projects_aluno ON projects(aluno);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);

-- ============================================
-- PARTE 2: CRIAR TABELA UTILIZADORES
-- ============================================

-- Criar tabela de utilizadores (referencia auth.users)
CREATE TABLE IF NOT EXISTS utilizadores (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  role VARCHAR(20) DEFAULT 'aluno_inicial' CHECK (role IN ('admin', 'professor', 'aluno_inicial', 'aluno_final')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- PARTE 3: SINCRONIZAR UTILIZADORES COM AUTH.USERS E PROFILES
-- ============================================

-- Sincronizar utilizadores de auth.users para utilizadores
-- Tenta obter role de profiles primeiro, depois usa lógica padrão
-- Primeiro, remover registos com email que não corresponde ao ID correto do auth.users
DELETE FROM utilizadores u1
WHERE EXISTS (
  SELECT 1 FROM auth.users u2
  WHERE u2.email = u1.email
  AND u2.id != u1.id
);

-- Agora inserir/atualizar utilizadores (apenas os que existem em auth.users)
INSERT INTO utilizadores (id, nome, email, role)
SELECT 
  u.id,
  COALESCE(
    u.raw_user_meta_data->>'nome',
    (SELECT nome FROM profiles WHERE id = u.id LIMIT 1),
    split_part(u.email, '@', 1)
  ) AS nome,
  u.email,
  COALESCE(
    (SELECT role::text FROM profiles WHERE id = u.id LIMIT 1),
    CASE 
      WHEN u.email = 'admin@pap.local' THEN 'admin'::VARCHAR(20)
      WHEN u.email = 'professor@pap.local' THEN 'professor'::VARCHAR(20)
      WHEN u.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::VARCHAR(20)
      WHEN u.email = 'aluno.final@pap.local' THEN 'aluno_final'::VARCHAR(20)
      ELSE 'aluno_inicial'::VARCHAR(20)
    END
  ) AS role
FROM auth.users AS u
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  nome = COALESCE(EXCLUDED.nome, utilizadores.nome),
  role = COALESCE(EXCLUDED.role, utilizadores.role),
  updated_at = NOW();

-- ============================================
-- PARTE 4: CRIAR TABELA TURMAS
-- ============================================

CREATE TABLE IF NOT EXISTS turmas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  ano_letivo VARCHAR(9) NOT NULL,
  curso VARCHAR(100),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turmas_ano_letivo ON turmas(ano_letivo);
CREATE INDEX IF NOT EXISTS idx_turmas_created_by ON turmas(created_by);

-- ============================================
-- PARTE 5: CRIAR TABELA ALUNO_TURMA
-- ============================================

CREATE TABLE IF NOT EXISTS aluno_turma (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  aluno_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  turma_id UUID REFERENCES turmas(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(aluno_id, turma_id)
);

CREATE INDEX IF NOT EXISTS idx_aluno_turma_aluno ON aluno_turma(aluno_id);
CREATE INDEX IF NOT EXISTS idx_aluno_turma_turma ON aluno_turma(turma_id);

-- ============================================
-- PARTE 6: CRIAR TABELA FCT_SUMARIOS
-- ============================================

CREATE TABLE IF NOT EXISTS fct_sumarios (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  fct_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  aluno_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  sumario TEXT NOT NULL,
  horas_trabalhadas DECIMAL(5,2) DEFAULT 0,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  aprovado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  aprovado_em TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fct_sumarios_fct ON fct_sumarios(fct_id);
CREATE INDEX IF NOT EXISTS idx_fct_sumarios_aluno ON fct_sumarios(aluno_id);
CREATE INDEX IF NOT EXISTS idx_fct_sumarios_status ON fct_sumarios(status);

-- ============================================
-- PARTE 7: HABILITAR ROW LEVEL SECURITY
-- ============================================

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE utilizadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE turmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE aluno_turma ENABLE ROW LEVEL SECURITY;
ALTER TABLE fct_sumarios ENABLE ROW LEVEL SECURITY;

-- ============================================
-- PARTE 8: REMOVER POLÍTICAS ANTIGAS
-- ============================================

-- Remover todas as políticas antigas de projects
DROP POLICY IF EXISTS "Todos podem ver projects" ON projects;
DROP POLICY IF EXISTS "Todos podem ver projects aprovados" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem ver todos projects" ON projects;
DROP POLICY IF EXISTS "Alunos podem ver seus projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem inserir projects" ON projects;
DROP POLICY IF EXISTS "Alunos finais podem criar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem criar projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;

-- Remover políticas antigas de utilizadores
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON utilizadores;
DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON utilizadores;
DROP POLICY IF EXISTS "Todos podem ver utilizadores" ON utilizadores;

-- ============================================
-- PARTE 9: POLÍTICAS RLS PARA PROJECTS
-- ============================================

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

-- Política: Admins e professores podem ver TODOS os projects
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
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
  (
    EXISTS (
      SELECT 1 FROM utilizadores 
      WHERE id = auth.uid() AND role = 'aluno_final'
    )
    OR
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'aluno_final'
    )
  )
  AND status = 'pending'
  AND created_by = auth.uid()
);

-- Política: Admins e professores podem criar projects (qualquer status)
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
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
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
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
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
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
-- PARTE 10: POLÍTICAS RLS PARA UTILIZADORES
-- ============================================

-- Política: Todos autenticados podem ver utilizadores
CREATE POLICY "Todos podem ver utilizadores" 
ON utilizadores FOR SELECT 
TO authenticated
USING (true);

-- Política: Apenas admins podem gerir utilizadores
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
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
-- PARTE 11: POLÍTICAS RLS PARA TURMAS
-- ============================================

-- Remover políticas antigas de turmas
DROP POLICY IF EXISTS "Todos podem ver turmas" ON turmas;
DROP POLICY IF EXISTS "Admins e professores podem gerir turmas" ON turmas;

-- Política: Todos autenticados podem ver turmas
CREATE POLICY "Todos podem ver turmas" 
ON turmas FOR SELECT 
TO authenticated
USING (true);

-- Política: Admins e professores podem gerir turmas
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
CREATE POLICY "Admins e professores podem gerir turmas" 
ON turmas FOR ALL 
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

-- ============================================
-- PARTE 12: POLÍTICAS RLS PARA ALUNO_TURMA
-- ============================================

-- Remover políticas antigas de aluno_turma
DROP POLICY IF EXISTS "Todos podem ver aluno_turma" ON aluno_turma;
DROP POLICY IF EXISTS "Admins e professores podem gerir aluno_turma" ON aluno_turma;

-- Política: Todos autenticados podem ver aluno_turma
CREATE POLICY "Todos podem ver aluno_turma" 
ON aluno_turma FOR SELECT 
TO authenticated
USING (true);

-- Política: Admins e professores podem gerir aluno_turma
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
CREATE POLICY "Admins e professores podem gerir aluno_turma" 
ON aluno_turma FOR ALL 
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

-- ============================================
-- PARTE 13: POLÍTICAS RLS PARA FCT_SUMARIOS
-- ============================================

-- Remover políticas antigas de fct_sumarios
DROP POLICY IF EXISTS "Alunos podem ver seus sumários" ON fct_sumarios;
DROP POLICY IF EXISTS "Alunos finais podem criar sumários" ON fct_sumarios;
DROP POLICY IF EXISTS "Alunos podem atualizar seus sumários pendentes" ON fct_sumarios;
DROP POLICY IF EXISTS "Admins e professores podem aprovar sumários" ON fct_sumarios;
DROP POLICY IF EXISTS "Admins e professores podem eliminar sumários" ON fct_sumarios;

-- Política: Alunos podem ver seus próprios sumários
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
CREATE POLICY "Alunos podem ver seus sumários" 
ON fct_sumarios FOR SELECT 
TO authenticated
USING (
  aluno_id = auth.uid()
  OR
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
);

-- Política: Alunos finais podem criar sumários
CREATE POLICY "Alunos finais podem criar sumários" 
ON fct_sumarios FOR INSERT 
TO authenticated
WITH CHECK (
  aluno_id = auth.uid()
  AND
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'aluno_final'
  )
);

-- Política: Alunos podem atualizar seus próprios sumários pendentes
CREATE POLICY "Alunos podem atualizar seus sumários pendentes" 
ON fct_sumarios FOR UPDATE 
TO authenticated
USING (
  aluno_id = auth.uid() AND status = 'pending'
)
WITH CHECK (
  aluno_id = auth.uid() AND status = 'pending'
);

-- Política: Admins e professores podem aprovar/rejeitar sumários
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
CREATE POLICY "Admins e professores podem aprovar sumários" 
ON fct_sumarios FOR UPDATE 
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

-- Política: Admins e professores podem eliminar sumários
-- IMPORTANTE: Usar apenas profiles para evitar recursão infinita
CREATE POLICY "Admins e professores podem eliminar sumários" 
ON fct_sumarios FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 14: STORAGE (RELATÓRIOS)
-- ============================================

-- Criar bucket para relatórios (se não existir)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('reports', 'reports', true)
ON CONFLICT (id) DO NOTHING;

-- Remover políticas antigas de storage
DROP POLICY IF EXISTS "Professores podem fazer upload de relatórios" ON storage.objects;
DROP POLICY IF EXISTS "Todos podem fazer download de relatórios" ON storage.objects;
DROP POLICY IF EXISTS "Admins e professores podem fazer upload" ON storage.objects;

-- Política: Admins e professores podem fazer upload de relatórios
CREATE POLICY "Admins e professores podem fazer upload" 
ON storage.objects FOR INSERT 
WITH CHECK (
  bucket_id = 'reports' AND
  auth.uid() IS NOT NULL AND
  (
    EXISTS (
      SELECT 1 FROM utilizadores 
      WHERE id = auth.uid() AND role IN ('admin', 'professor')
    )
    OR
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'professor')
    )
  )
);

-- Política: Todos podem fazer download de relatórios (público)
CREATE POLICY "Todos podem fazer download de relatórios" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'reports');

-- ============================================
-- PARTE 15: INSERIR DADOS DE EXEMPLO (OPCIONAL)
-- ============================================

-- Inserir dados de exemplo apenas se não existirem
INSERT INTO projects (titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota, status)
SELECT * FROM (VALUES
  ('Sistema de Gestão de Biblioteca Escolar', 'PAP', '2024/2025', 'Martim Silva', 'martim@example.com', 'TGPSI', '2024/2025', 'Programação', 'Gestão de acervo, empréstimos e relatórios.', 18, 'approved'),
  ('Portal de PAPs e FCTs', 'PAP', '2024/2025', 'Beatriz Sousa', 'beatriz@example.com', 'TGPSI', '2024/2025', 'Programação', 'Portal para consulta e pesquisa de projetos.', 17, 'approved'),
  ('Aplicação de Tarefas com Notificações', 'PAP', '2023/2024', 'Rafael Gomes', 'rafael@example.com', 'TGPSI', '2023/2024', 'Programação', 'App web para gerir tarefas com alertas por e‑mail.', 16, 'approved'),
  ('Dashboard de Vendas para Pequenos Negócios', 'PAP', '2023/2024', 'Sofia Pinto', 'sofia@example.com', 'TGPSI', '2023/2024', 'Data/BI', 'Dashboard com KPIs e gráficos interativos.', 19, 'approved'),
  ('App Mobile de Gestão de Treinos', 'PAP', '2022/2023', 'Diogo Costa', 'diogo@example.com', 'TGPSI', '2022/2023', 'Mobile', 'Aplicação híbrida para planear e registar treinos.', 15, 'approved'),
  ('Website Institucional para ONG Local', 'FCT', '2024/2025', 'Inês Rocha', 'ines@example.com', 'TGPSI', '2023/2024', 'Web Design', 'Site institucional responsive para ONG local.', 18, 'approved'),
  ('Suporte e Manutenção de Rede Escolar', 'FCT', '2024/2025', 'João Marques', 'joao@example.com', 'TGPSI', '2024/2025', 'Redes', 'Inventário de equipamentos e monitorização básica.', 17, 'approved'),
  ('Automação de Relatórios em Excel', 'FCT', '2022/2023', 'Carla Ferreira', 'carla@example.com', 'TGPSI', '2022/2023', 'Automação', 'Macros e scripts para geração automática de relatórios.', 16, 'approved'),
  ('Landing Page para Evento Municipal', 'FCT', '2024/2025', 'Luís Ribeiro', 'luis@example.com', 'TGPSI', '2024/2025', 'Front-end', 'Landing responsiva com formulário de inscrição.', 18, 'approved'),
  ('Protótipo de Chatbot para Atendimento', 'FCT', '2023/2024', 'Ana Mendes', 'ana@example.com', 'TGPSI', '2023/2024', 'IA', 'Chatbot FAQ integrado no site da organização.', 17, 'approved')
) AS v(titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota, status)
WHERE NOT EXISTS (
  SELECT 1 FROM projects 
  WHERE projects.titulo = v.titulo 
  AND projects.aluno = v.aluno 
  AND projects.ano = v.ano
);

-- ============================================
-- PARTE 16: VERIFICAÇÃO FINAL
-- ============================================

DO $$
DECLARE
  project_count INTEGER;
  utilizador_count INTEGER;
  turma_count INTEGER;
  sumario_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO project_count FROM projects;
  SELECT COUNT(*) INTO utilizador_count FROM utilizadores;
  SELECT COUNT(*) INTO turma_count FROM turmas;
  SELECT COUNT(*) INTO sumario_count FROM fct_sumarios;
  
  RAISE NOTICE '✅ Tabela projects: % registos', project_count;
  RAISE NOTICE '✅ Tabela utilizadores: % registos', utilizador_count;
  RAISE NOTICE '✅ Tabela turmas: % registos', turma_count;
  RAISE NOTICE '✅ Tabela fct_sumarios: % registos', sumario_count;
  RAISE NOTICE '';
  RAISE NOTICE '✅ Base de dados criada/atualizada com sucesso!';
  RAISE NOTICE '';
  RAISE NOTICE '📋 Funcionalidades disponíveis:';
  RAISE NOTICE '   - Sistema de pendentes para PAPs/FCTs';
  RAISE NOTICE '   - Gestão de turmas';
  RAISE NOTICE '   - Sumários de FCT';
  RAISE NOTICE '   - Suporte para roles: admin, professor, aluno_inicial, aluno_final';
  RAISE NOTICE '';
  RAISE NOTICE '⚠️ IMPORTANTE:';
  RAISE NOTICE '   - Certifique-se de que os utilizadores existem em auth.users';
  RAISE NOTICE '   - Os utilizadores serão sincronizados automaticamente para utilizadores';
  RAISE NOTICE '   - Execute este script sempre que adicionar novos utilizadores';
END $$;

-- ============================================
-- FIM DO SCRIPT
-- ============================================

