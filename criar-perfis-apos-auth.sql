-- ============================================
-- CRIAR PERFIS APÓS CRIAR UTILIZADORES NO AUTH
-- ============================================
-- Execute este SQL DEPOIS de criar os utilizadores no Supabase Auth
-- Vá a: Authentication > Users > Add user > Create new user

-- IMPORTANTE: Crie os utilizadores primeiro no Auth com:
-- 1. admin@pap.local / admin123
-- 2. professor@pap.local / prof123
-- 3. aluno.inicial@pap.local / inic123
-- 4. aluno.final@pap.local / final123
-- E ative "Auto Confirm User" para cada um!

-- ============================================
-- CRIAR PERFIS DOS UTILIZADORES DO AUTH
-- ============================================

-- Criar perfis diretamente dos utilizadores do auth.users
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
ORDER BY created_at DESC;

-- Verificar utilizadores no auth.users
SELECT 
  id,
  email,
  created_at,
  confirmed_at
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY created_at DESC;

-- ============================================
-- FIM
-- ============================================

-- Após executar este script:
-- 1. Verifique se os perfis foram criados (deve mostrar 3)
-- 2. Verifique se os utilizadores estão confirmados (confirmed_at não deve ser NULL)
-- 3. Teste o login na aplicação

