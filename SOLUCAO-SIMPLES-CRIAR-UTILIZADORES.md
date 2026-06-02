# Solução Simples: Criar Utilizadores

## ✅ Passo Único Necessário

**Desative a confirmação de email no Supabase:**

1. Abra o **Supabase Dashboard**
2. Vá para **Authentication** → **Settings**
3. Procure pela secção **"Email Auth"** ou role até ao final da página
4. **Desative** a opção **"Enable email confirmations"** (deve ficar OFF/cinza)
5. Clique em **"Save"**

## 🎯 Pronto!

Após desativar, pode criar utilizadores normalmente na aplicação:
- O email é totalmente editável
- Pode usar qualquer email válido (exemplo: `aluno123@escola.pt`)
- O utilizador será criado imediatamente sem precisar confirmar email

## ❓ Onde Está a Opção?

Se não encontrar "Enable email confirmations", pode estar em:
- **Authentication** → **Settings** → **Email Templates**
- **Authentication** → **Providers** → **Email**
- Ou pode já estar desativada por padrão

## 🧪 Testar

1. Tente criar um utilizador na aplicação
2. Se funcionar → está tudo correto! ✅
3. Se der erro → verifique a mensagem de erro na consola (F12)

## 💡 Nota

Esta é a forma mais simples. Não precisa de Edge Functions ou configurações complexas - apenas desative a confirmação de email!

