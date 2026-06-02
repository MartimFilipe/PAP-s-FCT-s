# PAP & FCT Archive - Integração Supabase

## 🚀 Configuração Completa

### 1. Instalar Dependências
```bash
cd web
npm install
```

### 2. Configurar Supabase

#### A. Criar Projeto no Supabase
1. Aceda a [supabase.com](https://supabase.com)
2. Crie um novo projeto
3. Anote a URL e chave anónima

#### B. Executar Schema SQL
1. No Dashboard do Supabase, vá ao **SQL Editor**
2. Execute o conteúdo do ficheiro `supabase-schema.sql`
3. Isto criará todas as tabelas, dados de exemplo e políticas de segurança

#### C. Configurar Autenticação
1. No Dashboard, vá a **Authentication > Settings**
2. Desative **Enable email confirmations** (para desenvolvimento)
3. Configure **Site URL** para `http://localhost:3000`

#### D. Configurar Storage
1. Vá a **Storage**
2. Crie um bucket chamado `reports`
3. Configure como público

### 3. Configurar Variáveis de Ambiente
O ficheiro `.env` já está configurado com as suas credenciais:
```
VITE_SUPABASE_URL=https://sqyiuwnahlryimkezkym.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 4. Executar Projeto
```bash
npm run dev
```

## 🔐 Credenciais de Login

### Professores
- **Email**: professor@pap.local
- **Password**: prof123

### Alunos Iniciais
- **Email**: aluno.inicial@pap.local  
- **Password**: inic123

### Alunos Finais
- **Email**: aluno.final@pap.local
- **Password**: final123

## 📁 Estrutura do Projeto

```
web/
├── supabase.js          # Configuração e funções Supabase
├── app.js              # Aplicação principal (atualizada)
├── login.html          # Página de login (atualizada)
├── index.html          # Página principal
├── index-professor.html # Interface professor
├── index-aluno-*.html   # Interfaces alunos
├── package.json         # Dependências
├── vite.config.js       # Configuração Vite
└── supabase-schema.sql  # Schema da base de dados
```

## ✨ Funcionalidades Implementadas

- ✅ **Autenticação Supabase**: Login/logout seguro
- ✅ **Base de Dados**: Tabelas unificadas para PAPs e FCTs
- ✅ **Row Level Security**: Políticas de acesso por role
- ✅ **Upload de Ficheiros**: Storage para relatórios
- ✅ **Interface Responsiva**: Mantida toda a UI existente
- ✅ **Gestão de Projetos**: CRUD completo
- ✅ **Filtros e Pesquisa**: Funcionalidade preservada

## 🔧 Migração Completa

### Removido:
- ❌ APIs PHP (`api/` folder)
- ❌ MySQL/XAMPP dependencies
- ❌ Sessões PHP
- ❌ Ficheiros estáticos de dados

### Adicionado:
- ✅ Cliente Supabase JavaScript
- ✅ Autenticação client-side
- ✅ Base de dados em nuvem
- ✅ Storage para ficheiros
- ✅ Políticas de segurança

## 🚨 Próximos Passos

1. **Executar o schema SQL** no Supabase Dashboard
2. **Testar login** com as credenciais fornecidas
3. **Verificar permissões** por tipo de utilizador
4. **Configurar domínio** para produção (se necessário)

## 📞 Suporte

Se encontrar problemas:
1. Verifique se o schema SQL foi executado corretamente
2. Confirme que as variáveis de ambiente estão corretas
3. Verifique a consola do browser para erros JavaScript
4. Confirme que o projeto Supabase está ativo
