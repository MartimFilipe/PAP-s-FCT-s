-- ============================================
-- REORGANIZAR BASE DE DADOS - SCRIPT COMPLETO
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- ============================================

-- ============================================
-- PARTE 1: CRIAR/VERIFICAR TABELAS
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
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Criar índices para performance
CREATE INDEX IF NOT EXISTS idx_projects_tipo ON projects(tipo);
CREATE INDEX IF NOT EXISTS idx_projects_ano ON projects(ano);
CREATE INDEX IF NOT EXISTS idx_projects_area ON projects(area);
CREATE INDEX IF NOT EXISTS idx_projects_aluno ON projects(aluno);

-- Criar tabela de utilizadores (se não existir)
CREATE TABLE IF NOT EXISTS utilizadores (
  id UUID PRIMARY KEY, -- Vai referenciar auth.users.id
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  role VARCHAR(20) DEFAULT 'aluno_inicial' CHECK (role IN ('admin', 'professor', 'aluno_inicial', 'aluno_final')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- PARTE 2: SINCRONIZAR UTILIZADORES COM AUTH.USERS
-- ============================================

-- Sincronizar utilizadores de auth.users para utilizadores
-- Isto garante que todos os utilizadores autenticados têm um registo em utilizadores
INSERT INTO utilizadores (id, nome, email, role)
SELECT 
  u.id,
  COALESCE(u.raw_user_meta_data->>'nome', split_part(u.email, '@', 1)) AS nome,
  u.email,
  CASE 
    WHEN u.email = 'professor@pap.local' THEN 'professor'::VARCHAR(20)
    WHEN u.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::VARCHAR(20)
    WHEN u.email = 'aluno.final@pap.local' THEN 'aluno_final'::VARCHAR(20)
    ELSE 'aluno_inicial'::VARCHAR(20)
  END AS role
FROM auth.users AS u
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  updated_at = NOW();

-- Inserir utilizadores padrão se não existirem
INSERT INTO utilizadores (id, nome, email, role)
SELECT 
  gen_random_uuid(),
  'Professor/a',
  'professor@pap.local',
  'professor'
WHERE NOT EXISTS (SELECT 1 FROM utilizadores WHERE email = 'professor@pap.local')
UNION ALL
SELECT 
  gen_random_uuid(),
  'Aluno Inicial',
  'aluno.inicial@pap.local',
  'aluno_inicial'
WHERE NOT EXISTS (SELECT 1 FROM utilizadores WHERE email = 'aluno.inicial@pap.local')
UNION ALL
SELECT 
  gen_random_uuid(),
  'Aluno Final',
  'aluno.final@pap.local',
  'aluno_final'
WHERE NOT EXISTS (SELECT 1 FROM utilizadores WHERE email = 'aluno.final@pap.local');

-- ============================================
-- PARTE 3: INSERIR DADOS DE EXEMPLO
-- ============================================

-- Limpar dados existentes (opcional - comente se quiser manter dados existentes)
-- DELETE FROM projects;

-- Inserir dados de exemplo (apenas se não existirem)
INSERT INTO projects (titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota)
SELECT * FROM (VALUES
  ('Sistema de Gestão de Biblioteca Escolar', 'PAP', '2024/2025', 'Martim Silva', 'martim@example.com', 'TGPSI', '2024/2025', 'Programação', 'Gestão de acervo, empréstimos e relatórios.', 18),
  ('Portal de PAPs e FCTs', 'PAP', '2024/2025', 'Beatriz Sousa', 'beatriz@example.com', 'TGPSI', '2024/2025', 'Programação', 'Portal para consulta e pesquisa de projetos.', 17),
  ('Aplicação de Tarefas com Notificações', 'PAP', '2023/2024', 'Rafael Gomes', 'rafael@example.com', 'TGPSI', '2023/2024', 'Programação', 'App web para gerir tarefas com alertas por e‑mail.', 16),
  ('Dashboard de Vendas para Pequenos Negócios', 'PAP', '2023/2024', 'Sofia Pinto', 'sofia@example.com', 'TGPSI', '2023/2024', 'Data/BI', 'Dashboard com KPIs e gráficos interativos.', 19),
  ('App Mobile de Gestão de Treinos', 'PAP', '2022/2023', 'Diogo Costa', 'diogo@example.com', 'TGPSI', '2022/2023', 'Mobile', 'Aplicação híbrida para planear e registar treinos.', 15),
  ('Website Institucional para ONG Local', 'FCT', '2024/2025', 'Inês Rocha', 'ines@example.com', 'TGPSI', '2023/2024', 'Web Design', 'Site institucional responsive para ONG local.', 18),
  ('Suporte e Manutenção de Rede Escolar', 'FCT', '2024/2025', 'João Marques', 'joao@example.com', 'TGPSI', '2024/2025', 'Redes', 'Inventário de equipamentos e monitorização básica.', 17),
  ('Automação de Relatórios em Excel', 'FCT', '2022/2023', 'Carla Ferreira', 'carla@example.com', 'TGPSI', '2022/2023', 'Automação', 'Macros e scripts para geração automática de relatórios.', 16),
  ('Landing Page para Evento Municipal', 'FCT', '2024/2025', 'Luís Ribeiro', 'luis@example.com', 'TGPSI', '2024/2025', 'Front-end', 'Landing responsiva com formulário de inscrição.', 18),
  ('Protótipo de Chatbot para Atendimento', 'FCT', '2023/2024', 'Ana Mendes', 'ana@example.com', 'TGPSI', '2023/2024', 'IA', 'Chatbot FAQ integrado no site da organização.', 17)
) AS v(titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota)
WHERE NOT EXISTS (
  SELECT 1 FROM projects 
  WHERE projects.titulo = v.titulo 
  AND projects.aluno = v.aluno 
  AND projects.ano = v.ano
);

-- ============================================
-- PARTE 4: CONFIGURAR ROW LEVEL SECURITY (RLS)
-- ============================================

-- Habilitar RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE utilizadores ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas para evitar conflitos
DROP POLICY IF EXISTS "Todos podem ver projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem inserir projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON utilizadores;
DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON utilizadores;

-- ============================================
-- PARTE 5: POLÍTICAS RLS PARA PROJECTS
-- ============================================

-- Política: TODOS podem ver projects (público)
CREATE POLICY "Todos podem ver projects" 
ON projects FOR SELECT 
USING (true);

-- Política: Apenas professores autenticados podem inserir
-- Verifica se o utilizador está autenticado E é professor
CREATE POLICY "Apenas professores podem inserir projects" 
ON projects FOR INSERT 
WITH CHECK (
  auth.uid() IS NOT NULL AND
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

-- Política: Apenas professores autenticados podem atualizar
CREATE POLICY "Apenas professores podem atualizar projects" 
ON projects FOR UPDATE 
USING (
  auth.uid() IS NOT NULL AND
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
)
WITH CHECK (
  auth.uid() IS NOT NULL AND
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

-- Política: Apenas professores autenticados podem eliminar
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
-- PARTE 6: POLÍTICAS RLS PARA UTILIZADORES
-- ============================================

-- Política: Utilizadores podem ver o próprio perfil
CREATE POLICY "Utilizadores podem ver o próprio perfil" 
ON utilizadores FOR SELECT 
USING (auth.uid() = id);

-- Política: Apenas admins podem gerir utilizadores
CREATE POLICY "Apenas admins podem gerir utilizadores" 
ON utilizadores FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- ============================================
-- PARTE 7: STORAGE (RELATÓRIOS)
-- ============================================

-- Criar bucket para relatórios (se não existir)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('reports', 'reports', true)
ON CONFLICT (id) DO NOTHING;

-- Remover políticas antigas de storage
DROP POLICY IF EXISTS "Professores podem fazer upload de relatórios" ON storage.objects;
DROP POLICY IF EXISTS "Todos podem fazer download de relatórios" ON storage.objects;

-- Política: Professores podem fazer upload de relatórios
CREATE POLICY "Professores podem fazer upload de relatórios" 
ON storage.objects FOR INSERT 
WITH CHECK (
  bucket_id = 'reports' AND
  auth.uid() IS NOT NULL AND
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

-- Política: Todos podem fazer download de relatórios (público)
CREATE POLICY "Todos podem fazer download de relatórios" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'reports');

-- ============================================
-- PARTE 8: VERIFICAÇÃO FINAL
-- ============================================

-- Verificar quantos projetos existem
DO $$
DECLARE
  project_count INTEGER;
  utilizador_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO project_count FROM projects;
  SELECT COUNT(*) INTO utilizador_count FROM utilizadores;
  
  RAISE NOTICE '✅ Tabela projects: % registos', project_count;
  RAISE NOTICE '✅ Tabela utilizadores: % registos', utilizador_count;
  RAISE NOTICE '✅ Base de dados reorganizada com sucesso!';
END $$;

-- ============================================
-- FIM DO SCRIPT
-- ============================================

