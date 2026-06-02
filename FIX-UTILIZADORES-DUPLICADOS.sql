-- ============================================
-- CORRIGIR UTILIZADORES DUPLICADOS
-- Execute este script se tiver erro de email duplicado
-- ============================================

-- Remover registos com email duplicado (manter apenas o que corresponde ao auth.users)
DELETE FROM utilizadores u1
WHERE EXISTS (
  SELECT 1 FROM auth.users u2
  WHERE u2.email = u1.email
  AND u2.id != u1.id
);

-- Verificar se ainda há duplicados
SELECT email, COUNT(*) as count
FROM utilizadores
GROUP BY email
HAVING COUNT(*) > 1;

-- Se ainda houver duplicados, remover todos exceto o mais recente
DELETE FROM utilizadores u1
WHERE u1.id NOT IN (
  SELECT DISTINCT ON (email) id
  FROM utilizadores
  ORDER BY email, updated_at DESC, created_at DESC
);

-- Agora sincronizar com auth.users
INSERT INTO utilizadores (id, nome, email, role)
SELECT 
  u.id,
  COALESCE(
    u.raw_user_meta_data->>'nome',
    (SELECT nome FROM profiles WHERE id = u.id LIMIT 1),
    split_part(u.email, '@', 1)
  ) AS nome,
  u.email,
  COALESCE(
    (SELECT role::text FROM profiles WHERE id = u.id LIMIT 1),
    CASE 
      WHEN u.email = 'admin@pap.local' THEN 'admin'::VARCHAR(20)
      WHEN u.email = 'professor@pap.local' THEN 'professor'::VARCHAR(20)
      WHEN u.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::VARCHAR(20)
      WHEN u.email = 'aluno.final@pap.local' THEN 'aluno_final'::VARCHAR(20)
      ELSE 'aluno_inicial'::VARCHAR(20)
    END
  ) AS role
FROM auth.users AS u
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  nome = COALESCE(EXCLUDED.nome, utilizadores.nome),
  role = COALESCE(EXCLUDED.role, utilizadores.role),
  updated_at = NOW();

-- Verificar resultado
SELECT id, nome, email, role FROM utilizadores ORDER BY email;

