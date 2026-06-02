# 🔍 Diagnóstico: Botão Eliminar Não Funciona

## Passos para Diagnosticar

### 1. Abrir a Consola do Navegador
- Pressione **F12** no navegador
- Vá ao separador **Console**

### 2. Testar o Botão Eliminar
- Clique no botão "Eliminar" de um projeto
- **O que deve aparecer na consola:**
  - `🗑️ Botão eliminar clicado, ID: [algum-id]`
  - `🔍 Botão encontrado: [elemento HTML]`
  - `🔍 State role: [admin/professor]`
  - `🗑️ A eliminar projeto diretamente da BD: [id] [objeto]`
  - `👤 Role do utilizador: [role]`
  - `✅ Utilizador autenticado: [user-id] [email]`
  - `🔍 Verificando permissões antes de eliminar...`

### 3. Verificar Erros
Se aparecer algum erro, copie a mensagem completa e verifique:

#### Erro: "ID não encontrado no botão"
- **Causa:** O atributo `data-delete-id` não está no botão
- **Solução:** Verificar se o HTML está a ser gerado corretamente

#### Erro: "Projeto não encontrado no state"
- **Causa:** O projeto não está carregado no `state.projects`
- **Solução:** Recarregar a página (F5)

#### Erro: "Perfil não encontrado"
- **Causa:** O utilizador não existe na tabela `utilizadores` ou `profiles`
- **Solução:** Executar o script SQL de criação de utilizadores

#### Erro: "Erro de permissão RLS" ou código `42501`
- **Causa:** As políticas RLS não permitem eliminar
- **Solução:** Executar o script `APLICAR-RLS-UTILIZADORES.sql`

#### Erro: "Sem permissão para eliminar projetos"
- **Causa:** O role do utilizador não é `admin` ou `professor`
- **Solução:** Verificar o role na base de dados

### 4. Verificar Políticas RLS
Execute este SQL no Supabase SQL Editor:

```sql
-- Verificar políticas de DELETE
SELECT 
  policyname,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'projects' 
AND cmd = 'DELETE';

-- Verificar role do utilizador atual
SELECT 
  auth.uid() as user_id,
  u.role,
  u.nome,
  u.email
FROM utilizadores u
WHERE u.id = auth.uid();
```

### 5. Verificar Tabela Utilizadores
Execute este SQL:

```sql
-- Ver todos os utilizadores
SELECT id, nome, email, role FROM utilizadores;

-- Verificar se o utilizador atual existe
SELECT * FROM utilizadores WHERE email = 'professor@pap.local';
```

## Soluções Rápidas

### Solução 1: Recarregar a Página
1. Pressione **Ctrl+Shift+R** (recarregar sem cache)
2. Tente eliminar novamente

### Solução 2: Executar Scripts SQL
1. Execute o script `REORGANIZAR BASE DE DADOS` fornecido
2. Execute o script `APLICAR-RLS-UTILIZADORES.sql`
3. Recarregue a página

### Solução 3: Verificar Autenticação
1. Faça logout
2. Faça login novamente
3. Tente eliminar

### Solução 4: Verificar Consola
1. Abra a consola (F12)
2. Clique no botão eliminar
3. Copie TODOS os logs que aparecem
4. Envie os logs para análise

## Informações a Recolher

Se o problema persistir, recolha estas informações:

1. **Logs da consola** (todos os logs quando clica em eliminar)
2. **Mensagem de erro** (se aparecer)
3. **Role do utilizador** (admin/professor)
4. **Email do utilizador**
5. **ID do projeto** que está a tentar eliminar

