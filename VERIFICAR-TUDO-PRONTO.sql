-- ============================================
-- VERIFICAR SE TUDO ESTÁ PRONTO PARA LOGIN
-- Execute este SQL no Supabase Dashboard > SQL Editor
-- ============================================

-- ============================================
-- PARTE 1: VERIFICAR UTILIZADORES NO AUTH
-- ============================================

SELECT 
  'Utilizadores no Auth' AS verificação,
  COUNT(*) AS total,
  CASE 
    WHEN COUNT(*) = 3 THEN '✅ CORRETO'
    WHEN COUNT(*) < 3 THEN '❌ FALTAM UTILIZADORES'
    ELSE '⚠️ DEMASIADOS UTILIZADORES'
  END AS status
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
  AND confirmed_at IS NOT NULL;

-- Listar utilizadores criados
SELECT 
  email,
  CASE 
    WHEN confirmed_at IS NULL THEN '❌ NÃO CONFIRMADO'
    ELSE '✅ CONFIRMADO'
  END AS status,
  created_at
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY email;

-- ============================================
-- PARTE 2: VERIFICAR PERFIS NA BASE DE DADOS
-- ============================================

SELECT 
  'Perfis na Base de Dados' AS verificação,
  COUNT(*) AS total,
  CASE 
    WHEN COUNT(*) = 3 THEN '✅ CORRETO'
    WHEN COUNT(*) < 3 THEN '❌ FALTAM PERFIS'
    ELSE '⚠️ DEMASIADOS PERFIS'
  END AS status
FROM public.profiles
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- Listar perfis criados
SELECT 
  email,
  nome,
  role,
  CASE 
    WHEN role = 'professor' THEN '✅'
    WHEN role = 'aluno_inicial' THEN '✅'
    WHEN role = 'aluno_final' THEN '✅'
    ELSE '⚠️'
  END AS status
FROM public.profiles
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY email;

-- ============================================
-- PARTE 3: VERIFICAR RELAÇÕES
-- ============================================

-- Verificar se os perfis estão ligados aos utilizadores do Auth
SELECT 
  p.email,
  p.role,
  CASE 
    WHEN au.id IS NOT NULL THEN '✅ Ligado ao Auth'
    ELSE '❌ NÃO ligado ao Auth'
  END AS ligação
FROM public.profiles p
LEFT JOIN auth.users au ON au.id = p.id
WHERE p.email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY p.email;

-- ============================================
-- PARTE 4: VERIFICAR POLÍTICAS RLS
-- ============================================

-- Verificar políticas de profiles
SELECT 
  'Políticas RLS de profiles' AS verificação,
  COUNT(*) AS total_políticas,
  CASE 
    WHEN COUNT(*) >= 2 THEN '✅ CORRETO'
    ELSE '❌ FALTAM POLÍTICAS'
  END AS status
FROM pg_policies
WHERE tablename = 'profiles'
AND schemaname = 'public';

-- Listar políticas de profiles
SELECT 
  policyname,
  cmd,
  CASE 
    WHEN cmd = 'SELECT' THEN '✅ Leitura'
    WHEN cmd = 'UPDATE' THEN '✅ Atualização'
    WHEN cmd = 'INSERT' THEN '✅ Inserção'
    ELSE '⚠️ Outro'
  END AS tipo
FROM pg_policies
WHERE tablename = 'profiles'
AND schemaname = 'public'
ORDER BY policyname;

-- ============================================
-- PARTE 5: VERIFICAR TABELAS DE DOMÍNIO
-- ============================================

-- Verificar se as tabelas existem
SELECT 
  'Tabelas de domínio' AS verificação,
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'alunos' AND table_schema = 'public')
     AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'paps' AND table_schema = 'public')
     AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'fcts' AND table_schema = 'public')
    THEN '✅ TODAS EXISTEM'
    ELSE '❌ FALTAM TABELAS'
  END AS status;

-- ============================================
-- RESUMO FINAL
-- ============================================

SELECT 
  'RESUMO FINAL' AS tipo,
  CASE 
    WHEN (SELECT COUNT(*) FROM auth.users WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local') AND confirmed_at IS NOT NULL) = 3
     AND (SELECT COUNT(*) FROM public.profiles WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')) = 3
     AND (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles' AND schemaname = 'public') >= 2
    THEN '✅ TUDO PRONTO PARA LOGIN!'
    ELSE '❌ FALTA ALGO - VERIFIQUE OS RESULTADOS ACIMA'
  END AS status;

-- ============================================
-- FIM
-- ============================================

-- Se tudo estiver ✅, pode testar o login na aplicação!

