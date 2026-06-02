-- ============================================
-- VERIFICAR E CORRIGIR AUTENTICAÇÃO
-- Execute este SQL no Supabase Dashboard > SQL Editor
-- ============================================

-- ============================================
-- PARTE 1: VERIFICAR UTILIZADORES NO AUTH.USERS
-- ============================================

-- Verificar se os utilizadores existem no auth.users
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
-- PARTE 2: VERIFICAR PERFIS NA BASE DE DADOS
-- ============================================

-- Verificar se os perfis existem
SELECT 
  id,
  nome,
  email,
  role,
  created_at
FROM public.profiles
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY email;

-- ============================================
-- PARTE 3: CRIAR PERFIS SE OS UTILIZADORES EXISTIREM
-- ============================================

-- Criar perfis para os utilizadores que existem no auth.users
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
  AND au.confirmed_at IS NOT NULL  -- Apenas utilizadores confirmados
ON CONFLICT (id) DO UPDATE
SET 
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  updated_at = NOW();

-- ============================================
-- PARTE 4: VERIFICAR RESULTADO FINAL
-- ============================================

-- Verificar se tudo está correto
SELECT 
  'Utilizadores no Auth' AS tipo,
  COUNT(*) AS total
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
  AND confirmed_at IS NOT NULL

UNION ALL

SELECT 
  'Perfis na Base de Dados' AS tipo,
  COUNT(*) AS total
FROM public.profiles
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- ============================================
-- PARTE 5: INSTRUÇÕES SE FALTAREM UTILIZADORES
-- ============================================

-- Se o resultado acima mostrar menos de 3 utilizadores confirmados,
-- siga estas instruções:

/*
INSTRUÇÕES PARA CRIAR UTILIZADORES NO SUPABASE AUTH:

1. Vá ao Supabase Dashboard
2. Vá a Authentication > Users
3. Clique em "Add user" > "Create new user"

Criar 3 utilizadores:

Utilizador 1 - Professor:
- Email: professor@pap.local
- Password: prof123
- Auto Confirm User: ✅ (ATIVAR!)

Utilizador 2 - Aluno Inicial:
- Email: aluno.inicial@pap.local
- Password: inic123
- Auto Confirm User: ✅ (ATIVAR!)

Utilizador 3 - Aluno Final:
- Email: aluno.final@pap.local
- Password: final123
- Auto Confirm User: ✅ (ATIVAR!)

4. Após criar os utilizadores, execute este script novamente
   para criar os perfis automaticamente
*/

-- ============================================
-- FIM
-- ============================================

