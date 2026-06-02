# ✅ Testar o Login - Tudo Pronto!

## 🎯 Verificar se Está Tudo Correto

### Passo 1: Executar Script de Verificação

1. Vá ao **SQL Editor** no Supabase Dashboard
2. Execute o ficheiro: `web/VERIFICAR-TUDO-PRONTO.sql`
3. Verifique os resultados:
   - ✅ Deve mostrar "✅ TUDO PRONTO PARA LOGIN!"
   - ✅ 3 utilizadores confirmados no Auth
   - ✅ 3 perfis na base de dados
   - ✅ Políticas RLS configuradas

---

## 🧪 Testar o Login

### Passo 2: Testar Login do Professor

1. Abra a página de login: `web/login.html`
2. Preencha o formulário:
   - **Tipo de conta:** Professor/a
   - **Email:** `professor@pap.local`
   - **Palavra-passe:** `prof123`
3. Clique em **"Entrar"**
4. **Deve redirecionar para:** `index-professor.html`

---

### Passo 3: Testar Login do Aluno Inicial

1. Faça logout (se estiver autenticado)
2. Preencha o formulário:
   - **Tipo de conta:** Aluno em Fase Inicial de Curso
   - **Email:** `aluno.inicial@pap.local`
   - **Palavra-passe:** `inic123`
3. Clique em **"Entrar"**
4. **Deve redirecionar para:** `index-aluno-inicial.html`

---

### Passo 4: Testar Login do Aluno Final

1. Faça logout (se estiver autenticado)
2. Preencha o formulário:
   - **Tipo de conta:** Aluno em Fase Final de Curso
   - **Email:** `aluno.final@pap.local`
   - **Palavra-passe:** `final123`
3. Clique em **"Entrar"**
4. **Deve redirecionar para:** `index-aluno-final.html`

---

## ✅ O Que Deve Acontecer

### Se Tudo Estiver Correto:

1. ✅ Campos são validados
2. ✅ Login é bem-sucedido
3. ✅ Redirecionamento automático para a página correta
4. ✅ Sessão é mantida
5. ✅ Não há erros na consola

---

## ❌ Se Ainda Houver Problemas

### Problema 1: "Invalid login credentials"
**Solução:**
- Verifique se os utilizadores foram criados no Auth
- Verifique se estão confirmados
- Execute: `web/verificar-e-corrigir-auth.sql`

### Problema 2: "Profile not found"
**Solução:**
- Execute: `web/criar-perfis-apos-auth.sql`
- Verifique se os perfis foram criados

### Problema 3: "Redirecionamento falhou"
**Solução:**
- Verifique se os ficheiros existem:
  - `index-professor.html`
  - `index-aluno-inicial.html`
  - `index-aluno-final.html`
- Verifique a consola do navegador para erros

### Problema 4: "Erro de RLS"
**Solução:**
- Execute: `web/SCHEMA-COMPLETO-FINAL.sql` novamente
- Verifique se as políticas RLS estão corretas

---

## 📋 Checklist Final

Antes de testar, verifique:

- [ ] Executei `SCHEMA-COMPLETO-FINAL.sql`
- [ ] Criei os 3 utilizadores no Auth
- [ ] Executei `criar-perfis-apos-auth.sql`
- [ ] Executei `VERIFICAR-TUDO-PRONTO.sql` e tudo está ✅
- [ ] Os ficheiros de destino existem (index-professor.html, etc.)

---

## 🎉 Se Tudo Funcionar

Se o login funcionar e redirecionar corretamente:

1. ✅ **Login está funcionando!**
2. ✅ **Base de dados está configurada corretamente!**
3. ✅ **Pode começar a usar a aplicação!**

---

## 🆘 Se Ainda Houver Problemas

Se ainda houver problemas:

1. Abra a **consola do navegador** (F12)
2. Verifique os **logs de debug**
3. Verifique os **erros** na consola
4. Execute o script `VERIFICAR-TUDO-PRONTO.sql` e partilhe os resultados

---

## 📝 Credenciais para Teste

| Tipo | Email | Senha | Página de Destino |
|------|-------|-------|-------------------|
| Professor/a | `professor@pap.local` | `prof123` | `index-professor.html` |
| Aluno Inicial | `aluno.inicial@pap.local` | `inic123` | `index-aluno-inicial.html` |
| Aluno Final | `aluno.final@pap.local` | `final123` | `index-aluno-final.html` |

---

**Agora teste o login e diga-me se funciona!** 🚀

