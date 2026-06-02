# ❌ NÃO Crie Utilizadores na Tabela "utilizadores"!

## ⚠️ IMPORTANTE

A tabela **"utilizadores"** é **ANTIGA** e **NÃO deve ser usada**!

Você está a ver um formulário para adicionar linhas à tabela `utilizadores` - **NÃO use isso!**

---

## ✅ Onde Criar Utilizadores (CORRETO)

### Passo 1: Ir ao Supabase Auth

1. No **Supabase Dashboard**, vá a:
   - **Authentication** (no menu lateral esquerdo)
   - **Users** (submenu)

2. **NÃO** vá a:
   - ❌ Table Editor
   - ❌ Database > Tables > utilizadores
   - ❌ Qualquer lugar que mostre a tabela `utilizadores`

### Passo 2: Criar Utilizadores no Auth

1. Na página **Authentication > Users**
2. Clique no botão **"Add user"** (canto superior direito)
3. Selecione **"Create new user"**

### Passo 3: Preencher o Formulário do Auth

Para cada utilizador, preencha:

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

---

## 📍 Onde Está o Botão Correto?

### ✅ CORRETO: Authentication > Users

```
Supabase Dashboard
├── Authentication ← CLIQUE AQUI
│   └── Users ← DEPOIS CLIQUE AQUI
│       └── "Add user" button ← CLIQUE NESTE BOTÃO
```

### ❌ ERRADO: Table Editor > utilizadores

```
Supabase Dashboard
├── Table Editor ← NÃO VÁ AQUI
│   └── utilizadores ← NÃO USE ESTA TABELA
│       └── "Insert row" ← NÃO USE ISTO
```

---

## 🔍 Como Saber se Está no Lugar Certo?

### ✅ Se estiver no lugar CORRETO:
- Vê a página **"Users"** no título
- Vê uma lista de utilizadores (pode estar vazia)
- Vê um botão **"Add user"** no canto superior direito
- **NÃO** vê formulários de tabela com campos como "id", "nomo", "Email", "papel"

### ❌ Se estiver no lugar ERRADO:
- Vê um formulário com campos "id", "nomo", "Email", "papel"
- Vê "Adicionar nova linha aos utilizadores" no título
- Está na secção **Table Editor** ou **Database > Tables**

---

## 📋 Resumo

| Onde Criar | Status |
|------------|--------|
| ✅ **Authentication > Users** | ✅ CORRETO |
| ❌ **Table Editor > utilizadores** | ❌ ERRADO |
| ❌ **Database > Tables > utilizadores** | ❌ ERRADO |

---

## 🎯 Passos Corretos

1. ✅ Vá a **Authentication > Users**
2. ✅ Clique em **"Add user"** > **"Create new user"**
3. ✅ Preencha email, senha e ative **"Auto Confirm User"**
4. ✅ Clique em **"Create user"**
5. ✅ Repita para os 3 utilizadores
6. ✅ Execute o script SQL `verificar-e-corrigir-auth.sql` para criar os perfis

---

## ❓ Ainda Não Encontra?

Se não encontrar o botão "Add user":

1. Certifique-se de que está em **Authentication** (não em Database)
2. Certifique-se de que está em **Users** (não em Policies ou Providers)
3. Procure por um botão no canto superior direito da página
4. Se ainda não encontrar, tente criar via SQL (ver abaixo)

---

## 🔧 Alternativa: Criar via SQL (Avançado)

Se não conseguir criar via interface, pode criar via SQL:

```sql
-- ATENÇÃO: Isto cria utilizadores no auth.users, não na tabela utilizadores!
-- Execute no SQL Editor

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

-- Repetir para os outros 2 utilizadores...
```

**Mas é mais fácil usar a interface!** 😊

---

## ✅ Depois de Criar os Utilizadores

Após criar os 3 utilizadores no Auth:

1. Execute o script SQL: `web/verificar-e-corrigir-auth.sql`
2. Este script cria automaticamente os perfis na tabela `profiles`
3. Teste o login na aplicação

---

**Lembre-se:** NÃO use a tabela `utilizadores` - use apenas `profiles` que é criada automaticamente!

