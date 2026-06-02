# 📋 Permissões: Admin vs Professor

## ✅ Status Atual: CORRETO

As políticas RLS e o código JavaScript já estão configurados corretamente. **Admins têm todas as permissões dos professores e ainda mais.**

---

## 🔐 Permissões dos Professores

Professores podem:

1. ✅ **Ver todos os projetos** (aprovados e pendentes)
2. ✅ **Criar projetos** (PAPs e FCTs) com status `approved`
3. ✅ **Atualizar projetos** (editar qualquer projeto)
4. ✅ **Eliminar projetos** (remover qualquer projeto)
5. ✅ **Aprovar/rejeitar projetos pendentes** (criados por alunos finais)
6. ✅ **Gerir turmas** (criar, editar, eliminar turmas)
7. ✅ **Adicionar alunos a turmas**
8. ✅ **Aprovar/rejeitar sumários de FCT**
9. ✅ **Fazer upload de relatórios**

---

## 👑 Permissões dos Admins

Admins podem fazer **TUDO que professores podem fazer**, MAIS:

1. ✅ **Todas as permissões dos professores** (listadas acima)
2. ✅ **Gerir utilizadores** (criar, editar, eliminar contas)
3. ✅ **Alterar roles dos utilizadores** (promover professor a admin, etc.)
4. ✅ **Acesso total à base de dados**

---

## 🔍 Verificação das Políticas RLS

### Projects (PAPs e FCTs)

```sql
-- SELECT: Admins e professores podem ver todos
role IN ('admin', 'professor')

-- INSERT: Admins e professores podem criar
role IN ('admin', 'professor')

-- UPDATE: Admins e professores podem atualizar
role IN ('admin', 'professor')

-- DELETE: Admins e professores podem eliminar
role IN ('admin', 'professor')
```

### Utilizadores

```sql
-- ALL: Apenas admins podem gerir
role = 'admin'  -- EXCLUSIVO para admins
```

### Turmas

```sql
-- ALL: Admins e professores podem gerir
role IN ('admin', 'professor')
```

### FCT Sumários

```sql
-- SELECT/UPDATE/DELETE: Admins e professores podem aprovar/eliminar
role IN ('admin', 'professor')
```

---

## 💻 Verificação do Código JavaScript

### app.js

```javascript
// Criar projetos
const canCreate = (role === 'admin' || role === 'professor');

// Editar/Eliminar projetos
${(state.role === 'admin' || state.role === 'professor') ? ...}

// Gestão de utilizadores (EXCLUSIVO para admin)
if (state.role !== 'admin') {
  // Bloquear acesso
}
```

### supabase.js

```javascript
// Verificar permissões para criar
if (profile.role === 'admin' || profile.role === 'professor') {
  status = 'approved';
}

// Verificar permissões para eliminar
if (role !== 'admin' && role !== 'professor') {
  throw new Error('Sem permissão...');
}
```

---

## ✅ Conclusão

**Tudo está correto!** Os admins já têm:
- ✅ Todas as permissões dos professores
- ✅ Permissões exclusivas (gerir utilizadores)

Não é necessário fazer alterações. As políticas RLS e o código JavaScript já implementam corretamente a hierarquia de permissões.

---

## 🧪 Como Testar

1. **Login como Professor:**
   - Deve conseguir criar/editar/eliminar projetos
   - Deve conseguir gerir turmas
   - NÃO deve conseguir aceder à gestão de utilizadores

2. **Login como Admin:**
   - Deve conseguir fazer TUDO que professor pode fazer
   - Deve conseguir aceder à gestão de utilizadores
   - Deve conseguir alterar roles dos utilizadores

---

## 📝 Nota Importante

Se encontrar alguma funcionalidade que professor pode fazer mas admin não consegue, **é um bug** e deve ser reportado. A hierarquia é:

```
Admin > Professor > Aluno Final > Aluno Inicial
```

Admins estão no topo e devem ter acesso a tudo.

