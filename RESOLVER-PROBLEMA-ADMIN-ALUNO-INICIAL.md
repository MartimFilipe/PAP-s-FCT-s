# 🔧 Resolver Problema: Não Consegue Aceder a Admin ou Aluno Inicial

## ❌ Problema

Não consegue aceder às páginas:
- `index-admin.html` (Admin)
- `index-aluno-inicial.html` (Aluno Inicial)

## 🔍 Causa

Os utilizadores **admin** e **aluno_inicial** não existem no **Supabase Auth**.

## ✅ Solução Passo a Passo

### PASSO 1: Criar Utilizadores no Supabase Auth

1. Abra o **Supabase Dashboard**: https://supabase.com/dashboard
2. Selecione o seu projeto
3. Vá a: **Authentication** (menu lateral) > **Users**
4. Clique em **"Add user"** (canto superior direito)
5. Selecione **"Create new user"**

#### Criar Admin:
- **Email:** `admin@pap.local`
- **Password:** `admin123`
- **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
- Clique em **"Create user"**

#### Criar Aluno Inicial:
- **Email:** `aluno.inicial@pap.local`
- **Password:** `inic123`
- **Auto Confirm User:** ✅ **ATIVAR** (muito importante!)
- Clique em **"Create user"**

### PASSO 2: Criar Perfis na Base de Dados

1. No Supabase Dashboard, vá ao **SQL Editor**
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

### PASSO 3: Verificar se Funcionou

Execute este SQL para verificar:

```sql
-- Verificar utilizadores no Auth
SELECT 
  email,
  CASE 
    WHEN confirmed_at IS NOT NULL THEN '✅ Confirmado'
    ELSE '❌ Não confirmado'
  END AS status
FROM auth.users
WHERE email IN ('admin@pap.local', 'aluno.inicial@pap.local')
ORDER BY email;

-- Verificar perfis criados
SELECT 
  email,
  role,
  nome
FROM public.profiles
WHERE email IN ('admin@pap.local', 'aluno.inicial@pap.local')
ORDER BY email;
```

### PASSO 4: Testar

1. Abra `login.html` no navegador
2. Tente fazer login:
   - **Admin:** Tipo: Admin, Email: `admin@pap.local`, Senha: `admin123`
   - **Aluno Inicial:** Tipo: Aluno em Fase Inicial, Email: `aluno.inicial@pap.local`, Senha: `inic123`

## ⚠️ Erros Comuns

### Erro: "Email não reconhecido"
- **Causa:** O utilizador não existe no Supabase Auth
- **Solução:** Crie o utilizador no Dashboard (PASSO 1)

### Erro: "Perfil não encontrado"
- **Causa:** O utilizador existe no Auth mas não tem perfil
- **Solução:** Execute o SQL do PASSO 2

### Erro: "Role incorreto"
- **Causa:** O perfil existe mas tem role errado
- **Solução:** Execute o SQL do PASSO 2 novamente (usa ON CONFLICT UPDATE)

### Página redireciona para login
- **Causa:** O utilizador não está autenticado ou o perfil não existe
- **Solução:** Verifique os PASSOS 1 e 2

## 📋 Checklist

- [ ] Utilizador `admin@pap.local` criado no Auth com "Auto Confirm User" ativado
- [ ] Utilizador `aluno.inicial@pap.local` criado no Auth com "Auto Confirm User" ativado
- [ ] SQL executado para criar perfis
- [ ] Verificação SQL mostra ambos os utilizadores confirmados
- [ ] Verificação SQL mostra ambos os perfis criados
- [ ] Login funciona para ambos

## 🆘 Ainda Não Funciona?

1. Abra a consola do navegador (F12)
2. Tente fazer login
3. Veja os erros na consola
4. Verifique se aparece:
   - "Email não reconhecido" → Utilizador não existe no Auth
   - "Perfil não encontrado" → Perfil não foi criado
   - "Role incorreto" → Role está errado no perfil

