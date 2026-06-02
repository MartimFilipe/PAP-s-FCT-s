-- Esquema corrigido para Supabase
-- Execute este SQL no SQL Editor do Supabase Dashboard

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

-- Criar tabela de utilizadores
CREATE TABLE IF NOT EXISTS utilizadores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  role VARCHAR(20) DEFAULT 'aluno_inicial' CHECK (role IN ('admin', 'professor', 'aluno_inicial', 'aluno_final')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Inserir utilizadores padrão (se não existirem)
INSERT INTO utilizadores (nome, email, role) VALUES
('Professor/a', 'professor@pap.local', 'professor'),
('Aluno Inicial', 'aluno.inicial@pap.local', 'aluno_inicial'),
('Aluno Final', 'aluno.final@pap.local', 'aluno_final')
ON CONFLICT (email) DO NOTHING;

-- Inserir dados de exemplo
INSERT INTO projects (titulo, tipo, ano, aluno, aluno_email, aluno_curso, aluno_ano_letivo, area, descricao, nota) VALUES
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
ON CONFLICT (id) DO NOTHING;

-- Configurar Row Level Security (RLS)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE utilizadores ENABLE ROW LEVEL SECURITY;

-- Políticas de segurança para projects
DROP POLICY IF EXISTS "Todos podem ver projects" ON projects;
CREATE POLICY "Todos podem ver projects" ON projects FOR SELECT USING (true);

DROP POLICY IF EXISTS "Apenas professores podem inserir projects" ON projects;
CREATE POLICY "Apenas professores podem inserir projects" ON projects FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

DROP POLICY IF EXISTS "Apenas professores podem atualizar projects" ON projects;
CREATE POLICY "Apenas professores podem atualizar projects" ON projects FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
CREATE POLICY "Apenas professores podem eliminar projects" ON projects FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

-- Políticas de segurança para utilizadores
DROP POLICY IF EXISTS "Utilizadores podem ver o próprio perfil" ON utilizadores;
CREATE POLICY "Utilizadores podem ver o próprio perfil" ON utilizadores FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Apenas admins podem gerir utilizadores" ON utilizadores;
CREATE POLICY "Apenas admins podem gerir utilizadores" ON utilizadores FOR ALL USING (
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Criar bucket para relatórios (se não existir)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('reports', 'reports', true)
ON CONFLICT (id) DO NOTHING;

-- Política para upload de ficheiros
DROP POLICY IF EXISTS "Professores podem fazer upload de relatórios" ON storage.objects;
CREATE POLICY "Professores podem fazer upload de relatórios" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'reports' AND
  EXISTS (
    SELECT 1 FROM utilizadores 
    WHERE id = auth.uid() AND role = 'professor'
  )
);

-- Política para download de ficheiros
DROP POLICY IF EXISTS "Todos podem fazer download de relatórios" ON storage.objects;
CREATE POLICY "Todos podem fazer download de relatórios" ON storage.objects FOR SELECT USING (bucket_id = 'reports');
