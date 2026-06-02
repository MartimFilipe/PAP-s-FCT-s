# Funcionalidades Implementadas

## ✅ Resumo das Funcionalidades

Todas as funcionalidades solicitadas foram implementadas na aplicação.

### 📋 Tipos de Conta

1. **Admin** - Acesso total a tudo
2. **Professor/a** - Acesso geral com permissões de edição
3. **Aluno Final** - Pode criar PAPs/FCTs e preencher sumários
4. **Aluno Inicial** - Apenas visualização de FCTs históricas

---

## 🔐 Admin

### Funcionalidades:
- ✅ **Acesso total** a todas as funcionalidades
- ✅ **Gestão de Utilizadores** (`/utilizadores`):
  - Criar novos utilizadores (email, nome, senha)
  - Alterar tipo de conta através de combo box
  - Eliminar utilizadores
  - Promoção de contas (professor → admin recebe todas as permissões de admin)
- ✅ **Gestão de Pendentes** (`/pendentes`):
  - Ver todos os projetos pendentes
  - Aprovar ou rejeitar projetos
- ✅ **Gestão de Turmas** (`/turmas`):
  - Criar turmas
  - Adicionar alunos existentes a turmas
  - Eliminar turmas
- ✅ **Gestão de Sumários** (`/sumarios`):
  - Ver todos os sumários pendentes
  - Aprovar ou rejeitar sumários

---

## 👨‍🏫 Professor/a

### Funcionalidades:
- ✅ **Acesso geral** com permissões de edição
- ✅ **Criar/Editar/Remover** PAPs e FCTs
- ✅ **Gestão de Pendentes** (`/pendentes`):
  - Ver projetos pendentes submetidos por alunos
  - Aprovar ou rejeitar projetos
- ✅ **Gestão de Turmas** (`/turmas`):
  - Criar turmas
  - Adicionar alunos existentes a turmas
  - Eliminar turmas
- ✅ **Ver todas as PAPs e FCTs** existentes
- ✅ **Gestão de Sumários** (`/sumarios`):
  - Ver sumários pendentes
  - Aprovar ou rejeitar sumários

---

## 🎓 Aluno Final

### Funcionalidades:
- ✅ **Criar PAP** (`/criar-pap`):
  - Preencher todos os dados do projeto
  - Projeto vai automaticamente para "Pendentes"
  - Aguarda aprovação de professor/admin
- ✅ **Criar FCT** (`/criar-fct`):
  - Preencher todos os dados do projeto
  - Projeto vai automaticamente para "Pendentes"
  - Aguarda aprovação de professor/admin
- ✅ **Meus Projetos** (`/meus-projetos`):
  - Ver todos os seus projetos criados
  - Ver status (pendente/aprovado/rejeitado)
- ✅ **Preencher Sumários de FCT** (`/sumarios?fct_id=XXX`):
  - Adicionar sumários diários da FCT
  - Sumários ficam em "pending" para aprovação
  - Ver histórico de sumários aprovados/rejeitados

---

## 📚 Aluno Inicial

### Funcionalidades:
- ✅ **Apenas visualização** de FCTs históricas aprovadas
- ✅ Não pode criar projetos
- ✅ Não pode ver PAPs
- ✅ Não pode ver projetos pendentes

---

## 🗄️ Base de Dados

### Tabelas Criadas/Atualizadas:

1. **projects** (atualizada):
   - Adicionado campo `status` (pending/approved/rejected)
   - Adicionado campo `created_by` (ID do utilizador que criou)

2. **turmas** (nova):
   - Gestão de turmas escolares
   - Relação com ano letivo e curso

3. **aluno_turma** (nova):
   - Relação muitos-para-muitos entre alunos e turmas

4. **fct_sumarios** (nova):
   - Sumários diários de FCT
   - Status de aprovação
   - Horas trabalhadas

5. **profiles** (atualizada):
   - Suporte para role 'admin'

### Políticas RLS:
- ✅ Configuradas para todos os tipos de conta
- ✅ Alunos iniciais só veem projetos aprovados
- ✅ Alunos finais veem seus próprios projetos e aprovados
- ✅ Professores e admins veem tudo

---

## 📝 Notas Importantes

### ⚠️ Ação Necessária:

1. **Executar o SQL**: Execute o ficheiro `ATUALIZAR-BD-FUNCIONALIDADES.sql` no Supabase Dashboard > SQL Editor para atualizar a base de dados.

2. **Criar Utilizador Admin**: 
   - Após executar o SQL, crie um utilizador admin através do Supabase Auth ou use a função de criação de utilizadores na interface Admin (após primeiro login como admin).

3. **Função createUser**: 
   - A função `db.createUser()` no `supabase.js` usa `supabase.auth.admin` que requer permissões de service role.
   - Para produção, considere criar uma Edge Function no Supabase ou usar a API de Admin do Supabase.

### 🔑 Credenciais Padrão:

- **Admin**: admin@pap.local / admin123
- **Professor**: professor@pap.local / prof123
- **Aluno Inicial**: aluno.inicial@pap.local / inic123
- **Aluno Final**: aluno.final@pap.local / final123

---

## 🚀 Rotas Disponíveis

### Públicas:
- `/` - Página inicial
- `/paps` - Catálogo de PAPs
- `/fcts` - Catálogo de FCTs
- `/projeto?id=XXX` - Detalhes do projeto

### Admin:
- `/utilizadores` - Gestão de utilizadores
- `/pendentes` - Projetos pendentes
- `/turmas` - Gestão de turmas
- `/sumarios` - Sumários pendentes

### Professor:
- `/pendentes` - Projetos pendentes
- `/turmas` - Gestão de turmas
- `/sumarios` - Sumários pendentes

### Aluno Final:
- `/criar-pap` - Criar nova PAP
- `/criar-fct` - Criar nova FCT
- `/meus-projetos` - Ver meus projetos
- `/sumarios?fct_id=XXX` - Gerir sumários da FCT

---

## ✅ Checklist de Implementação

- [x] Atualizar schema da base de dados
- [x] Criar interface Admin (gestão de utilizadores)
- [x] Criar interface Professor (pendentes, turmas)
- [x] Criar interface Aluno Final (criar projetos, sumários)
- [x] Atualizar Aluno Inicial (apenas visualização)
- [x] Atualizar RLS e permissões
- [x] Atualizar rotas e navegação
- [x] Criar ficheiro HTML para Admin
- [x] Atualizar login para incluir Admin

---

## 📌 Próximos Passos

1. Executar o script SQL no Supabase
2. Criar utilizador admin inicial
3. Testar todas as funcionalidades
4. Ajustar permissões se necessário
5. Configurar Edge Function para criação de utilizadores (opcional, para produção)

