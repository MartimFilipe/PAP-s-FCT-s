# Como Criar Utilizadores no Supabase Auth

## Passo 1: Aceder ao Supabase Dashboard

1. Abra o Supabase Dashboard: https://supabase.com/dashboard
2. Selecione o seu projeto: `sqyiuwnahlryimkezkym`
3. Vá a **Authentication** > **Users**

## Passo 2: Criar Utilizador 1 - Professor

1. Clique em **"Add user"** > **"Create new user"**
2. Preencha:
   - **Email:** `professor@pap.local`
   - **Password:** `prof123`
   - **Auto Confirm User:** ✅ (ATIVAR - muito importante!)
3. Clique em **"Create user"**

## Passo 3: Criar Utilizador 2 - Aluno Inicial

1. Clique em **"Add user"** > **"Create new user"**
2. Preencha:
   - **Email:** `aluno.inicial@pap.local`
   - **Password:** `inic123`
   - **Auto Confirm User:** ✅ (ATIVAR - muito importante!)
3. Clique em **"Create user"**

## Passo 4: Criar Utilizador 3 - Aluno Final

1. Clique em **"Add user"** > **"Create new user"**
2. Preencha:
   - **Email:** `aluno.final@pap.local`
   - **Password:** `final123`
   - **Auto Confirm User:** ✅ (ATIVAR - muito importante!)
3. Clique em **"Create user"**

## Passo 5: Verificar Utilizadores Criados

Após criar os 3 utilizadores, verifique:

1. Deve ver 3 utilizadores na lista:
   - `professor@pap.local`
   - `aluno.inicial@pap.local`
   - `aluno.final@pap.local`
2. Cada utilizador deve ter:
   - Status: **Confirmed** (verificado)
   - Email verificado

## Passo 6: Criar Perfis na Base de Dados

Após criar os utilizadores no Auth, execute o script SQL:

1. Vá ao **SQL Editor** no Supabase Dashboard
2. Execute este SQL:

```sql
-- Criar perfis para os utilizadores criados no Auth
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
```

3. Verifique se os perfis foram criados:

```sql
SELECT id, nome, email, role FROM public.profiles;
```

Deve mostrar 3 perfis.

## Passo 7: Testar o Login

1. Recarregue a página de login (F5)
2. Preencha:
   - **Tipo:** Professor/a
   - **Email:** `professor@pap.local`
   - **Senha:** `prof123`
3. Clique em **"Entrar"**
4. Deve funcionar!

## Problemas Comuns

### Erro: "Invalid login credentials"

**Causa:** O utilizador não existe no auth.users ou a senha está incorreta.

**Solução:**
1. Verifique se o utilizador existe em Authentication > Users
2. Verifique se o email está correto (exatamente como está no código)
3. Verifique se a senha está correta
4. Verifique se "Auto Confirm User" foi ativado

### Erro: "User not confirmed"

**Causa:** O utilizador não foi confirmado.

**Solução:**
1. Vá a Authentication > Users
2. Clique no utilizador
3. Clique em "Confirm user" ou recrie o utilizador com "Auto Confirm User" ativado

### Erro: "Profile not found"

**Causa:** O perfil não foi criado na tabela profiles.

**Solução:**
1. Execute o SQL do Passo 6 para criar os perfis
2. Verifique se os perfis foram criados com `SELECT * FROM public.profiles;`

## Credenciais Corretas

| Tipo | Email | Senha |
|------|-------|-------|
| Professor/a | `professor@pap.local` | `prof123` |
| Aluno Inicial | `aluno.inicial@pap.local` | `inic123` |
| Aluno Final | `aluno.final@pap.local` | `final123` |

**IMPORTANTE:** Os emails e senhas devem ser EXATAMENTE como mostrado acima (case-sensitive).

