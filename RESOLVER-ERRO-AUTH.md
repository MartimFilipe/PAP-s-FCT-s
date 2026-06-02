# 🔧 Resolver Erro "Invalid login credentials"

## ❌ Problema Atual

O erro **"Invalid login credentials"** significa que:
- Os utilizadores **NÃO existem** no Supabase Auth, OU
- As credenciais estão **incorretas**, OU
- Os utilizadores **não estão confirmados**

## ✅ Solução Passo a Passo

### Passo 1: Verificar Utilizadores no Auth

1. Abra o **Supabase Dashboard**
2. Vá a **Authentication** > **Users**
3. Verifique se existem estes 3 utilizadores:
   - `professor@pap.local`
   - `aluno.inicial@pap.local`
   - `aluno.final@pap.local`

### Passo 2: Criar Utilizadores (se não existirem)

Se **NÃO** existirem, crie-os:

1. Clique em **"Add user"** > **"Create new user"**

#### Utilizador 1 - Professor:
- **Email:** `professor@pap.local`
- **Password:** `prof123`
- **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
- Clique em **"Create user"**

#### Utilizador 2 - Aluno Inicial:
- **Email:** `aluno.inicial@pap.local`
- **Password:** `inic123`
- **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
- Clique em **"Create user"**

#### Utilizador 3 - Aluno Final:
- **Email:** `aluno.final@pap.local`
- **Password:** `final123`
- **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
- Clique em **"Create user"**

### Passo 3: Verificar se os Utilizadores Estão Confirmados

Após criar os utilizadores, verifique:

1. Cada utilizador deve ter:
   - **Status:** "Confirmed" (verificado)
   - **Email verified:** ✅

2. Se algum utilizador **NÃO** estiver confirmado:
   - Clique no utilizador
   - Clique em **"Confirm user"** ou recrie com **"Auto Confirm User"** ativado

### Passo 4: Criar Perfis na Base de Dados

Após criar e confirmar os utilizadores no Auth:

1. Vá ao **SQL Editor** no Supabase Dashboard
2. Execute o ficheiro: `web/verificar-e-corrigir-auth.sql`
3. Este script:
   - Verifica se os utilizadores existem
   - Verifica se os perfis existem
   - Cria os perfis automaticamente se os utilizadores existirem

### Passo 5: Verificar Resultado

Execute este SQL para verificar:

```sql
-- Verificar utilizadores no Auth
SELECT 
  email,
  confirmed_at,
  CASE 
    WHEN confirmed_at IS NULL THEN '❌ NÃO CONFIRMADO'
    ELSE '✅ CONFIRMADO'
  END AS status
FROM auth.users
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- Verificar perfis na base de dados
SELECT 
  email,
  role,
  nome
FROM public.profiles
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');
```

**Deve mostrar:**
- 3 utilizadores **CONFIRMADOS** no `auth.users`
- 3 perfis na tabela `profiles`

### Passo 6: Testar o Login

1. Recarregue a página de login (F5)
2. Preencha:
   - **Tipo:** Professor/a
   - **Email:** `professor@pap.local`
   - **Senha:** `prof123`
3. Clique em **"Entrar"**
4. Deve funcionar!

## 📋 Credenciais Corretas

| Tipo | Email | Senha |
|------|-------|-------|
| Professor/a | `professor@pap.local` | `prof123` |
| Aluno Inicial | `aluno.inicial@pap.local` | `inic123` |
| Aluno Final | `aluno.final@pap.local` | `final123` |

**IMPORTANTE:** 
- Os emails e senhas devem ser **EXATAMENTE** como mostrado acima
- **Case-sensitive** (maiúsculas/minúsculas importam)
- **Auto Confirm User** deve estar **ATIVADO** ao criar

## 🆘 Se Ainda Não Funcionar

### Problema 1: "User not found"
**Solução:** Os utilizadores não existem no Auth. Crie-os no Passo 2.

### Problema 2: "User not confirmed"
**Solução:** Os utilizadores não estão confirmados. Confirme-os no Passo 3.

### Problema 3: "Profile not found"
**Solução:** Execute o script SQL do Passo 4 para criar os perfis.

### Problema 4: "Invalid password"
**Solução:** Verifique se a senha está correta (exatamente como mostrado acima).

## ✅ Checklist Final

Antes de testar o login, verifique:

- [ ] Os 3 utilizadores foram criados no Auth
- [ ] Todos os utilizadores estão **CONFIRMADOS**
- [ ] Os emails estão **EXATAMENTE** corretos
- [ ] As senhas estão **EXATAMENTE** corretas
- [ ] Os perfis foram criados na base de dados
- [ ] O script SQL foi executado sem erros

Se tudo estiver correto, o login deve funcionar!

