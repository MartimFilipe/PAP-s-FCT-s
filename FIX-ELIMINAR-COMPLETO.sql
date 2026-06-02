-- ============================================
-- FIX COMPLETO PARA ELIMINAR PROJETOS
-- Execute este script no Supabase SQL Editor
-- ============================================

-- ============================================
-- PARTE 1: VERIFICAR/CRIAR TABELA UTILIZADORES
-- ============================================

-- Criar tabela utilizadores se não existir
CREATE TABLE IF NOT EXISTS utilizadores (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  role VARCHAR(20) DEFAULT 'aluno_inicial' CHECK (role IN ('admin', 'professor', 'aluno_inicial', 'aluno_final')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Habilitar RLS na tabela utilizadores
ALTER TABLE utilizadores ENABLE ROW LEVEL SECURITY;

-- ============================================
-- PARTE 2: SINCRONIZAR UTILIZADORES
-- ============================================

-- Sincronizar utilizadores de auth.users para utilizadores
INSERT INTO utilizadores (id, nome, email, role)
SELECT 
  u.id,
  COALESCE(
    u.raw_user_meta_data->>'nome',
    p.nome,
    split_part(u.email, '@', 1)
  ) AS nome,
  u.email,
  COALESCE(
    (SELECT role FROM profiles WHERE id = u.id LIMIT 1),
    CASE 
      WHEN u.email = 'admin@pap.local' THEN 'admin'::VARCHAR(20)
      WHEN u.email = 'professor@pap.local' THEN 'professor'::VARCHAR(20)
      WHEN u.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::VARCHAR(20)
      WHEN u.email = 'aluno.final@pap.local' THEN 'aluno_final'::VARCHAR(20)
      ELSE 'aluno_inicial'::VARCHAR(20)
    END
  ) AS role
FROM auth.users AS u
LEFT JOIN profiles p ON p.id = u.id
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  nome = COALESCE(EXCLUDED.nome, utilizadores.nome),
  role = COALESCE(EXCLUDED.role, utilizadores.role),
  updated_at = NOW();

-- ============================================
-- PARTE 3: REMOVER TODAS AS POLÍTICAS DE DELETE ANTIGAS
-- ============================================

DROP POLICY IF EXISTS "Apenas professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "Admins e professores podem eliminar projects" ON projects;
DROP POLICY IF EXISTS "policy_delete_projects_admin_professor" ON projects;
DROP POLICY IF EXISTS "policy_delete_projects" ON projects;
DROP POLICY IF EXISTS "Professores e admins podem eliminar" ON projects;
DROP POLICY IF EXISTS "Delete projects policy" ON projects;

-- ============================================
-- PARTE 4: CRIAR POLÍTICA DE DELETE QUE FUNCIONA COM UTILIZADORES E PROFILES
-- ============================================

-- Política que verifica tanto utilizadores quanto profiles
CREATE POLICY "Admins e professores podem eliminar projects" 
ON projects FOR DELETE 
USING (
  auth.uid() IS NOT NULL AND
  (
    -- Verificar na tabela utilizadores
    EXISTS (
      SELECT 1 FROM utilizadores 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'professor')
    )
    OR
    -- Fallback para profiles se utilizadores não existir
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'professor')
    )
  )
);

-- ============================================
-- PARTE 5: VERIFICAÇÃO
-- ============================================

-- Verificar políticas criadas
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'projects' 
AND cmd = 'DELETE';

-- Verificar utilizadores
SELECT 
  id,
  nome,
  email,
  role
FROM utilizadores
ORDER BY role, email;

-- Teste: Verificar se o utilizador atual tem permissão
DO $$
DECLARE
  user_id UUID;
  user_role TEXT;
  has_permission BOOLEAN;
BEGIN
  user_id := auth.uid();
  
  IF user_id IS NULL THEN
    RAISE NOTICE '❌ Nenhum utilizador autenticado';
    RETURN;
  END IF;
  
  -- Tentar obter role de utilizadores
  SELECT role INTO user_role
  FROM utilizadores
  WHERE id = user_id;
  
  -- Se não encontrar, tentar profiles
  IF user_role IS NULL THEN
    SELECT role INTO user_role
    FROM profiles
    WHERE id = user_id;
  END IF;
  
  has_permission := user_role IN ('admin', 'professor');
  
  IF has_permission THEN
    RAISE NOTICE '✅ Utilizador % tem permissão para eliminar (role: %)', user_id, user_role;
  ELSE
    RAISE NOTICE '❌ Utilizador % NÃO tem permissão para eliminar (role: %)', user_id, COALESCE(user_role, 'N/A');
  END IF;
END $$;

-- ============================================
-- FIM DO SCRIPT
-- ============================================

