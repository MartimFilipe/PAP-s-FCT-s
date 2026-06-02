# Como Criar Utilizadores Admin e Aluno Inicial

## ⚠️ Problema

Se não consegue aceder às páginas de **Admin** ou **Aluno Inicial**, é porque estes utilizadores não existem no Supabase Auth.

## ✅ Solução: Criar Utilizadores no Supabase Auth

### Passo 1: Aceder ao Supabase Dashboard

1. Abra: https://supabase.com/dashboard
2. Selecione o seu projeto
3. Vá a: **Authentication** > **Users**

### Passo 2: Criar Utilizador Admin

1. Clique em **"Add user"** (canto superior direito)
2. Selecione **"Create new user"**
3. Preencha:
   - **Email:** `admin@pap.local`
   - **Password:** `admin123`
   - **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
4. Clique em **"Create user"**

### Passo 3: Criar Utilizador Aluno Inicial

1. Clique em **"Add user"** novamente
2. Selecione **"Create new user"**
3. Preencha:
   - **Email:** `aluno.inicial@pap.local`
   - **Password:** `inic123`
   - **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
4. Clique em **"Create user"**

### Passo 4: Criar Perfis na Base de Dados

Após criar os utilizadores no Auth, execute o SQL:

1. Vá ao **SQL Editor** no Supabase Dashboard
2. Execute o ficheiro: `CRIAR-UTILIZADORES-COMPLETO.sql`

Ou copie e execute este SQL:

```sql
-- Criar perfis para todos os utilizadores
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
```

### Passo 5: Verificar

1. Verifique se os utilizadores aparecem em **Authentication > Users**
2. Verifique se os perfis foram criados executando:

```sql
SELECT id, nome, email, role 
FROM public.profiles 
WHERE email IN ('admin@pap.local', 'aluno.inicial@pap.local')
ORDER BY email;
```

### Passo 6: Testar Login

1. Abra `login.html`
2. Tente fazer login com:
   - **Admin:** `admin@pap.local` / `admin123`
   - **Aluno Inicial:** `aluno.inicial@pap.local` / `inic123`

## 🔍 Verificar se os Utilizadores Existem

Execute este SQL para verificar:

```sql
SELECT 
  id,
  email,
  CASE 
    WHEN confirmed_at IS NOT NULL THEN 'Confirmado'
    ELSE 'Não confirmado - PROBLEMA!'
  END AS status
FROM auth.users
WHERE email IN ('admin@pap.local', 'aluno.inicial@pap.local')
ORDER BY email;
```

Se algum utilizador não aparecer, precisa criá-lo no Dashboard primeiro!

