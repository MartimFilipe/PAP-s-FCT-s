# Como Corrigir o Erro RLS (Row Level Security)

## Problema
O erro "new row violates row-level security policy for table 'projects'" ocorre quando as políticas RLS na base de dados não estão configuradas corretamente.

## Solução

### Passo 1: Aceder ao Supabase SQL Editor

1. Abra o [Supabase Dashboard](https://app.supabase.com)
2. Selecione o seu projeto
3. No menu lateral, clique em **SQL Editor**

### Passo 2: Executar o Script de Correção

1. Abra o ficheiro `CORRIGIR-RLS-PROJECTS.sql` que está na pasta `web/`
2. Copie TODO o conteúdo do ficheiro
3. Cole no SQL Editor do Supabase
4. Clique em **Run** (ou pressione Ctrl+Enter)

### Passo 3: Verificar se Funcionou

Após executar o script, deve ver uma mensagem de sucesso. O script irá:
- Remover políticas antigas que podem estar a causar conflitos
- Criar novas políticas RLS corretas para:
  - **SELECT**: Ver projetos
  - **INSERT**: Criar projetos
  - **UPDATE**: Atualizar projetos
  - **DELETE**: Eliminar projetos

### Passo 4: Testar Novamente

1. Recarregue a página da aplicação (F5)
2. Tente criar um PAP ou FCT novamente
3. Se ainda não funcionar, verifique a consola do navegador (F12) para ver os logs detalhados

## Verificação Manual

Se quiser verificar se as políticas foram criadas corretamente, execute este SQL no Supabase:

```sql
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'projects'
ORDER BY cmd, policyname;
```

Deve ver pelo menos estas políticas:
- `Todos podem ver projects aprovados` (SELECT)
- `Admins e professores podem ver todos projects` (SELECT)
- `Alunos podem ver seus projects` (SELECT)
- `Alunos finais podem criar projects` (INSERT)
- `Admins e professores podem criar projects` (INSERT)
- `Admins e professores podem atualizar projects` (UPDATE)
- `Admins e professores podem eliminar projects` (DELETE)

## Se Ainda Não Funcionar

1. **Verifique se o utilizador está autenticado:**
   - Abra a consola do navegador (F12)
   - Veja se há mensagens de erro relacionadas com autenticação

2. **Verifique se o perfil existe:**
   - Execute no SQL Editor:
   ```sql
   SELECT id, role, nome FROM public.profiles WHERE id = auth.uid();
   ```
   - Deve retornar o seu perfil com role 'admin' ou 'professor'

3. **Verifique se RLS está ativado:**
   ```sql
   SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'projects';
   ```
   - `rowsecurity` deve ser `true`

## Contacto

Se o problema persistir após seguir estes passos, partilhe:
- A mensagem de erro completa da consola do navegador
- O resultado da verificação das políticas RLS
- O seu role (admin ou professor)

