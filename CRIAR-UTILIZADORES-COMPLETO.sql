-- ============================================
-- CRIAR TODOS OS UTILIZADORES NO SUPABASE
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- ============================================
-- NOTA: Este script cria os perfis. Os utilizadores devem ser criados primeiro no Auth.
-- 
-- PASSO 1: Criar utilizadores no Supabase Auth Dashboard:
--   1. Vá a: Authentication > Users > Add user > Create new user
--   2. Crie os seguintes utilizadores (ATIVAR "Auto Confirm User" para cada um):
--      - admin@pap.local / admin123
--      - professor@pap.local / prof123
--      - aluno.inicial@pap.local / inic123
--      - aluno.final@pap.local / final123
--
-- PASSO 2: Execute este SQL para criar os perfis
-- ============================================

-- Criar perfis para todos os utilizadores do auth.users
INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
SELECT 
  au.id,
  CASE 
    WHEN au.email = 'admin@pap.local' THEN 'Admin'
    WHEN au.email = 'professor@pap.local' THEN 'Professor/a'
    WHEN au.email = 'aluno.inicial@pap.local' THEN 'Aluno Inicial'
    WHEN au.email = 'aluno.final@pap.local' THEN 'Aluno Final'
    ELSE SPLIT_PART(au.email, '@', 1)
  END AS nome,
  au.email,
  CASE 
    WHEN au.email = 'admin@pap.local' THEN 'admin'::user_role
    WHEN au.email = 'professor@pap.local' THEN 'professor'::user_role
    WHEN au.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::user_role
    WHEN au.email = 'aluno.final@pap.local' THEN 'aluno_final'::user_role
    ELSE 'aluno_inicial'::user_role
  END AS role,
  au.created_at,
  NOW()
FROM auth.users au
WHERE au.email IN ('admin@pap.local', 'professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ON CONFLICT (id) DO UPDATE
SET 
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  updated_at = NOW();

-- ============================================
-- VERIFICAR RESULTADO
-- ============================================

-- Verificar perfis criados
SELECT 
  id,
  nome,
  email,
  role,
  created_at
FROM public.profiles
WHERE email IN ('admin@pap.local', 'professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY 
  CASE role
    WHEN 'admin' THEN 1
    WHEN 'professor' THEN 2
    WHEN 'aluno_final' THEN 3
    WHEN 'aluno_inicial' THEN 4
  END;

-- Verificar utilizadores no auth.users
SELECT 
  id,
  email,
  created_at,
  confirmed_at,
  CASE 
    WHEN confirmed_at IS NOT NULL THEN 'Confirmado'
    ELSE 'Não confirmado'
  END AS status
FROM auth.users
WHERE email IN ('admin@pap.local', 'professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY email;

-- ============================================
-- MENSAGEM FINAL
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ Script executado com sucesso!';
  RAISE NOTICE '';
  RAISE NOTICE '📋 Próximos passos:';
  RAISE NOTICE '1. Verifique se todos os utilizadores foram criados no Auth (Authentication > Users)';
  RAISE NOTICE '2. Verifique se todos os perfis foram criados (execute a query acima)';
  RAISE NOTICE '3. Se algum utilizador não existe no Auth, crie-o manualmente no Dashboard';
  RAISE NOTICE '4. Certifique-se de que "Auto Confirm User" está ativado para cada utilizador';
END $$;

