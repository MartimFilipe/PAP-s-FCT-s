# Relações Entre Tabelas - Diagrama ERD

## ✅ Relações Corretas (Já Implementadas)

### 1. **profiles** ↔ **auth.users**
```
profiles.id → auth.users.id (FOREIGN KEY)
```
- **Tipo:** One-to-One
- **Relação:** Cada perfil está ligado a um utilizador do Supabase Auth
- **Código:** `id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- **Significado:** Quando um utilizador é eliminado do Auth, o perfil é eliminado automaticamente

### 2. **paps** ↔ **alunos**
```
paps.idaluno → alunos.idaluno (FOREIGN KEY)
```
- **Tipo:** Many-to-One
- **Relação:** Múltiplos PAPs podem pertencer ao mesmo aluno
- **Código:** `idaluno BIGINT NULL REFERENCES public.alunos(idaluno) ON DELETE SET NULL ON UPDATE CASCADE`
- **Significado:** 
  - Se um aluno for eliminado, os PAPs ficam sem aluno (idaluno = NULL)
  - Se o idaluno for atualizado, atualiza automaticamente nos PAPs

### 3. **fcts** ↔ **alunos**
```
fcts.idaluno → alunos.idaluno (FOREIGN KEY)
```
- **Tipo:** Many-to-One
- **Relação:** Múltiplos FCTs podem pertencer ao mesmo aluno
- **Código:** `idaluno BIGINT NULL REFERENCES public.alunos(idaluno) ON DELETE SET NULL ON UPDATE CASCADE`
- **Significado:**
  - Se um aluno for eliminado, os FCTs ficam sem aluno (idaluno = NULL)
  - Se o idaluno for atualizado, atualiza automaticamente nos FCTs

---

## ❌ Tabelas que NÃO Devem Ter Relações

### **utilizadores** (Tabela Antiga - NÃO USAR)
- **Status:** ❌ Não deve ser usada
- **Razão:** Substituída pela tabela `profiles`
- **Ação:** As políticas RLS foram desabilitadas, mas a tabela pode ainda existir
- **Recomendação:** Pode ser eliminada se não for necessária

### **projects** (Tabela Antiga - NÃO USAR)
- **Status:** ❌ Não deve ser usada
- **Razão:** Substituída pelas tabelas `paps` e `fcts`
- **Ação:** Esta tabela não tem relações porque não é usada
- **Recomendação:** Pode ser eliminada se não for necessária

---

## 📊 Diagrama de Relações (Correto)

```
auth.users (Supabase Auth)
    │
    │ (1:1)
    ▼
profiles
    │
    │ (usa para verificar role)
    │
    ▼
alunos (1) ◄───────┐
    │              │
    │ (1:N)        │ (1:N)
    │              │
    ▼              ▼
  paps          fcts
```

---

## 🔍 Verificar Relações no Supabase

Execute este SQL para verificar todas as relações:

```sql
-- Verificar todas as foreign keys
SELECT
  tc.table_name AS tabela_origem,
  kcu.column_name AS coluna_origem,
  ccu.table_name AS tabela_destino,
  ccu.column_name AS coluna_destino,
  tc.constraint_name AS nome_constraint
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;
```

**Deve mostrar:**
1. `profiles.id` → `auth.users.id`
2. `paps.idaluno` → `alunos.idaluno`
3. `fcts.idaluno` → `alunos.idaluno`

---

## ✅ Resumo

### Relações Implementadas:
- ✅ `profiles` → `auth.users` (FOREIGN KEY)
- ✅ `paps` → `alunos` (FOREIGN KEY)
- ✅ `fcts` → `alunos` (FOREIGN KEY)

### Tabelas Sem Relações (Correto):
- ✅ `alunos` (tabela independente)
- ✅ `profiles` (só tem relação com auth.users)

### Tabelas Antigas (Não Usar):
- ❌ `utilizadores` (substituída por `profiles`)
- ❌ `projects` (substituída por `paps` e `fcts`)

---

## 🎯 Conclusão

**As relações estão CORRETAS!** O schema `SCHEMA-COMPLETO-FINAL.sql` já implementa todas as relações necessárias:

1. ✅ `profiles` ligado a `auth.users`
2. ✅ `paps` ligado a `alunos`
3. ✅ `fcts` ligado a `alunos`

A tabela `utilizadores` no diagrama é antiga e não deve ser usada. O schema atual está correto!

