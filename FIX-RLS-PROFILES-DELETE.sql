-- ============================================
-- CORRIGIR RLS PARA ELIMINAÇÃO DE PERFIS
-- Execute este script no Supabase SQL Editor
-- ============================================

-- Remover políticas antigas de DELETE
DROP POLICY IF EXISTS "Apenas admins podem eliminar perfis" ON profiles;
DROP POLICY IF EXISTS "Admins podem eliminar perfis" ON profiles;
DROP POLICY IF EXISTS "Admins podem eliminar utilizadores" ON profiles;

-- Criar política de DELETE para admins
CREATE POLICY "Apenas admins podem eliminar perfis" 
ON profiles FOR DELETE 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'admin'
  )
);

-- Verificar se a política foi criada
SELECT 
  policyname,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'profiles' 
AND cmd = 'DELETE';

-- ============================================
-- FIM DO SCRIPT
-- ============================================

