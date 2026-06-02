# Como Reorganizar a Base de Dados

## 📋 Passo a Passo

### 1. Executar o Script SQL

1. Abra o **Supabase Dashboard**
2. Vá a **SQL Editor** (menu lateral)
3. Clique em **New Query**
4. Copie e cole todo o conteúdo do ficheiro `REORGANIZAR-BD-COMPLETO.sql`
5. Clique em **Run** (ou pressione Ctrl+Enter)

### 2. Verificar se Funcionou

Após executar o script, deve ver mensagens como:
```
✅ Tabela projects: 10 registos
✅ Tabela utilizadores: X registos
✅ Base de dados reorganizada com sucesso!
```

### 3. Verificar as Políticas RLS

1. No Supabase Dashboard, vá a **Authentication** > **Policies**
2. Verifique se a tabela `projects` tem estas políticas:
   - ✅ "Todos podem ver projects" (SELECT)
   - ✅ "Apenas professores podem inserir projects" (INSERT)
   - ✅ "Apenas professores podem atualizar projects" (UPDATE)
   - ✅ "Apenas professores podem eliminar projects" (DELETE)

### 4. Testar no Navegador

1. Recarregue a página (Ctrl+F5)
2. Abra a consola (F12)
3. Procure por:
   - `✅ Fallback: Projetos carregados da BD: 10`
   - `📊 Fallback: PAPs: 5 | FCTs: 5`
   - `✅ Fallback: DADOS DA BASE DE DADOS - NÃO usando dados de exemplo!`

## 🔍 O que o Script Faz

1. **Cria/Verifica Tabelas**: Garante que `projects` e `utilizadores` existem
2. **Sincroniza Utilizadores**: Liga `utilizadores` com `auth.users`
3. **Insere Dados**: Adiciona 10 projetos de exemplo (5 PAPs + 5 FCTs)
4. **Configura RLS**: Define políticas de segurança corretas
5. **Configura Storage**: Cria bucket para relatórios

## ⚠️ Problemas Comuns

### Se aparecer "Erro de permissão/RLS"
- Verifique se executou o script completo
- Verifique se as políticas RLS estão ativas

### Se aparecer "Tabela vazia"
- Execute novamente a parte de inserção de dados do script
- Verifique se não há erros no SQL Editor

### Se continuar a usar dados de exemplo
- Verifique a consola (F12) para ver o erro exato
- Verifique se a URL e chave do Supabase estão corretas em `config.js`

