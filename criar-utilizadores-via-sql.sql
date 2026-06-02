-- ============================================
-- CRIAR UTILIZADORES VIA SQL (ALTERNATIVA)
-- Execute este SQL se não conseguir aceder ao Authentication
-- ============================================
-- ⚠️ ATENÇÃO: Isto pode não funcionar dependendo das configurações do Supabase
-- Use apenas se não conseguir criar via interface

-- ============================================
-- MÉTODO 1: Usar função auth.users (se disponível)
-- ============================================

-- Verificar se consegue inserir diretamente em auth.users
-- NOTA: Isto pode falhar se não tiver permissões de administrador

-- Criar utilizador professor
DO $$
DECLARE
  user_id UUID;
BEGIN
  -- Gerar UUID
  user_id := gen_random_uuid();
  
  -- Tentar inserir no auth.users
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    user_id,
    'authenticated',
    'authenticated',
    'professor@pap.local',
    crypt('prof123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  )
  ON CONFLICT (email) DO NOTHING;
  
  RAISE NOTICE 'Utilizador professor criado: %', user_id;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Erro ao criar utilizador professor: %', SQLERRM;
END $$;

-- Criar utilizador aluno inicial
DO $$
DECLARE
  user_id UUID;
BEGIN
  user_id := gen_random_uuid();
  
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    user_id,
    'authenticated',
    'authenticated',
    'aluno.inicial@pap.local',
    crypt('inic123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  )
  ON CONFLICT (email) DO NOTHING;
  
  RAISE NOTICE 'Utilizador aluno inicial criado: %', user_id;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Erro ao criar utilizador aluno inicial: %', SQLERRM;
END $$;

-- Criar utilizador aluno final
DO $$
DECLARE
  user_id UUID;
BEGIN
  user_id := gen_random_uuid();
  
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    user_id,
    'authenticated',
    'authenticated',
    'aluno.final@pap.local',
    crypt('final123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  )
  ON CONFLICT (email) DO NOTHING;
  
  RAISE NOTICE 'Utilizador aluno final criado: %', user_id;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Erro ao criar utilizador aluno final: %', SQLERRM;
END $$;

-- ============================================
-- VERIFICAR SE OS UTILIZADORES FORAM CRIADOS
-- ============================================

SELECT 
  id,
  email,
  created_at,
  confirmed_at,
  CASE 
    WHEN confirmed_at IS NULL THEN '❌ NÃO CONFIRMADO'
    ELSE '✅ CONFIRMADO'
  END AS status
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY email;

-- ============================================
-- SE OS UTILIZADORES FORAM CRIADOS, CRIAR PERFIS
-- ============================================

-- Criar perfis automaticamente
INSERT INTO public.profiles (id, nome, email, role, created_at, updated_at)
SELECT 
  au.id,
  CASE 
    WHEN au.email = 'professor@pap.local' THEN 'Professor/a'
    WHEN au.email = 'aluno.inicial@pap.local' THEN 'Aluno Inicial'
    WHEN au.email = 'aluno.final@pap.local' THEN 'Aluno Final'
    ELSE SPLIT_PART(au.email, '@', 1)
  END AS nome,
  au.email,
  CASE 
    WHEN au.email = 'professor@pap.local' THEN 'professor'::user_role
    WHEN au.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::user_role
    WHEN au.email = 'aluno.final@pap.local' THEN 'aluno_final'::user_role
    ELSE 'aluno_inicial'::user_role
  END AS role,
  au.created_at,
  NOW()
FROM auth.users au
WHERE au.email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ON CONFLICT (id) DO UPDATE
SET 
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  updated_at = NOW();

-- ============================================
-- VERIFICAR RESULTADO FINAL
-- ============================================

-- Verificar perfis criados
SELECT 
  'Perfis criados' AS tipo,
  COUNT(*) AS total
FROM public.profiles
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- Verificar utilizadores no Auth
SELECT 
  'Utilizadores no Auth' AS tipo,
  COUNT(*) AS total
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
  AND confirmed_at IS NOT NULL;

-- ============================================
-- NOTA IMPORTANTE
-- ============================================

-- Se este script falhar com erro de permissões:
-- 1. Tente usar a interface do Supabase (modo anónimo)
-- 2. Ou contacte o suporte do Supabase
-- 3. Ou use a API do Supabase para criar os utilizadores

-- ============================================
-- FIM
-- ============================================

