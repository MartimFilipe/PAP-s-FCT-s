# Como Criar Utilizadores como Admin

## ✅ Campo de Email é Editável

O campo de email no formulário de criação de utilizadores **já é totalmente editável**. Pode inserir qualquer email válido para criar contas para alunos, professores, etc.

## 📝 Como Criar um Utilizador

1. Faça login como **Admin**
2. Vá para **Utilizadores** no menu
3. Clique em **"Criar Novo Utilizador"**
4. Preencha o formulário:
   - **Nome:** Nome completo do utilizador
   - **Email:** Email válido (exemplo: `aluno123@escola.pt`, `professor.silva@escola.pt`)
   - **Palavra-passe:** Mínimo 6 caracteres
   - **Tipo de Conta:** Escolha o role (Admin, Professor/a, Aluno Final, Aluno Inicial)
5. Clique em **"Criar"**

## ⚠️ Configuração Necessária no Supabase

Para que a criação de utilizadores funcione, é necessário desativar a confirmação de email no Supabase:

1. Abra o **Supabase Dashboard**
2. Vá para **Authentication** → **Settings**
3. Na secção **Email Auth**, desative:
   - ❌ **"Enable email confirmations"** (deve estar desativado)
4. Clique em **Save**

## 🔍 Validação de Email

O sistema valida:
- Formato de email válido (exemplo: `nome@dominio.com`)
- Email não pode estar já registado
- Email é convertido para minúsculas automaticamente

## ❌ Erros Comuns

### "Email inválido"
- Verifique se o email tem o formato correto: `nome@dominio.com`
- Certifique-se de que não há espaços no email

### "Este email já está registado"
- O email já existe no sistema
- Use outro email ou elimine o utilizador existente

### "Erro ao criar utilizador"
- Verifique se a confirmação de email está desativada no Supabase
- Verifique a consola do navegador (F12) para mais detalhes

## 💡 Dicas

- Use emails reais dos alunos/professores para facilitar a gestão
- Guarde as palavras-passe num local seguro
- Pode criar múltiplos utilizadores com o mesmo tipo de conta
- Os emails são convertidos para minúsculas automaticamente

