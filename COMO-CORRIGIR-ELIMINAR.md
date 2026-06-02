# Como Corrigir o Problema de Eliminação para Professores

## Problema
O botão "Eliminar" não está a funcionar para contas de professor.

## Solução Rápida

### Passo 1: Executar o Script SQL

1. Abra o [Supabase Dashboard](https://app.supabase.com)
2. Selecione o seu projeto
3. No menu lateral, clique em **SQL Editor**
4. Abra o ficheiro `CORRIGIR-ELIMINAR-PROFESSOR.sql` que está na pasta `web/`
5. Copie TODO o conteúdo do ficheiro
6. Cole no SQL Editor do Supabase
7. Clique em **Run** (ou pressione Ctrl+Enter)

### Passo 2: Verificar se Funcionou

Após executar o script, deve ver:
- Uma mensagem de sucesso
- Uma tabela mostrando a política de DELETE criada
- Uma tabela mostrando se o seu utilizador tem permissão (deve mostrar "TEM PERMISSÃO")

### Passo 3: Testar na Aplicação

1. Recarregue a página da aplicação (F5)
2. Tente eliminar um projeto
3. Se ainda não funcionar, verifique a consola do navegador (F12) para ver os logs detalhados

## Se Ainda Não Funcionar

### Verificação 1: Confirmar que o Utilizador é Professor

Execute este SQL no Supabase:

```sql
SELECT id, email, role, nome 
FROM public.profiles 
WHERE role = 'professor';
```

Deve ver o seu utilizador listado com `role = 'professor'`.

### Verificação 2: Confirmar que RLS está Ativado

Execute este SQL:

```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'projects';
```

O campo `rowsecurity` deve ser `true`.

### Verificação 3: Ver Todas as Políticas de DELETE

Execute este SQL:

```sql
SELECT 
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'projects' 
AND cmd = 'DELETE';
```

Deve ver pelo menos uma política chamada "Admins e professores podem eliminar projects".

### Verificação 4: Testar Permissão Manualmente

Execute este SQL (substitua 'ID_DO_PROJETO' pelo ID real de um projeto):

```sql
-- Verificar se consegue ver o projeto
SELECT id, titulo, tipo 
FROM projects 
WHERE id = 'ID_DO_PROJETO';

-- Tentar eliminar (isto vai falhar se não tiver permissão)
DELETE FROM projects WHERE id = 'ID_DO_PROJETO';
```

Se a eliminação falhar, verá uma mensagem de erro RLS.

## Logs Detalhados

Se ainda não funcionar após executar o script, abra a consola do navegador (F12 → Console) e tente eliminar um projeto. Deve ver logs detalhados como:

- `🗑️ Eliminando projeto: [ID]`
- `✅ Utilizador autenticado: [ID] [EMAIL]`
- `👤 Perfil encontrado: [DADOS]`
- `👤 Role do utilizador: professor`
- `✅ Permissão confirmada. A eliminar projeto da base de dados...`
- `✅ Projeto eliminado com sucesso`

Se vir algum erro, copie a mensagem completa e partilhe.

## Contacto

Se o problema persistir após seguir estes passos, partilhe:
- A mensagem de erro completa da consola do navegador
- O resultado da verificação das políticas RLS
- O resultado do teste de permissão manual

