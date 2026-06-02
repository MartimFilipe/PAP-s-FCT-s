# PAP & FCT Archive (Static SPA)

Aplicação web estática para consulta de PAP's e FCT's com foco em:
- Catálogo pesquisável (por ano, tipo, área, texto)
- Página de detalhe com ideia e link de relatório
- Paleta azul, branco, preto e cinza
- Preparada para futura integração com Supabase

Como executar (local):
1) Abra o ficheiro `web/index.html` no navegador (duplo clique) ou sirva com um servidor simples.

Servidor simples (PowerShell):

```powershell
cd "C:\Users\pedro\OneDrive\Ambiente de Trabalho\PAP\web"
python -m http.server 5173
# ou
npx serve -s . -l 5173
```

Futura ligação ao Supabase (exemplo de intenção):
```js
// import { createClient } from '@supabase/supabase-js';
// const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
// Dados viriam de uma tabela: projects (id, tipo, titulo, aluno, ano, area, ideia, relatorio_url)
```

Estrutura:
```
web/
  index.html
  styles.css
  app.js
  data.json
  README.md
```
