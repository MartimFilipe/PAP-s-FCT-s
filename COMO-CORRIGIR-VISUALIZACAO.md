# Como Corrigir a Visualização de Projetos para Admin e Aluno Inicial

## Problema
A página inicial está vazia para as contas de **Admin** e **Aluno Inicial**, mesmo quando há projetos na base de dados.

## Causa Provável
As políticas RLS (Row Level Security) podem estar a bloquear a visualização dos projetos, ou pode não haver projetos na base de dados.

## Solução

### Passo 1: Executar o Script SQL

1. Abra o **Supabase Dashboard**
2. Vá para **SQL Editor**
3. Copie e cole o conteúdo do ficheiro `FIX-VISUALIZACAO-ADMIN-ALUNO.sql`
4. Clique em **Run** (ou pressione Ctrl+Enter)
5. Verifique se aparecem mensagens de sucesso

### Passo 2: Verificar os Resultados

O script irá mostrar:
- Quantos projetos existem na base de dados
- Quais políticas RLS estão ativas
- Se foram inseridos projetos de exemplo

### Passo 3: Recarregar a Página

1. No navegador, pressione **Ctrl+Shift+R** (hard refresh)
2. Ou feche e abra novamente o navegador
3. Faça login novamente

### Passo 4: Verificar a Consola

1. Pressione **F12** para abrir as ferramentas de desenvolvimento
2. Vá para o separador **Console**
3. Procure por mensagens como:
   - `✅ X projetos carregados`
   - `📋 PAPs em destaque: X`
   - `📋 FCTs em destaque: X`

Se aparecer `❌ Erro ao carregar projetos`, copie a mensagem de erro completa.

## O que o Script Faz

1. **Verifica o estado atual** - Mostra quantos projetos existem e quais políticas estão ativas
2. **Remove políticas antigas** - Remove todas as políticas RLS antigas que podem estar a causar problemas
3. **Cria políticas corretas** - Cria novas políticas que:
   - Permitem que **todos** vejam projetos aprovados
   - Permitem que **admin e professor** vejam todos os projetos (incluindo pendentes)
   - Permitem que **aluno inicial** veja apenas FCTs aprovadas
4. **Insere projetos de exemplo** - Se não houver projetos, insere 5 projetos de exemplo (3 FCTs e 2 PAPs)
5. **Verifica o resultado** - Mostra um resumo final

## Verificações Adicionais

### Verificar se o Utilizador tem Perfil

Execute no SQL Editor:

```sql
SELECT id, email, role 
FROM profiles 
WHERE email = 'admin@pap.local' OR email = 'aluno.inicial@pap.local';
```

Se não aparecer nenhum resultado, o utilizador não tem perfil. Execute o script `CRIAR-UTILIZADORES-COMPLETO.sql`.

### Verificar se há Projetos

Execute no SQL Editor:

```sql
SELECT COUNT(*) as total, 
       COUNT(CASE WHEN tipo = 'PAP' THEN 1 END) as paps,
       COUNT(CASE WHEN tipo = 'FCT' THEN 1 END) as fcts,
       COUNT(CASE WHEN status = 'approved' OR status IS NULL THEN 1 END) as aprovados
FROM projects;
```

Se `total` for 0, não há projetos. O script `FIX-VISUALIZACAO-ADMIN-ALUNO.sql` irá inserir projetos de exemplo automaticamente.

### Verificar Políticas RLS

Execute no SQL Editor:

```sql
SELECT policyname, cmd, qual
FROM pg_policies 
WHERE tablename = 'projects'
ORDER BY policyname;
```

Deve ver 3 políticas de SELECT:
- "Todos podem ver projects aprovados"
- "Admins e professores podem ver todos projects"
- "Alunos podem ver seus projects"

## Se Ainda Não Funcionar

1. **Verifique os logs da consola** - Copie todas as mensagens de erro
2. **Verifique se o utilizador está autenticado** - Deve aparecer o email no canto superior direito
3. **Verifique se o role está correto** - Deve aparecer "Admin" ou "Aluno inicial" no badge
4. **Tente fazer logout e login novamente**

## Contacto

Se o problema persistir, envie:
- Screenshot da consola do navegador (F12 → Console)
- Screenshot do resultado do script SQL
- Email do utilizador que está a usar

