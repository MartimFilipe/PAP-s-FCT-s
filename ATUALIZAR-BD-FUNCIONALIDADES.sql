-- ============================================
-- ATUALIZAÇÃO DA BASE DE DADOS PARA NOVAS FUNCIONALIDADES
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- ============================================

-- ============================================
-- PARTE 1: ATUALIZAR TABELA PROJECTS COM STATUS
-- ============================================

-- Adicionar coluna status se não existir
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'projects' AND column_name = 'status'
  ) THEN
    ALTER TABLE projects ADD COLUMN status VARCHAR(20) DEFAULT 'approved' 
      CHECK (status IN ('pending', 'approved', 'rejected'));
    RAISE NOTICE 'Coluna status adicionada à tabela projects';
  ELSE
    RAISE NOTICE 'Coluna status já existe';
  END IF;
END $$;

-- Adicionar coluna created_by (ID do utilizador que criou)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'projects' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE projects ADD COLUMN created_by UUID REFERENCES auth.users(id);
    RAISE NOTICE 'Coluna created_by adicionada à tabela projects';
  ELSE
    RAISE NOTICE 'Coluna created_by já existe';
  END IF;
END $$;

-- Criar índice para status
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

-- ============================================
-- PARTE 2: CRIAR TABELA TURMAS
-- ============================================

CREATE TABLE IF NOT EXISTS turmas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  ano_letivo VARCHAR(9) NOT NULL,
  curso VARCHAR(100),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turmas_ano_letivo ON turmas(ano_letivo);

-- ============================================
-- PARTE 3: CRIAR TABELA ALUNO_TURMA (RELACIONAMENTO)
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
-- PARTE 4: CRIAR TABELA FCT_SUMARIOS
-- ============================================

CREATE TABLE IF NOT EXISTS fct_sumarios (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  fct_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  aluno_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  sumario TEXT NOT NULL,
  horas_trabalhadas DECIMAL(5,2) DEFAULT 0,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  aprovado_por UUID REFERENCES auth.users(id),
  aprovado_em TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fct_sumarios_fct ON fct_sumarios(fct_id);
CREATE INDEX IF NOT EXISTS idx_fct_sumarios_aluno ON fct_sumarios(aluno_id);
CREATE INDEX IF NOT EXISTS idx_fct_sumarios_status ON fct_sumarios(status);

-- ============================================
-- PARTE 5: GARANTIR QUE PROFILES TEM ROLE ADMIN
-- ============================================

-- Verificar se o enum user_role inclui 'admin'
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumlabel = 'admin' 
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')
  ) THEN
    ALTER TYPE user_role ADD VALUE 'admin';
    RAISE NOTICE 'Valor admin adicionado ao enum user_role';
  ELSE
    RAISE NOTICE 'Valor admin já existe no enum user_role';
  END IF;
END $$;

-- ============================================
-- PARTE 6: ATUALIZAR RLS PARA PROJECTS
-- ============================================

-- Remover políticas antigas
DROP POLICY IF EXISTS "Todos podem ver projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem inserir projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem atualizar projects" ON projects;
DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;

-- Política: Todos autenticados podem ver projects aprovados
CREATE POLICY "Todos podem ver projects aprovados" 
ON projects FOR SELECT 
TO authenticated
USING (status = 'approved' OR status IS NULL);

-- Política: Admins e professores podem ver todos os projects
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
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- Política: Alunos finais podem criar projects (vão para pending)
CREATE POLICY "Alunos finais podem criar projects" 
ON projects FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role = 'aluno_final'
  )
  AND status = 'pending'
);

-- Política: Admins e professores podem criar projects aprovados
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
-- PARTE 7: RLS PARA TURMAS
-- ============================================

ALTER TABLE turmas ENABLE ROW LEVEL SECURITY;

-- Política: Todos autenticados podem ver turmas
CREATE POLICY "Todos podem ver turmas" 
ON turmas FOR SELECT 
TO authenticated
USING (true);

-- Política: Apenas admins e professores podem criar turmas
CREATE POLICY "Admins e professores podem criar turmas" 
ON turmas FOR INSERT 
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- Política: Apenas admins e professores podem atualizar turmas
CREATE POLICY "Admins e professores podem atualizar turmas" 
ON turmas FOR UPDATE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- Política: Apenas admins e professores podem eliminar turmas
CREATE POLICY "Admins e professores podem eliminar turmas" 
ON turmas FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 8: RLS PARA ALUNO_TURMA
-- ============================================

ALTER TABLE aluno_turma ENABLE ROW LEVEL SECURITY;

