# Como Criar a Edge Function para Criar Utilizadores

## 📋 Passo a Passo

### Passo 1: Instalar Supabase CLI (se ainda não tiver)

```bash
npm install -g supabase
```

Ou use o método apropriado para o seu sistema operativo.

### Passo 2: Fazer Login no Supabase CLI

```bash
supabase login
```

Siga as instruções para autenticar.

### Passo 3: Ligar ao Projeto

```bash
supabase link --project-ref seu-project-ref
```

O `project-ref` pode ser encontrado nas configurações do projeto no Supabase Dashboard.

### Passo 4: Criar a Edge Function

```bash
supabase functions new create-user
```

### Passo 5: Copiar o Código

1. Copie o conteúdo do ficheiro `web/supabase/functions/create-user/index.ts`
2. Cole no ficheiro criado pela CLI (normalmente em `supabase/functions/create-user/index.ts`)

### Passo 6: Fazer Deploy

```bash
supabase functions deploy create-user
```

## 🔧 Alternativa: Usar Supabase Dashboard

Se preferir não usar a CLI:

1. No **Supabase Dashboard**, vá para **Edge Functions**
2. Clique em **"Create a new function"**
3. Nome: `create-user`
4. Cole o código do ficheiro `index.ts`
5. Clique em **"Deploy"**

## ⚙️ Configurar Variáveis de Ambiente

A Edge Function precisa das seguintes variáveis (já configuradas automaticamente):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Estas são configuradas automaticamente pelo Supabase.

## 🔄 Atualizar o Código Frontend

Após criar a Edge Function, atualize o `supabase.js` para usar a função:

```javascript
async createUser(userData) {
  // Chamar a Edge Function em vez de signUp
  const { data, error } = await supabase.functions.invoke('create-user', {
    body: { ...userData }
  })
  
  if (error) throw error
  return data.data
}
```

## ✅ Testar

1. Tente criar um utilizador na aplicação
2. Deve funcionar sem erros de permissão
3. O utilizador será criado imediatamente sem confirmação de email

