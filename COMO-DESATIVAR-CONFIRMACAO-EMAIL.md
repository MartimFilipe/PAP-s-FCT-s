# Como Desativar Confirmação de Email no Supabase

## 📍 Onde Encontrar a Opção

A opção **"Enable email confirmations"** pode estar em **dois locais diferentes** no Supabase:

### Opção 1: Authentication → Settings → Email Auth

1. No **Supabase Dashboard**, vá para:
   - **Authentication** (menu lateral esquerdo)
   - **Settings** (submenu)
   - Procure pela secção **"Email Auth"** ou **"Email"**

2. Procure pela opção:
   - ❌ **"Enable email confirmations"** ou
   - ❌ **"Confirm email"** ou
   - ❌ **"Require email confirmation"**

3. **Desative** esta opção (deve ficar **OFF/cinza**)

4. Clique em **"Save"**

### Opção 2: Authentication → Settings → Email Templates

1. No **Supabase Dashboard**, vá para:
   - **Authentication** → **Settings**
   - **Email Templates** (separador)

2. Procure pela opção:
   - ❌ **"Enable email confirmations"**

3. **Desative** esta opção

4. Clique em **"Save"**

## 🔍 Se Não Encontrar a Opção

Se não encontrar a opção "Enable email confirmations", pode significar que:

1. **Já está desativada por padrão** - Tente criar um utilizador e veja se funciona
2. **Está noutro local** - Procure em:
   - Authentication → Providers → Email
   - Project Settings → Auth
   - Database → Auth

## ✅ Configurações Recomendadas

Para permitir criação de utilizadores sem confirmação:

- ✅ **Enable Email provider:** ON (já está ON na sua imagem)
- ❌ **Enable email confirmations:** OFF (precisa desativar)
- ✅ **Minimum password length:** 6 (já está correto)

## 🧪 Testar

Após desativar a confirmação de email:

1. Tente criar um utilizador na aplicação
2. Se funcionar, o utilizador será criado imediatamente
3. Se não funcionar, verifique a consola do navegador (F12) para ver o erro

## ⚠️ Nota de Segurança

Desativar a confirmação de email significa que:
- Qualquer pessoa com o email e password pode fazer login
- Não há verificação de que o email é válido
- Use apenas em ambientes de desenvolvimento/teste
- Para produção, considere manter a confirmação ativada e usar Edge Functions