-- Política: Todos autenticados podem ver aluno_turma
CREATE POLICY "Todos podem ver aluno_turma" 
ON aluno_turma FOR SELECT 
TO authenticated
USING (true);

-- Política: Apenas admins e professores podem gerir aluno_turma
CREATE POLICY "Admins e professores podem gerir aluno_turma" 
ON aluno_turma FOR ALL 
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
-- PARTE 9: RLS PARA FCT_SUMARIOS
-- ============================================

ALTER TABLE fct_sumarios ENABLE ROW LEVEL SECURITY;

-- Política: Alunos podem ver seus próprios sumários
CREATE POLICY "Alunos podem ver seus sumários" 
ON fct_sumarios FOR SELECT 
TO authenticated
USING (
  aluno_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- Política: Alunos finais podem criar sumários
CREATE POLICY "Alunos finais podem criar sumários" 
ON fct_sumarios FOR INSERT 
TO authenticated
WITH CHECK (
  aluno_id = auth.uid() AND
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role = 'aluno_final'
  )
);

-- Política: Alunos podem atualizar seus próprios sumários pendentes
CREATE POLICY "Alunos podem atualizar seus sumários pendentes" 
ON fct_sumarios FOR UPDATE 
TO authenticated
USING (
  aluno_id = auth.uid() AND
  status = 'pending'
)
WITH CHECK (
  aluno_id = auth.uid() AND
  status = 'pending'
);

-- Política: Admins e professores podem aprovar/rejeitar sumários
CREATE POLICY "Admins e professores podem aprovar sumários" 
ON fct_sumarios FOR UPDATE 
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

-- Política: Admins e professores podem eliminar sumários
CREATE POLICY "Admins e professores podem eliminar sumários" 
ON fct_sumarios FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'professor')
  )
);

-- ============================================
-- PARTE 10: RLS PARA PROFILES (ATUALIZAR)
-- ============================================

-- Remover políticas antigas
DROP POLICY IF EXISTS "profiles_read_all_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;

-- Política: Todos autenticados podem ver profiles
CREATE POLICY "Todos podem ver profiles" 
ON public.profiles FOR SELECT 
TO authenticated
USING (true);

-- Política: Admins podem gerir todos os profiles
CREATE POLICY "Admins podem gerir profiles" 
ON public.profiles FOR ALL 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role = 'admin'
  )
);

-- Política: Utilizadores podem atualizar seu próprio nome
CREATE POLICY "Utilizadores podem atualizar próprio nome" 
ON public.profiles FOR UPDATE 
TO authenticated
USING (auth.uid() = id)
WITH CHECK (
  auth.uid() = id AND
  -- Não permitir alterar role (apenas admins podem)
  role = (SELECT role FROM public.profiles WHERE id = auth.uid())
);

-- ============================================
-- PARTE 11: FUNÇÕES AUXILIARES
-- ============================================

-- Função para obter role do utilizador atual
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_role_val user_role;
BEGIN
  SELECT role INTO user_role_val
  FROM public.profiles
  WHERE id = auth.uid();
  
  RETURN COALESCE(user_role_val, 'aluno_inicial'::user_role);
END;
$$;

-- Função para verificar se é admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

-- Função para verificar se é professor ou admin
CREATE OR REPLACE FUNCTION public.is_professor_or_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'professor')
  );
END;
$$;

-- ============================================
-- PARTE 12: TRIGGERS
-- ============================================

-- Trigger para updated_at em turmas
CREATE OR REPLACE FUNCTION public.handle_turma_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_turma_updated ON turmas;
CREATE TRIGGER trg_turma_updated
  BEFORE UPDATE ON turmas
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_turma_updated();

-- Trigger para updated_at em fct_sumarios
CREATE OR REPLACE FUNCTION public.handle_fct_sumario_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF NEW.status IN ('approved', 'rejected') AND NEW.status != OLD.status THEN
    NEW.aprovado_por := auth.uid();
    NEW.aprovado_em := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_fct_sumario_updated ON fct_sumarios;
CREATE TRIGGER trg_fct_sumario_updated
  BEFORE UPDATE ON fct_sumarios
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_fct_sumario_updated();

-- ============================================
-- FIM DO SCRIPT
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ Base de dados atualizada com sucesso!';
  RAISE NOTICE '✅ Novas funcionalidades disponíveis:';
  RAISE NOTICE '   - Sistema de pendentes para PAPs/FCTs';
  RAISE NOTICE '   - Gestão de turmas';
  RAISE NOTICE '   - Sumários de FCT';
  RAISE NOTICE '   - Suporte para role admin';
END $$;

