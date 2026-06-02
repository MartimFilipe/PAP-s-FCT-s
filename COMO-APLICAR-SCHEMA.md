# 📋 Como Aplicar o Schema Completo da Base de Dados

## 🎯 O que este script faz

O script `SCHEMA-COMPLETO-APLICACAO.sql` cria/atualiza toda a estrutura da base de dados necessária para a aplicação funcionar corretamente:

### ✅ Tabelas Criadas/Atualizadas:

1. **`projects`** - Projetos PAPs e FCTs
   - Campos: `id`, `titulo`, `tipo`, `ano`, `aluno`, `status`, `created_by`, etc.
   - Suporta status: `pending`, `approved`, `rejected`

2. **`utilizadores`** - Utilizadores da aplicação
   - Referencia `auth.users(id)`
   - Roles: `admin`, `professor`, `aluno_inicial`, `aluno_final`

3. **`turmas`** - Turmas escolares
   - Gestão de turmas por ano letivo e curso

4. **`aluno_turma`** - Relação alunos ↔ turmas
   - Tabela de relacionamento muitos-para-muitos

5. **`fct_sumarios`** - Sumários diários de FCT
   - Status de aprovação
   - Horas trabalhadas

### ✅ Políticas RLS Configuradas:

- **SELECT**: Todos veem projetos aprovados; admins/professores veem tudo
- **INSERT**: Alunos finais criam como `pending`; admins/professores criam como `approved`
- **UPDATE**: Apenas admins e professores
- **DELETE**: Apenas admins e professores

## 📝 Passos para Aplicar

### Passo 1: Abrir Supabase Dashboard
1. Aceda ao [Supabase Dashboard](https://app.supabase.com)
2. Selecione o seu projeto
3. Vá a **SQL Editor** (menu lateral)

### Passo 2: Executar o Script
1. Abra o ficheiro `SCHEMA-COMPLETO-APLICACAO.sql`
2. Copie TODO o conteúdo
3. Cole no SQL Editor do Supabase
4. Clique em **Run** (ou pressione Ctrl+Enter)

### Passo 3: Verificar Resultado
O script deve mostrar mensagens como:
```
✅ Tabela projects: X registos
✅ Tabela utilizadores: X registos
✅ Base de dados criada/atualizada com sucesso!
```

### Passo 4: Criar Utilizadores no Auth (se necessário)
Se ainda não criou os utilizadores no Supabase Auth:

1. Vá a **Authentication** → **Users**
2. Clique em **Add user** → **Create new user**
3. Crie os seguintes utilizadores:

#### Utilizador 1 - Admin:
- **Email**: `admin@pap.local`
- **Password**: `admin123`
- **Auto Confirm User**: ✅ (ATIVAR!)

#### Utilizador 2 - Professor:
- **Email**: `professor@pap.local`
- **Password**: `prof123`
- **Auto Confirm User**: ✅ (ATIVAR!)

#### Utilizador 3 - Aluno Inicial:
- **Email**: `aluno.inicial@pap.local`
- **Password**: `inic123`
- **Auto Confirm User**: ✅ (ATIVAR!)

#### Utilizador 4 - Aluno Final:
- **Email**: `aluno.final@pap.local`
- **Password**: `final123`
- **Auto Confirm User**: ✅ (ATIVAR!)

### Passo 5: Sincronizar Utilizadores
Após criar os utilizadores no Auth, execute novamente o script SQL (ou apenas a parte de sincronização):

```sql
-- Sincronizar utilizadores
INSERT INTO utilizadores (id, nome, email, role)
SELECT 
  u.id,
  COALESCE(
    u.raw_user_meta_data->>'nome',
    split_part(u.email, '@', 1)
  ) AS nome,
  u.email,
  CASE 
    WHEN u.email = 'admin@pap.local' THEN 'admin'::VARCHAR(20)
    WHEN u.email = 'professor@pap.local' THEN 'professor'::VARCHAR(20)
    WHEN u.email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::VARCHAR(20)
    WHEN u.email = 'aluno.final@pap.local' THEN 'aluno_final'::VARCHAR(20)
    ELSE 'aluno_inicial'::VARCHAR(20)
  END AS role
FROM auth.users AS u
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  nome = COALESCE(EXCLUDED.nome, utilizadores.nome),
  role = COALESCE(EXCLUDED.role, utilizadores.role),
  updated_at = NOW();
```

## 🔍 Verificar se Funcionou

Execute este SQL para verificar:

```sql
-- Verificar utilizadores
SELECT id, nome, email, role FROM utilizadores ORDER BY role, email;

-- Verificar projetos
SELECT COUNT(*) as total, status FROM projects GROUP BY status;

-- Verificar políticas RLS
SELECT tablename, policyname, cmd 
FROM pg_policies 
WHERE tablename IN ('projects', 'utilizadores', 'turmas', 'fct_sumarios')
ORDER BY tablename, cmd;
```

## ⚠️ Problemas Comuns

### Erro: "relation 'profiles' does not exist"
- **Solução**: O script funciona com `utilizadores` e `profiles`. Se não tiver `profiles`, apenas `utilizadores` será usado.

### Erro: "permission denied for table auth.users"
- **Solução**: Normal. O script tenta ler `auth.users` mas pode não ter permissão. Crie os utilizadores manualmente no Auth.

### Erro: "duplicate key value violates unique constraint"
- **Solução**: Normal se já executou o script antes. O script usa `ON CONFLICT` para evitar duplicados.

### Botão eliminar não funciona
- **Solução**: Verifique se as políticas RLS de DELETE estão criadas:
  ```sql
  SELECT policyname, cmd FROM pg_policies 
  WHERE tablename = 'projects' AND cmd = 'DELETE';
  ```
  Deve aparecer: `"Admins e professores podem eliminar projects"`

## 🔄 Atualizar Schema

Se precisar de atualizar o schema no futuro:

1. Execute o script completo novamente
2. O script usa `CREATE TABLE IF NOT EXISTS` e `DROP POLICY IF EXISTS`
3. Não vai apagar dados existentes
4. Vai atualizar políticas RLS

## 📞 Suporte

Se encontrar problemas:
1. Verifique os logs no SQL Editor
2. Verifique se os utilizadores existem em `auth.users`
3. Verifique se as políticas RLS estão criadas
4. Consulte `DIAGNOSTICO-ELIMINAR.md` para problemas com eliminar

