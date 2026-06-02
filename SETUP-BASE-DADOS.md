# Guia de Configuração da Base de Dados

## Passo 1: Executar o Schema SQL

1. Abra o **Supabase Dashboard**
2. Vá para **SQL Editor**
3. Copie e cole o conteúdo do ficheiro `supabase-schema-complete.sql`
4. Execute o script completo

## Passo 2: Criar Utilizadores no Supabase Auth

Tem duas opções:

### Opção A: Criar manualmente no Dashboard

1. No Supabase Dashboard, vá para **Authentication** > **Users**
2. Clique em **Add user** > **Create new user**
3. Crie os seguintes utilizadores:

**Utilizador 1 - Professor:**
- Email: `professor@pap.local`
- Password: `prof123`
- Auto Confirm User: ✅ (ativar)

**Utilizador 2 - Aluno Inicial:**
- Email: `aluno.inicial@pap.local`
- Password: `inic123`
- Auto Confirm User: ✅ (ativar)

**Utilizador 3 - Aluno Final:**
- Email: `aluno.final@pap.local`
- Password: `final123`
- Auto Confirm User: ✅ (ativar)

### Opção B: Criar via SQL (mais rápido)

Execute este SQL no SQL Editor do Supabase:

```sql
-- Criar utilizadores no Auth (substitua os UUIDs pelos IDs reais após criar)
-- NOTA: Os utilizadores devem ser criados primeiro no Dashboard ou via API
-- Depois execute este SQL para criar os perfis

-- Primeiro, obtenha os IDs dos utilizadores criados:
-- SELECT id, email FROM auth.users WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- Depois, insira os perfis (substitua os UUIDs pelos IDs reais):
INSERT INTO public.profiles (id, nome, email, role) 
SELECT 
  id,
  CASE 
    WHEN email = 'professor@pap.local' THEN 'Professor/a'
    WHEN email = 'aluno.inicial@pap.local' THEN 'Aluno Inicial'
    WHEN email = 'aluno.final@pap.local' THEN 'Aluno Final'
  END as nome,
  email,
  CASE 
    WHEN email = 'professor@pap.local' THEN 'professor'::user_role
    WHEN email = 'aluno.inicial@pap.local' THEN 'aluno_inicial'::user_role
    WHEN email = 'aluno.final@pap.local' THEN 'aluno_final'::user_role
  END as role
FROM auth.users 
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local')
ON CONFLICT (id) DO UPDATE SET
  nome = excluded.nome,
  email = excluded.email,
  role = excluded.role;
```

## Passo 3: Verificar se está tudo correto

Execute este SQL para verificar:

```sql
-- Verificar utilizadores criados
SELECT id, email, email_confirmed_at FROM auth.users 
WHERE email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');

-- Verificar perfis criados
SELECT p.id, p.nome, p.email, p.role, u.email as auth_email
FROM public.profiles p
LEFT JOIN auth.users u ON u.id = p.id
WHERE p.email IN ('professor@pap.local', 'aluno.inicial@pap.local', 'aluno.final@pap.local');
```

## Passo 4: Testar o Login

1. Abra a página de login (`login.html`)
2. Teste com as credenciais:
   - **Professor**: `professor@pap.local` / `prof123`
   - **Aluno Inicial**: `aluno.inicial@pap.local` / `inic123`
   - **Aluno Final**: `aluno.final@pap.local` / `final123`

## Problemas Comuns

### Erro: "Utilizador não encontrado"
- Verifique se o utilizador foi criado no Supabase Auth
- Verifique se o email está correto

### Erro: "Perfil não encontrado"
- O perfil será criado automaticamente no primeiro login
- Ou execute o SQL do Passo 2 para criar manualmente

### Erro: "Invalid login credentials"
- Verifique se a password está correta
- Verifique se o utilizador foi confirmado (Auto Confirm User)

### Não redireciona após login
- Abra a consola do navegador (F12) e verifique os logs
- Verifique se o perfil foi criado corretamente
- Verifique se o role está correto na tabela `profiles`

## Estrutura da Base de Dados

- **auth.users**: Utilizadores do Supabase Auth
- **public.profiles**: Perfis dos utilizadores (ligados a auth.users)
- **public.alunos**: Alunos do sistema
- **public.paps**: Projetos PAP
- **public.fcts**: Projetos FCT

