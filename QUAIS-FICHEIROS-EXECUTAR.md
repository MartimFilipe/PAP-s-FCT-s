# Quais Ficheiros SQL Executar no Supabase

## 📋 Os 3 Ficheiros que Vê no Supabase

Baseado nos nomes que vê, estes são provavelmente:

1. **"Criar perfis a partir de utilizadores do Auth"**
   - Provavelmente: `criar-perfis-apos-auth.sql`
   - **Quando executar:** DEPOIS de criar os utilizadores no Auth

2. **"Esquema de projetos e utilizadores com RLS e armazenamento"**
   - Provavelmente: `SCHEMA-COMPLETO-FINAL.sql`
   - **Quando executar:** PRIMEIRO (cria toda a estrutura)

3. **"Criar perfis iniciais a partir do Auth"**
   - Provavelmente: `criar-perfis-apos-auth.sql` (mesmo que o #1)
   - **Quando executar:** DEPOIS de criar os utilizadores no Auth

---

## ✅ Ordem Correta de Execução

### Passo 1: Executar o Schema Completo (PRIMEIRO)

**Ficheiro:** `SCHEMA-COMPLETO-FINAL.sql` ou "Esquema de projetos e utilizadores com RLS e armazenamento"

**O que faz:**
- Remove políticas problemáticas
- Cria todas as tabelas (profiles, alunos, paps, fcts)
- Configura RLS corretamente
- Cria views e funções

**Como executar:**
1. Abra o ficheiro no SQL Editor
2. Copie TODO o conteúdo
3. Cole no SQL Editor
4. Clique em **"Run"**

---

### Passo 2: Criar Utilizadores no Auth (NÃO é SQL!)

**NÃO é um ficheiro SQL!** É feito através da interface.

**Como fazer:**
1. Vá a **Authentication > Users**
2. Clique em **"Add user"** > **"Create new user"**
3. Crie os 3 utilizadores:
   - `professor@pap.local` / `prof123` (Auto Confirm: ✅)
   - `aluno.inicial@pap.local` / `inic123` (Auto Confirm: ✅)
   - `aluno.final@pap.local` / `final123` (Auto Confirm: ✅)

---

### Passo 3: Criar Perfis (DEPOIS)

**Ficheiro:** `criar-perfis-apos-auth.sql` ou "Criar perfis a partir de utilizadores do Auth"

**O que faz:**
- Cria perfis na tabela `profiles` para os utilizadores do Auth

**Como executar:**
1. Abra o ficheiro no SQL Editor
2. Copie TODO o conteúdo
3. Cole no SQL Editor
4. Clique em **"Run"**

---

## 📊 Resumo da Ordem

| Ordem | Ação | Ficheiro/Interface |
|-------|------|-------------------|
| 1️⃣ | Executar Schema | `SCHEMA-COMPLETO-FINAL.sql` |
| 2️⃣ | Criar Utilizadores | **Authentication > Users** (interface) |
| 3️⃣ | Criar Perfis | `criar-perfis-apos-auth.sql` |

---

## 🔍 Como Identificar os Ficheiros Corretos

### Ficheiro 1: Schema Completo
**Procure por:**
- Nome contém: "SCHEMA", "Esquema", "completo", "definitivo"
- Tamanho: Grande (600+ linhas)
- Contém: "CREATE TABLE", "profiles", "paps", "fcts"

### Ficheiro 2: Criar Perfis
**Procure por:**
- Nome contém: "Criar perfis", "perfis-apos-auth"
- Tamanho: Pequeno (70-80 linhas)
- Contém: "INSERT INTO public.profiles"

---

## ⚠️ Importante

- **Execute o Schema PRIMEIRO** (Passo 1)
- **Crie os utilizadores no Auth** (Passo 2 - interface)
- **Execute o script de perfis DEPOIS** (Passo 3)

**NÃO execute os scripts de perfis ANTES de criar os utilizadores no Auth!**

---

## ✅ Verificar se Está Correto

Após executar tudo, execute este SQL:

```sql
-- Verificar perfis criados
SELECT id, nome, email, role FROM public.profiles;

-- Verificar utilizadores no Auth
SELECT id, email, confirmed_at FROM auth.users 
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');
```

**Deve mostrar:**
- 3 perfis na tabela `profiles`
- 3 utilizadores confirmados no `auth.users`

---

## 🎯 Resposta Direta

**Sim, são esses os ficheiros, mas execute nesta ordem:**

1. ✅ **"Esquema de projetos e utilizadores com RLS e armazenamento"** (PRIMEIRO)
2. ✅ **Criar utilizadores no Auth** (interface - Authentication > Users)
3. ✅ **"Criar perfis a partir de utilizadores do Auth"** (DEPOIS)

**O ficheiro "Criar perfis iniciais a partir do Auth" é provavelmente o mesmo que o #3 - pode usar qualquer um deles.**

