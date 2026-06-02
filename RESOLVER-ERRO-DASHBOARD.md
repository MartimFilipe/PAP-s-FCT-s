# 🔧 Resolver Erro no Supabase Dashboard

## ❌ Problema

O erro **"Uma extensão do navegador pode ter causado um erro"** impede aceder ao Authentication.

## ✅ Soluções

### Solução 1: Desativar Extensões do Navegador (Recomendado)

1. **Desativar tradução automática:**
   - No Chrome: Clique no ícone de tradução na barra de endereços
   - Selecione **"Não traduzir este site"**
   - Ou vá a Configurações > Idiomas > Desativar tradução automática

2. **Desativar extensões temporariamente:**
   - Abra uma janela anónima/privada (Ctrl+Shift+N)
   - Aceda ao Supabase Dashboard na janela anónima
   - As extensões não funcionam em modo anónimo

3. **Recarregar a página:**
   - Pressione **Ctrl+Shift+R** (recarregar sem cache)
   - Ou clique em **"Atualizar página"**

---

### Solução 2: Usar Modo Anónimo

1. Abra uma **janela anónima/privada**:
   - Chrome: **Ctrl+Shift+N**
   - Firefox: **Ctrl+Shift+P**
   - Edge: **Ctrl+Shift+N**

2. Aceda ao Supabase Dashboard na janela anónima

3. Faça login no Supabase

4. Vá a **Authentication > Users**

5. Crie os utilizadores normalmente

---

### Solução 3: Criar Utilizadores via SQL (Alternativa)

Se não conseguir aceder ao Authentication, pode criar os utilizadores via SQL:

**⚠️ ATENÇÃO:** Isto é mais complexo. Use apenas se as outras soluções não funcionarem.

```sql
-- ============================================
-- CRIAR UTILIZADORES VIA SQL (AVANÇADO)
-- Execute no SQL Editor do Supabase
-- ============================================

-- NOTA: Isto requer permissões de administrador
-- Pode não funcionar dependendo das configurações do Supabase

-- Criar utilizador professor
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
  gen_random_uuid(),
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
);

-- Criar utilizador aluno inicial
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
  gen_random_uuid(),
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
);

-- Criar utilizador aluno final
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
  gen_random_uuid(),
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
);
```

**Depois de criar os utilizadores via SQL, execute:**
- `criar-perfis-apos-auth.sql` para criar os perfis

---

### Solução 4: Usar Outro Navegador

1. Abra outro navegador (Firefox, Edge, etc.)
2. Aceda ao Supabase Dashboard
3. Faça login
4. Vá a **Authentication > Users**
5. Crie os utilizadores

---

## 🎯 Solução Mais Rápida

**Recomendação:** Use **Solução 2 (Modo Anónimo)**

1. Pressione **Ctrl+Shift+N** (janela anónima)
2. Aceda ao Supabase Dashboard
3. Faça login
4. Vá a **Authentication > Users**
5. Crie os 3 utilizadores

---

## ✅ Depois de Criar os Utilizadores

Após criar os utilizadores (seja via interface ou SQL):

1. Execute o script SQL: `criar-perfis-apos-auth.sql`
2. Este script cria os perfis automaticamente
3. Teste o login na aplicação

---

## 🆘 Se Nada Funcionar

Se nenhuma solução funcionar:

1. Contacte o suporte do Supabase
2. Ou use a API do Supabase para criar os utilizadores
3. Ou aguarde e tente novamente mais tarde

---

## 📋 Checklist

- [ ] Tentei modo anónimo (Ctrl+Shift+N)
- [ ] Desativei tradução automática
- [ ] Recarreguei a página (Ctrl+Shift+R)
- [ ] Tentei outro navegador
- [ ] Criei os utilizadores (interface ou SQL)
- [ ] Executei o script de perfis
- [ ] Testei o login

