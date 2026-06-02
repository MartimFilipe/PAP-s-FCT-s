# 🔍 Guia de Diagnóstico do Login

## Como usar este guia

1. Abra a página de login (`login.html`)
2. Abra a consola do navegador (F12)
3. Preencha o formulário e clique em "Entrar"
4. Verifique os logs na consola e no painel de debug (canto inferior direito)
5. Siga as instruções abaixo baseado nos erros que aparecem

## Sistema de Debug

A página de login agora tem:
- ✅ **Painel de debug** no canto inferior direito (mostra os últimos 5 logs)
- ✅ **Logs detalhados** na consola do navegador
- ✅ **Verificação automática** de ficheiros de destino
- ✅ **Captura de erros globais** e promessas rejeitadas

## Possíveis Problemas e Soluções

### Problema 1: "Email não reconhecido"
**Causa:** O email não está no mapeamento de credenciais
**Solução:** Verifique se o email está correto:
- `professor@pap.local`
- `aluno.inicial@pap.local`
- `aluno.final@pap.local`

### Problema 2: "Palavra-passe incorreta"
**Causa:** A senha não corresponde
**Solução:** Use as senhas corretas:
- `prof123` para professor
- `inic123` para aluno inicial
- `final123` para aluno final

### Problema 3: "Erro de autenticação"
**Causa:** O utilizador não existe no Supabase Auth
**Solução:** 
1. Vá ao Supabase Dashboard
2. Authentication > Users
3. Crie o utilizador com o email e senha corretos
4. Ative "Auto Confirm User"

### Problema 4: "Erro ao verificar perfil" ou "Perfil não encontrado"
**Causa:** O perfil não existe na tabela `profiles`
**Solução:**
1. O sistema tenta criar automaticamente
2. Se falhar, execute o SQL `criar-utilizadores.sql` no Supabase
3. Ou crie manualmente na tabela `profiles`

### Problema 5: "Role não reconhecido"
**Causa:** O role na base de dados não corresponde aos valores esperados
**Solução:**
1. Verifique o role na tabela `profiles`
2. Deve ser: `professor`, `aluno_inicial` ou `aluno_final`
3. Execute: `SELECT id, email, role FROM profiles WHERE email = 'seu@email.com';`

### Problema 6: "Redirecionamento falhou"
**Causa:** As páginas de destino não existem ou têm erros
**Solução:**
1. Verifique se os ficheiros existem:
   - `index-professor.html`
   - `index-aluno-inicial.html`
   - `index-aluno-final.html`
2. Verifique se há erros JavaScript nessas páginas
3. Verifique a consola do navegador nas páginas de destino

### Problema 7: "Ficheiro não encontrado"
**Causa:** As páginas de destino não existem no servidor
**Solução:**
1. Verifique se os ficheiros existem na pasta `web/`
2. Verifique se o servidor está a servir os ficheiros corretamente
3. Verifique os caminhos relativos (devem ser `./index-professor.html`)

## Checklist de Verificação

Antes de testar, verifique:

- [ ] Os utilizadores foram criados no Supabase Auth
- [ ] Os perfis foram criados na tabela `profiles`
- [ ] Os ficheiros de destino existem (`index-professor.html`, etc.)
- [ ] O servidor está a funcionar
- [ ] Não há erros na consola do navegador
- [ ] A configuração do Supabase está correta

## Logs Importantes a Verificar

Quando fizer login, verifique na consola:

1. **"✅ Login bem-sucedido"** - Confirma que o login funcionou
2. **"🎭 Role: professor"** - Confirma que o role foi obtido
3. **"➡️ Redirecionando para: ./index-professor.html"** - Confirma que o redirecionamento foi tentado
4. **"✅ Método 1 executado"** - Confirma que o redirecionamento foi executado

Se algum destes logs não aparecer, o problema está nesse passo específico.

## Teste Rápido

Execute este código na consola do navegador para testar o redirecionamento:

```javascript
// Teste de redirecionamento direto
window.location.replace('./index-professor.html');
```

Se este teste funcionar, o problema está no código de login.
Se não funcionar, o problema está nas páginas de destino ou no servidor.

## Contacto

Se o problema persistir, partilhe:
1. Os logs completos da consola
2. O conteúdo do painel de debug
3. Qualquer erro que apareça

