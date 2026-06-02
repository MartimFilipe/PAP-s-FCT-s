# Ordem de Execução dos Scripts SQL no Supabase

## ⚠️ IMPORTANTE: Execute os scripts nesta ordem!

### Passo 1: Executar o Schema Completo (OBRIGATÓRIO)

**Ficheiro:** `SCHEMA-COMPLETO-FINAL.sql`

**O que faz:**
- Remove políticas problemáticas da tabela `utilizadores`
- Cria extensões necessárias (uuid-ossp, pgcrypto)
- Cria o enum `user_role`
- Cria a tabela `profiles` do zero
- Cria todas as tabelas de domínio (alunos, paps, fcts)
- Configura RLS corretamente (sem recursão)
- Cria views e funções necessárias
- Cria dados de exemplo (opcional)

**Como executar:**
1. Abra o Supabase Dashboard
2. Vá ao **SQL Editor**
3. Abra o ficheiro `web/SCHEMA-COMPLETO-FINAL.sql`
4. Copie TODO o conteúdo
5. Cole no SQL Editor
6. Clique em **"Run"** ou pressione **Ctrl+Enter**
7. Aguarde até terminar (pode demorar alguns segundos)

**Verificar se funcionou:**
- Deve aparecer mensagens de sucesso
- Não deve haver erros vermelhos
- Deve mostrar quantos perfis foram criados (pode ser 0 se ainda não criou os utilizadores no Auth)

---

### Passo 2: Criar Utilizadores no Supabase Auth (OBRIGATÓRIO)

**NÃO é um script SQL!** É feito através da interface do Supabase.

**Como fazer:**
1. Vá ao Supabase Dashboard
2. Vá a **Authentication** > **Users**
3. Clique em **"Add user"** > **"Create new user"**

**Criar 3 utilizadores:**

#### Utilizador 1 - Professor:
- **Email:** `professor@pap.local`
- **Password:** `prof123`
- **Auto Confirm User:** ✅ (ATIVAR - muito importante!)

#### Utilizador 2 - Aluno Inicial:
- **Email:** `aluno.inicial@pap.local`
- **Password:** `inic123`
- **Auto Confirm User:** ✅ (ATIVAR - muito importante!)

#### Utilizador 3 - Aluno Final:
- **Email:** `aluno.final@pap.local`
- **Password:** `final123`
- **Auto Confirm User:** ✅ (ATIVAR - muito importante!)

**Verificar se funcionou:**
- Deve ver 3 utilizadores na lista
- Cada utilizador deve ter status "Confirmed"

---

### Passo 3: Criar Perfis na Base de Dados (OBRIGATÓRIO)

**Ficheiro:** `criar-perfis-apos-auth.sql`

**O que faz:**
- Cria perfis na tabela `profiles` para os utilizadores criados no Auth
- Liga os perfis aos utilizadores do `auth.users` pelo email

**Como executar:**
1. Vá ao **SQL Editor** no Supabase Dashboard
2. Abra o ficheiro `web/criar-perfis-apos-auth.sql`
3. Copie TODO o conteúdo
4. Cole no SQL Editor
5. Clique em **"Run"** ou pressione **Ctrl+Enter**

**Verificar se funcionou:**
- Deve mostrar 3 perfis criados
- Execute: `SELECT * FROM public.profiles;` para verificar

---

## 📋 Resumo da Ordem de Execução

1. ✅ **SCHEMA-COMPLETO-FINAL.sql** (SQL Editor)
2. ✅ **Criar utilizadores no Auth** (Authentication > Users)
3. ✅ **criar-perfis-apos-auth.sql** (SQL Editor)

---

## ❌ Scripts que NÃO deve executar

Estes scripts são versões antigas ou alternativas. **NÃO execute:**

- ❌ `SOLUCAO-DEFINITIVA.sql` (versão antiga)
- ❌ `fix-rls-simples.sql` (versão antiga)
- ❌ `corrigir-base-dados.sql` (versão antiga)
- ❌ `corrigir-utilizadores-rls.sql` (versão antiga)
- ❌ `corrigir-politicas-rls.sql` (versão antiga)
- ❌ `supabase-schema-complete.sql` (versão antiga)
- ❌ `supabase-schema.sql` (versão antiga)

**Use apenas:** `SCHEMA-COMPLETO-FINAL.sql` e `criar-perfis-apos-auth.sql`

---

## 🔍 Verificar se está tudo correto

Após executar todos os passos, execute este SQL para verificar:

```sql
-- Verificar perfis criados
SELECT id, nome, email, role FROM public.profiles;

-- Verificar utilizadores no Auth
SELECT id, email, confirmed_at FROM auth.users 
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- Verificar políticas RLS
SELECT policyname FROM pg_policies WHERE tablename = 'profiles';
```

**Deve mostrar:**
- 3 perfis na tabela `profiles`
- 3 utilizadores no `auth.users` (todos confirmados)
- Políticas RLS configuradas para `profiles`

---

## ✅ Testar o Login

Após executar todos os passos:

1. Recarregue a página de login (F5)
2. Preencha:
   - **Tipo:** Professor/a
   - **Email:** `professor@pap.local`
   - **Senha:** `prof123`
3. Clique em **"Entrar"**
4. Deve funcionar!

---

## 🆘 Se algo correr mal

Se houver erros:

1. **Erro ao executar SCHEMA-COMPLETO-FINAL.sql:**
   - Verifique se não há erros de sintaxe
   - Verifique se as extensões estão disponíveis
   - Tente executar por partes (copie e cole seção por seção)

2. **Erro "Invalid login credentials":**
   - Verifique se os utilizadores foram criados no Auth
   - Verifique se "Auto Confirm User" foi ativado
   - Verifique se os emails e senhas estão corretos

3. **Erro "Profile not found":**
   - Execute o script `criar-perfis-apos-auth.sql` novamente
   - Verifique se os utilizadores existem no `auth.users`

4. **Erro de recursão infinita:**
   - Execute o `SCHEMA-COMPLETO-FINAL.sql` novamente
   - Verifique se as políticas RLS estão corretas

---

## 📝 Notas Importantes

- Execute os scripts **nesta ordem exata**
- Não execute scripts antigos ou alternativos
- Certifique-se de que os utilizadores estão **confirmados** no Auth
- Os emails e senhas devem ser **exatamente** como mostrado (case-sensitive)

