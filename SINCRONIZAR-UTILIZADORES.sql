-- ============================================
-- SINCRONIZAR UTILIZADORES
-- Execute este SQL no SQL Editor do Supabase Dashboard
-- ============================================
-- Este script garante que todos os utilizadores em auth.users
-- também existem na tabela utilizadores com o role correto

-- Criar função para sincronizar utilizadores
CREATE OR REPLACE FUNCTION sync_utilizadores()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  auth_user RECORD;
  user_role TEXT;
BEGIN
  -- Para cada utilizador em auth.users
  FOR auth_user IN 
    SELECT id, email FROM auth.users
  LOOP
    -- Determinar role baseado no email
    user_role := CASE
      WHEN auth_user.email = 'professor@pap.local' THEN 'professor'
      WHEN auth_user.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'
      WHEN auth_user.email = 'aluno.final@pap.local' THEN 'aluno_final'
      ELSE 'aluno_inicial'
    END;
    
    -- Inserir ou atualizar na tabela utilizadores
    INSERT INTO public.utilizadores (id, nome, email, role)
    VALUES (
      auth_user.id,
      CASE
        WHEN auth_user.email = 'professor@pap.local' THEN 'Professor/a'
        WHEN auth_user.email = 'aluno.inicial@pap.local' THEN 'Aluno Inicial'
        WHEN auth_user.email = 'aluno.final@pap.local' THEN 'Aluno Final'
        ELSE 'Utilizador'
      END,
      auth_user.email,
      user_role
    )
    ON CONFLICT (id) 
    DO UPDATE SET
      email = EXCLUDED.email,
      role = EXCLUDED.role,
      updated_at = NOW();
    
    RAISE NOTICE 'Utilizador sincronizado: % (%)', auth_user.email, user_role;
  END LOOP;
END;
$$;

-- Executar a função
SELECT sync_utilizadores();

-- Verificar resultado
SELECT id, nome, email, role, created_at 
FROM public.utilizadores 
ORDER BY created_at DESC;

-- Mostrar também os utilizadores em auth.users para comparação
SELECT id, email, created_at 
FROM auth.users 
ORDER BY created_at DESC;

