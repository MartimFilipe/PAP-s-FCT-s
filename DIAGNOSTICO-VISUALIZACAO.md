# Diagnóstico: Página Inicial Vazia

## Passos para Diagnosticar

### 1. Abrir a Consola do Navegador

1. Pressione **F12** no navegador
2. Vá para o separador **Console**
3. Recarregue a página (Ctrl+Shift+R)
4. Procure por estas mensagens:

#### ✅ Mensagens de Sucesso Esperadas:
- `🚀 Iniciando aplicação...`
- `📥 Carregando projetos...`
- `✅ X projetos carregados`
- `🏠 Renderizando página inicial...`
- `✅ Página inicial renderizada`

#### ❌ Mensagens de Erro Possíveis:
- `❌ Erro ao carregar projetos`
- `🔒 ERRO DE RLS DETECTADO!`
- `❌ Container não encontrado`
- `❌ Router: Erro ao renderizar`

### 2. Verificar Erros de RLS

Se aparecer `ERRO DE RLS DETECTADO` ou `42501`:

1. **Execute o script SQL:**
   - Abra Supabase Dashboard → SQL Editor
   - Execute `FIX-VISUALIZACAO-ADMIN-ALUNO.sql`
   - Verifique se aparecem mensagens de sucesso

2. **Verifique as políticas RLS:**
   ```sql
   SELECT policyname, cmd 
   FROM pg_policies 
   WHERE tablename = 'projects';
   ```
   
   Deve ver 3 políticas de SELECT:
   - "Todos podem ver projects aprovados"
   - "Admins e professores podem ver todos projects"
   - "Alunos podem ver seus projects"

### 3. Verificar se há Projetos na BD

Execute no SQL Editor:

```sql
SELECT COUNT(*) as total,
       COUNT(CASE WHEN tipo = 'PAP' THEN 1 END) as paps,
       COUNT(CASE WHEN tipo = 'FCT' THEN 1 END) as fcts,
       COUNT(CASE WHEN status = 'approved' OR status IS NULL THEN 1 END) as aprovados
FROM projects;
```

Se `total` for 0, não há projetos. O script `FIX-VISUALIZACAO-ADMIN-ALUNO.sql` irá inserir projetos de exemplo.

### 4. Verificar o Perfil do Utilizador

Execute no SQL Editor:

```sql
SELECT id, email, role 
FROM profiles 
WHERE email = 'admin@pap.local';
```

Se não aparecer nenhum resultado, o utilizador não tem perfil. Execute `CRIAR-UTILIZADORES-COMPLETO.sql`.

### 5. Testar a Query Diretamente

Execute no SQL Editor (substitua `'SEU-USER-ID'` pelo ID do utilizador):

```sql
-- Verificar se o utilizador consegue ver projetos
SELECT * FROM projects LIMIT 5;
```

Se aparecer erro de RLS, as políticas estão incorretas.

### 6. Verificar o Estado da Aplicação

Na consola do navegador, execute:

```javascript
// Verificar estado
console.log('Projetos:', window.appState?.projects?.length || 0);
console.log('Role:', window.appState?.role);

// Tentar carregar projetos manualmente
window.appDb.getProjects().then(p => {
  console.log('Projetos carregados:', p.length);
  console.log('Primeiro projeto:', p[0]);
}).catch(e => {
  console.error('Erro:', e);
});
```

## Soluções por Problema

### Problema 1: "Nenhum projeto carregado"
**Solução:** Execute `FIX-VISUALIZACAO-ADMIN-ALUNO.sql`

### Problema 2: "Erro de RLS"
**Solução:** Execute `FIX-VISUALIZACAO-ADMIN-ALUNO.sql`

### Problema 3: "Container não encontrado"
**Solução:** Verifique se o HTML tem `<main id="app">`

### Problema 4: "Perfil não encontrado"
**Solução:** Execute `CRIAR-UTILIZADORES-COMPLETO.sql`

### Problema 5: "Página renderizada mas vazia"
**Solução:** 
1. Verifique se há projetos na BD
2. Verifique se os projetos têm `status = 'approved'` ou `NULL`
3. Verifique se o role está correto no perfil

## Enviar Informações para Debug

Se nada funcionar, envie:

1. **Screenshot da consola** (F12 → Console)
2. **Resultado do script SQL:**
   ```sql
   SELECT COUNT(*) FROM projects;
   SELECT policyname FROM pg_policies WHERE tablename = 'projects';
   SELECT email, role FROM profiles WHERE email = 'admin@pap.local';
   ```
3. **Email do utilizador** que está a usar
4. **Mensagens de erro** completas da consola

