-- ============================================
-- SCRIPT PARA CRIAR PERFIS APÓS CRIAR UTILIZADORES
-- Execute este script DEPOIS de criar os utilizadores no Auth
-- ============================================

-- Este script cria automaticamente os perfis para os utilizadores existentes
-- ou atualiza os perfis existentes

INSERT INTO public.profiles (id, nome, email, role) 
SELECT 
  u.id,
  CASE 
    WHEN u.email = 'professor@pap.local' THEN 'Professor/a'
    WHEN u.email = 'aluno.inicial@pap.local' THEN 'Aluno Inicial'
    WHEN u.email = 'aluno.final@pap.local' THEN 'Aluno Final'
    ELSE split_part(u.email, '@', 1)
  END as nome,
  u.email,
  CASE 
    WHEN u.email = 'professor@pap.local' THEN 'professor'::user_role
    WHEN u.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::user_role
    WHEN u.email = 'aluno.final@pap.local' THEN 'aluno_final'::user_role
    ELSE 'aluno_inicial'::user_role
  END as role
FROM auth.users u
WHERE u.email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ON CONFLICT (id) DO UPDATE SET
  nome = excluded.nome,
  email = excluded.email,
  role = excluded.role,
  updated_at = now();

-- Verificar se foi criado corretamente
SELECT 
  p.id,
  p.nome,
  p.email,
  p.role,
  u.email as auth_email,
  u.email_confirmed_at
FROM public.profiles p
LEFT JOIN auth.users u ON u.id = p.id
WHERE p.email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ORDER BY p.role;

