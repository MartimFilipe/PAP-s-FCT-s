-- ============================================
-- VERIFICAR PERMISSÕES DE ADMIN VS PROFESSOR
-- Execute este script para verificar se admins têm todas as permissões
-- ============================================

-- ============================================
-- PARTE 1: VERIFICAR POLÍTICAS DE PROJECTS
-- ============================================

SELECT 
  'PROJECTS - SELECT' AS operacao,
  policyname,
  qual AS condicao
FROM pg_policies 
WHERE tablename = 'projects' AND cmd = 'SELECT'
ORDER BY policyname;

SELECT 
  'PROJECTS - INSERT' AS operacao,
  policyname,
  with_check AS condicao
FROM pg_policies 
WHERE tablename = 'projects' AND cmd = 'INSERT'
ORDER BY policyname;

SELECT 
  'PROJECTS - UPDATE' AS operacao,
  policyname,
  qual AS condicao
FROM pg_policies 
WHERE tablename = 'projects' AND cmd = 'UPDATE'
ORDER BY policyname;

SELECT 
  'PROJECTS - DELETE' AS operacao,
  policyname,
  qual AS condicao
FROM pg_policies 
WHERE tablename = 'projects' AND cmd = 'DELETE'
ORDER BY policyname;

-- ============================================
-- PARTE 2: VERIFICAR POLÍTICAS DE UTILIZADORES
-- ============================================

SELECT 
  'UTILIZADORES - ALL' AS operacao,
  policyname,
  qual AS condicao
FROM pg_policies 
WHERE tablename = 'utilizadores'
ORDER BY cmd, policyname;

-- ============================================
-- PARTE 3: VERIFICAR POLÍTICAS DE TURMAS
-- ============================================

SELECT 
  'TURMAS - ALL' AS operacao,
  policyname,
  cmd,
  qual AS condicao
FROM pg_policies 
WHERE tablename = 'turmas'
ORDER BY cmd, policyname;

-- ============================================
-- PARTE 4: VERIFICAR POLÍTICAS DE FCT_SUMARIOS
-- ============================================

SELECT 
  'FCT_SUMARIOS - ALL' AS operacao,
  policyname,
  cmd,
  qual AS condicao
FROM pg_policies 
WHERE tablename = 'fct_sumarios'
ORDER BY cmd, policyname;

-- ============================================
-- PARTE 5: RESUMO DE PERMISSÕES
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'RESUMO DE PERMISSÕES';
  RAISE NOTICE '========================================';
  RAISE NOTICE '';
  RAISE NOTICE '✅ ADMIN deve ter:';
  RAISE NOTICE '   - Todas as permissões de PROFESSOR';
  RAISE NOTICE '   - Permissão exclusiva: Gerir utilizadores';
  RAISE NOTICE '';
  RAISE NOTICE '✅ PROFESSOR deve ter:';
  RAISE NOTICE '   - Ver todos os projects';
  RAISE NOTICE '   - Criar/atualizar/eliminar projects';
  RAISE NOTICE '   - Gerir turmas';
  RAISE NOTICE '   - Aprovar/rejeitar projetos pendentes';
  RAISE NOTICE '   - Aprovar/rejeitar sumários de FCT';
  RAISE NOTICE '';
  RAISE NOTICE '❌ PROFESSOR NÃO deve ter:';
  RAISE NOTICE '   - Gerir utilizadores (apenas ADMIN)';
  RAISE NOTICE '';
END $$;

