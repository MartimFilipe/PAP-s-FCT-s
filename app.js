// Forçar o browser a carregar sempre a versão mais recente de supabase.js
import { auth, db, supabase } from './supabase.js?v=9';

const routes = {
  '/': renderHome,
  '/paps': renderCatalogPAP,
  '/fcts': renderCatalogFCT,
  '/projeto': renderProjectDetail,
  '/sobre': renderAbout,
  '/utilizadores': renderUsersManagement, // Admin
  '/docs': renderDocs,                    // Todos
  '/criar-pap': renderCreatePAP,          // Admin / Professor
  '/criar-fct': renderCreateFCT,          // Admin / Professor
  '/configuracoes': renderConfiguracoes,  // Admin
  '/turmas': renderTurmasManagement,      // Admin / Professor
  '/alunos': renderAlunosManagement,      // Admin / Professor
};

const DEFAULT_METADATA = {
  cursos: [],
  trienios: [],
  areas: [],
  anosLetivos: []
};

function loadMetadata() {
  try {
    const saved = localStorage.getItem('app_metadata');
    const merged = { ...DEFAULT_METADATA, ...(saved ? JSON.parse(saved) : {}) };
    // Gerar anos letivos dinamicamente se vazio
    if (!merged.anosLetivos || merged.anosLetivos.length === 0) {
      const cur = new Date().getFullYear();
      merged.anosLetivos = [];
      for (let y = cur; y >= cur - 10; y--) merged.anosLetivos.push(`${y - 1}/${y}`);
    }
    return merged;
  } catch (e) { return { ...DEFAULT_METADATA }; }
}

function saveMetadata() {
  localStorage.setItem('app_metadata', JSON.stringify(state.metadata));
}

const state = {
  projects: [],
  filters: { ano: 'todos', tipo: 'todos', area: 'todas', trienio: 'todos', curso: 'todos', q: '' },
  user: null,
  role: null,
  canSeeGrades: false,
  metadata: loadMetadata()
};

function getTurmasAccessOpts() {
  return { role: state.role, userId: state.user?.id };
}

// Tornar state, router e db acessíveis globalmente para debug
window.appState = state;
window.appRouter = () => router();
window.appDb = db;

// Função de inicialização
async function initApp() {
  console.log('🚀 Iniciando aplicação...');

  // Limpar estado ao iniciar (garantir reinício limpo)
  const sessionKey = 'app_session_id';
  const currentSessionId = sessionStorage.getItem(sessionKey);
  const newSessionId = Date.now().toString();

  // Se não há sessão ou é uma nova sessão, limpar estado
  if (!currentSessionId || currentSessionId !== newSessionId) {
    console.log('🔄 Nova sessão detectada - limpando estado');
    sessionStorage.setItem(sessionKey, newSessionId);
    // Limpar apenas dados temporários, manter autenticação
    state.projects = [];
    state.filters = { ano: 'todos', tipo: 'todos', area: 'todas', q: '' };
  }

  // Verificar se o elemento app existe
  const app = document.getElementById('app');
  if (!app) {
    console.error('❌ Elemento #app não encontrado!');
    // Tentar novamente após um delay
    setTimeout(initApp, 100);
    return;
  }

  console.log('✅ Elemento #app encontrado');
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  try {
    // Carregar projetos PRIMEIRO (mesmo sem autenticação)
    console.log('📥 Carregando projetos...');
    try {
      await loadProjects();
      console.log('✅ Projetos carregados:', state.projects?.length || 0);
      if (state.projects?.length === 0) {
        console.warn('⚠️ Nenhum projeto carregado! Verifique as políticas RLS e se há projetos na BD.');
      }
    } catch (loadError) {
      console.error('❌ Erro ao carregar projetos:', loadError);
      console.error('❌ Código do erro:', loadError.code);
      console.error('❌ Mensagem:', loadError.message);
      state.projects = [];
      // Continuar mesmo com erro para mostrar mensagem ao utilizador
    }

    // Carregar metadados da base de dados
    console.log('📥 Carregando metadados da BD...');
    try {
      const metadataFromDb = await db.getMetadata();
      // A base de dados é a única fonte da verdade. 
      // Não fundimos com defaults antigos para que cursos apagados não voltem a aparecer.
      // Apenas anos letivos mantemos a lógica de fusão porque são gerados automaticamente.
      state.metadata = {
        cursos: metadataFromDb.cursos.length > 0 ? metadataFromDb.cursos : [],
        trienios: metadataFromDb.trienios.length > 0 ? metadataFromDb.trienios : [],
        areas: metadataFromDb.areas.length > 0 ? metadataFromDb.areas : [],
        anosLetivos: [...new Set([...state.metadata.anosLetivos, ...metadataFromDb.anosLetivos])]
      };
      console.log('✅ Metadados carregados da BD');
    } catch (metaError) {
      console.warn('⚠️ Erro ao carregar metadados da BD, usando defaults:', metaError);
    }

    // Configurar router ANTES de autenticação
    console.log('🔄 Configurando router...');
    window.addEventListener('hashchange', router);

    // Garantir que há um hash inicial
    if (!location.hash || location.hash === '#') {
      location.hash = '/';
    }

    // Renderizar IMEDIATAMENTE com os projetos carregados
    console.log('🎨 Renderizando página...');
    router();
    console.log('✅ Página renderizada');

    // Depois inicializar autenticação (não bloqueante)
    console.log('🔐 Inicializando autenticação (em background)...');
    initAuthUI().then(() => {
      console.log('✅ Autenticação inicializada');
      // Re-renderizar após autenticação para atualizar UI
      router();
    }).catch((authError) => {
      console.warn('⚠️ Erro na autenticação, continuando sem autenticação:', authError);
      state.role = null;
    });

    console.log('✅ Aplicação inicializada');
  } catch (error) {
    console.error('❌ Erro ao inicializar aplicação:', error);
    console.error('❌ Stack:', error.stack);

    // Mesmo com erro, tentar renderizar o que temos
    try {
      window.addEventListener('hashchange', router);
      if (!location.hash || location.hash === '#') {
        location.hash = '/';
      }
      router();
    } catch (renderError) {
      console.error('❌ Erro ao renderizar:', renderError);
      alert('Erro ao carregar a aplicação. Verifique a consola para mais detalhes.');
    }
  }
}

// Executar quando o DOM estiver pronto
function startApp() {
  // Detectar se é um novo carregamento da página (não um refresh)
  const pageLoadTime = performance.now();
  const lastLoadTime = sessionStorage.getItem('last_page_load');

  // Se passou mais de 1 segundo desde o último carregamento, considerar nova sessão
  if (!lastLoadTime || (pageLoadTime - parseFloat(lastLoadTime)) > 1000) {
    console.log('🔄 Novo carregamento da página - reiniciando aplicação');
    sessionStorage.setItem('last_page_load', pageLoadTime.toString());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(initApp, 100);
    });
  } else {
    // DOM já está pronto
    setTimeout(initApp, 100);
  }
}

// Limpar estado quando a página é fechada
window.addEventListener('beforeunload', () => {
  // Limpar dados temporários (mas manter autenticação)
  sessionStorage.removeItem('last_page_load');
  console.log('🧹 Página a ser fechada - limpando estado temporário');
});

// Iniciar imediatamente
startApp();

// Fallback: se não iniciar em 2 segundos, forçar
setTimeout(() => {
  if (!state.projects || state.projects.length === 0) {
    console.warn('⚠️ Fallback: Forçando carregamento de projetos...');
    loadProjects().then(() => {
      console.log('✅ Fallback: Projetos carregados:', state.projects?.length || 0);
      if (!location.hash || location.hash === '#') {
        location.hash = '/';
      }
      if (typeof router === 'function') {
        router();
      }
    }).catch(err => {
      console.error('❌ Fallback: Erro ao carregar projetos:', err);
    });
  }
}, 2000);

// Fallback adicional: verificar se a página está vazia após 3 segundos
setTimeout(() => {
  const app = document.getElementById('app');
  if (app) {
    const content = app.innerHTML.trim();
    if (content === '' || content.includes('A carregar aplicação')) {
      console.warn('⚠️ Fallback 2: Página ainda vazia após 3 segundos, forçando renderização...');
      if (!location.hash || location.hash === '#') {
        location.hash = '/';
      }
      if (typeof router === 'function') {
        router();
      } else if (typeof window.appRouter === 'function') {
        window.appRouter();
      } else {
        console.error('❌ Router não disponível!');
        app.innerHTML = `
          <div class="alert alert-danger">
            <h4>Erro ao carregar aplicação</h4>
            <p>O router não está disponível. Recarregue a página (Ctrl+Shift+R).</p>
            <p>Se o problema persistir, verifique a consola (F12) para mais detalhes.</p>
            <p>Execute o script SQL: FIX-VISUALIZACAO-ADMIN-ALUNO.sql</p>
          </div>
        `;
      }
    }
  }
}, 3000);

async function loadProjects() {
  try {
    console.log('📥 Carregando projetos...');
    const projects = await db.getProjects();
    state.projects = projects || [];
    console.log(`✅ ${state.projects?.length || 0} projetos carregados`);
    if (state.projects && state.projects.length > 0) {
      console.log('📋 Primeiro projeto:', state.projects[0]);
    }
    return state.projects;
  } catch (e) {
    console.error('❌ Erro a carregar dados', e);
    console.error('❌ Stack:', e.stack);
    state.projects = [];
    return [];
  }
}

async function getRoleWrapper() {
  try {
    console.log('🔍 getRoleWrapper: Obtendo sessão...');

    // Timeout de 5 segundos para evitar bloqueio
    const sessionPromise = auth.getSession();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Timeout ao obter sessão')), 5000)
    );

    const session = await Promise.race([sessionPromise, timeoutPromise]);
    console.log('🔍 getRoleWrapper: Sessão obtida:', session ? 'SIM' : 'NÃO');

    if (!session?.user) {
      console.log('🔍 getRoleWrapper: Sem utilizador na sessão');
      return null;
    }
    return await getRole(session.user);
  } catch (e) {
    console.error('Erro em getRoleWrapper:', e);
    return null;
  }
}

async function getRole(user) {
  if (!user) return null;
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (error) {
      // Fallback para metadados ou email
      const metaRole = user.user_metadata?.role;
      if (metaRole) return metaRole;

      if (user.email === 'admin@pap.local') return 'admin';
      if (user.email === 'professor@pap.local') return 'professor';
      if (user.email === 'aluno.final@pap.local') return 'aluno_final';
      if (user.email === 'aluno.inicial@pap.local') return 'aluno';

      return 'aluno';
    }

    const role = profile.role;
    return role;
  } catch (e) {
    console.error('Erro ao obter role:', e);
    return 'aluno_inicial';
  }
}

async function initAuthUI() {
  const tipoEl = document.getElementById('login-tipo');
  const senhaEl = document.getElementById('login-senha');
  const loginBtn = document.getElementById('login-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const roleBadge = document.getElementById('role-badge');
  const emailBadge = document.getElementById('email-badge');

  initAuthUI.refresh = async (skipRerender = false) => {
    console.log('🔄 refresh: Iniciando...', { skipRerender });
    const session = await auth.getSession();
    state.user = session?.user || null;
    state.role = await getRole(state.user);

    // Apenas admin/professor podem ver notas
    state.canSeeGrades = state.role === 'admin' || state.role === 'professor';
    console.log('👤 refresh: Role definido:', state.role);

    // Obter email do utilizador
    let userEmail = null;
    if (state.user) {
      userEmail = state.user.email;
      console.log('📧 Email do utilizador:', userEmail);
    }

    if (state.user) {
      if (loginBtn && senhaEl && tipoEl) { loginBtn.style.display = 'none'; senhaEl.style.display = 'none'; tipoEl.style.display = 'none'; }
      if (logoutBtn) logoutBtn.style.display = '';
      if (roleBadge) {
        const roleText = {
          'admin': 'Admin',
          'professor': 'Professor/a',
          'aluno': 'Aluno',
          'aluno_inicial': 'Aluno',
          'aluno_final': 'Aluno'
        }[state.role] || 'Utilizador';
        roleBadge.style.display = '';
        roleBadge.textContent = roleText;
      }
      if (emailBadge) {
        emailBadge.style.display = '';
        emailBadge.textContent = userEmail || '';
      }
    } else {
      if (loginBtn && senhaEl && tipoEl) { loginBtn.style.display = ''; senhaEl.style.display = ''; tipoEl.style.display = ''; }
      if (logoutBtn) logoutBtn.style.display = 'none';
      if (roleBadge) roleBadge.style.display = 'none';
      if (emailBadge) emailBadge.style.display = 'none';
    }
    // Redirecionar se o papel não puder aceder à rota atual
    const current = location.hash.replace('#', '') || '/';
    const base = current.split('?')[0];
    if (['aluno', 'aluno_inicial'].includes(state.role) && base === '/paps') {
      location.hash = '/fcts';
      return;
    }
    // Apenas professor e admin podem criar projetos
    const canCreate = ['professor', 'admin'].includes(state.role);
    if (!canCreate && (base === '/criar-pap' || base === '/criar-fct')) {
      location.hash = '/';
      return;
    }
    // Recarregar dados e UI apenas se não for skip
    if (!skipRerender) {
      await refreshProjectsAndRerender();
    }
  };

  loginBtn?.addEventListener('click', async () => {
    const tipo = tipoEl.value;
    const senha = senhaEl.value;
    try {
      await auth.signIn(tipo, senha);
      await initAuthUI.refresh();
    } catch (error) {
      console.error('Erro no login:', error);
      alert('Credenciais inválidas');
    }
  });

  logoutBtn?.addEventListener('click', async () => {
    try {
      // Limpar estado antes de fazer logout
      state.user = null;
      state.role = null;
      state.projects = [];
      state.filters = { ano: 'todos', tipo: 'todos', area: 'todas', q: '' };

      // Fazer logout do Supabase
      await auth.signOut();

      // Limpar storage
      localStorage.clear();
      sessionStorage.clear();

      // Redirecionar para login
      window.location.replace('./login.html');
    } catch (error) {
      console.error('Erro no logout:', error);
      // Mesmo com erro, redirecionar para login
      localStorage.clear();
      sessionStorage.clear();
      window.location.replace('./login.html');
    }
  });

  // Escutar mudanças de autenticação
  auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_OUT' || !session) {
      // Limpar estado completamente ao fazer logout
      state.user = null;
      state.role = null;
      state.projects = [];
      state.filters = { ano: 'todos', tipo: 'todos', area: 'todas', q: '' };
      localStorage.clear();
      sessionStorage.clear();

      // Redirecionar para login se não estiver já lá
      if (!window.location.pathname.includes('login.html')) {
        window.location.replace('./login.html');
      }
    } else if (event === 'SIGNED_IN') {
      await initAuthUI.refresh();
    }
  });

  // Na inicialização, não re-renderizar ainda (será feito depois de carregar projetos)
  console.log('🔄 initAuthUI: Chamando refresh(skipRerender=true)...');
  await initAuthUI.refresh(true);
  console.log('✅ initAuthUI: refresh concluído');
}




async function refreshProjectsAndRerender() {
  try {
    console.log('🔄 Atualizando projetos e re-renderizando...');
    await loadProjects();
    console.log('✅ Projetos atualizados:', state.projects.length);
  } catch (e) {
    console.error('❌ Erro a atualizar projetos', e);
  }
  router();

  // Se estiver na home, forçar re-renderização para atualizar projetos em destaque
  const currentHash = location.hash || '#/';
  if (currentHash === '#/' || currentHash === '#') {
    const container = document.getElementById('app');
    if (container) {
      console.log('🔄 Forçando atualização da home com novos projetos...');
      renderHome(container);
    }
  }
}

function router() {
  try {
    const path = location.hash.replace('#', '') || '/';
    const [basePath, query] = path.split('?');
    const app = document.getElementById('app');

    if (!app) {
      console.error('❌ Router: Elemento #app não encontrado!');
      console.error('❌ Tentando novamente em 100ms...');
      setTimeout(router, 100);
      return;
    }

    const render = routes[basePath] || renderNotFound;
    console.log('🔄 Navegando para:', basePath);
    console.log('📊 Estado antes de renderizar:', {
      projetos: state.projects?.length || 0,
      role: state.role,
      projetos: state.projects?.slice(0, 3).map(p => ({ id: p.id, tipo: p.tipo, titulo: p.titulo })) || []
    });

    app.innerHTML = '';

    try {
      render(app, new URLSearchParams(query));
      console.log('✅ Router: Página renderizada');

      // Verificar se realmente renderizou algo
      setTimeout(() => {
        if (app.innerHTML.trim() === '') {
          console.error('❌ Router: Página renderizada mas está vazia!');
          console.error('❌ Forçando renderização de fallback...');
          app.innerHTML = `
            <div class="alert alert-warning">
              <h4>Erro ao carregar conteúdo</h4>
              <p>Por favor, verifique a consola do navegador (F12) para mais detalhes.</p>
              <p>Se o problema persistir, execute o script SQL: FIX-VISUALIZACAO-ADMIN-ALUNO.sql</p>
            </div>
          `;
        }
      }, 100);
    } catch (renderError) {
      console.error('❌ Erro na função de renderização:', renderError);
      console.error('❌ Stack:', renderError.stack);
      app.innerHTML = `
        <div class="alert alert-danger">
          <h4>Erro ao renderizar página</h4>
          <p>Erro: ${renderError.message}</p>
          <p>Verifique a consola do navegador (F12) para mais detalhes.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('❌ Router: Erro ao renderizar:', error);
    console.error('❌ Stack:', error.stack);

    // Fallback: tentar renderizar algo mesmo com erro
    const app = document.getElementById('app');
    if (app) {
      app.innerHTML = `
        <div class="alert alert-danger">
          <h4>Erro crítico</h4>
          <p>Erro: ${error.message}</p>
          <p>Verifique a consola do navegador (F12) para mais detalhes.</p>
        </div>
      `;
    }
  }
}

function renderHome(container) {
  console.log('🏠 Renderizando página inicial...');
  console.log('📊 Estado atual:', {
    projetos: state.projects?.length || 0,
    role: state.role,
    projetosDetalhes: state.projects?.slice(0, 3) || [] // Mostrar apenas primeiros 3 para não poluir o log
  });

  // Se não há container, tentar encontrar
  if (!container) {
    console.error('❌ Container não encontrado para renderizar home');
    console.error('❌ Tentando encontrar elemento #app...');
    const appEl = document.getElementById('app');
    if (appEl) {
      console.log('✅ Elemento #app encontrado, usando ele...');
      container = appEl;
    } else {
      console.error('❌ Elemento #app também não encontrado!');
      return;
    }
  }

  console.log('✅ Container encontrado:', container);

  const welcomeMessage = state.role === 'admin'
    ? 'Bem-vindo, Administrador! Gerencie projetos e utilizadores.'
    : state.role === 'professor'
      ? 'Bem-vindo, Professor! Gerencie PAPs e FCTs.'
      : state.role === 'aluno'
        ? 'Bem-vindo! Consulte os projetos disponíveis.'
        : 'Consulte ideias, relatórios e resultados de anos anteriores.';

  try {
    const featuredContent = homeFeatured();

    container.innerHTML = `
      <section class="hero mb-5">
        <div class="hero-card shadow-sm border-0 rounded-4 py-5 px-4 mb-4 text-center">
          <h1 class="display-4 fw-bold mb-3">Repositório de PAP's e FCT's</h1>
          <p class="lead text-muted mb-4 mx-auto" style="max-width: 700px;">${welcomeMessage}</p>
          <div class="d-flex gap-3 justify-content-center flex-wrap">
            ${!['aluno', 'aluno_inicial'].includes(state.role) ? '<a class="btn btn-lg btn-primary px-4 rounded-pill" href="#/paps">Explorar PAP\'s</a>' : ''}
            <a class="btn btn-lg btn-info text-white px-4 rounded-pill" href="#/fcts">Explorar FCT\'s</a>
            ${(state.role === 'admin' || state.role === 'professor') ? '<a class="btn btn-lg btn-secondary text-white px-4 rounded-pill" href="#/docs">Documentos</a>' : ''}
            ${state.role === 'admin' ? '<a class="btn btn-lg btn-primary px-4 rounded-pill" href="#/utilizadores">Utilizadores</a>' : ''}
          </div>
        </div>
        <div class="featured-section">
          ${featuredContent}
        </div>
      </section>
    `;

    console.log('✅ Página inicial renderizada');
    console.log('✅ Conteúdo HTML inserido:', container.innerHTML.length, 'caracteres');

    // Verificar se realmente foi inserido
    if (container.innerHTML.trim() === '') {
      console.error('❌ ERRO CRÍTICO: HTML não foi inserido!');
      container.innerHTML = `
        <div class="alert alert-danger">
          <h4>Erro ao renderizar página inicial</h4>
          <p>O conteúdo não foi inserido. Verifique a consola para mais detalhes.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('❌ Erro ao renderizar home:', error);
    console.error('❌ Stack:', error.stack);
    container.innerHTML = `
      <div class="alert alert-danger">
        <h4>Erro ao renderizar página inicial</h4>
        <p>Erro: ${error.message}</p>
        <p>Verifique a consola do navegador (F12) para mais detalhes.</p>
      </div>
    `;
  }
}

function homeFeatured() {
  console.log('⭐ Gerando projetos em destaque...');
  console.log('📊 Projetos disponíveis:', state.projects?.length || 0);
  console.log('👤 Role atual:', state.role);

  // Se não há projetos carregados ainda, mostrar mensagem
  if (!state.projects || state.projects.length === 0) {
    console.warn('⚠️ Nenhum projeto carregado ainda, mostrando mensagem de carregamento...');
    return `
      <div class="row g-4">
        <div class="col-12">
          <div class="card">
            <div class="card-body text-center py-5">
              <div class="spinner-border text-primary mb-3" role="status">
                <span class="visually-hidden">A carregar...</span>
              </div>
              <h3 class="text-muted mb-3">A carregar projetos...</h3>
              <p class="text-muted">Por favor, aguarde enquanto os projetos são carregados.</p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Filtrar projetos baseado no role
  let projetosDisponiveis = state.projects;

  if (['aluno', 'aluno_inicial'].includes(state.role)) {
    projetosDisponiveis = state.projects.filter(p => p.tipo === 'FCT');
  } else if (state.role === 'aluno_final') {
    projetosDisponiveis = state.projects.filter(p => p.tipo === 'PAP' || p.tipo === 'FCT');
  }

  // Obter projetos recentes (últimos 6 de cada tipo, já vêm ordenados da BD)
  const paps = ['aluno', 'aluno_inicial'].includes(state.role) ? [] : projetosDisponiveis
    .filter(p => p.tipo === 'PAP')
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, 6);

  const fcts = projetosDisponiveis
    .filter(p => p.tipo === 'FCT')
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, 6);

  console.log('📋 PAPs em destaque:', paps.length);
  console.log('📋 FCTs em destaque:', fcts.length);

  const featuredCard = (p) => `
    <div class="col-12 col-md-6 col-lg-4">
      <div class="card project-card shadow-sm">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <span class="badge bg-light text-dark border">${p.tipo}</span>
          </div>
          <h5 class="project-title">${p.titulo || 'Sem título'}</h5>
          
          <div class="project-meta">
            <div class="text-muted mb-2">
              <strong>${p.aluno || 'Anónimo'}</strong> • ${p.ano || 'N/A'}
            </div>
            <span class="badge bg-secondary opacity-75">${p.area || 'Geral'}</span>
          </div>

          <p class="project-description text-muted small">${p.descricao ? p.descricao : 'Clique em detalhes para saber mais sobre este projeto.'}</p>
          
          <div class="d-flex gap-2">
            <a class="btn btn-sm btn-outline-secondary w-100" href="#/projeto?id=${encodeURIComponent(p.id)}">Ver Detalhes</a>
            ${p.relatorioUrl ? `<a class="btn btn-sm btn-primary" href="${p.relatorioUrl}" target="_blank" rel="noopener">Relatório</a>` : ''}
          </div>
        </div>
      </div>
    </div>
  `;
  if (['aluno', 'aluno_inicial'].includes(state.role)) {
    if (fcts.length === 0) {
      return `
        <div class="row g-4">
          <div class="col-12">
            <div class="card">
              <div class="card-body text-center py-5">
                <h3 class="text-muted mb-3">FCTs Recentes</h3>
                <p class="text-muted">Ainda não há FCTs disponíveis.</p>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="row g-4">
        <div class="col-12">
          <div class="card">
            <div class="card-body">
              <h3 class="mb-3">FCTs Recentes</h3>
              <div class="row g-3">
                ${fcts.map(featuredCard).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Para admin, professor e aluno final - mostrar PAPs e FCTs
  return `
    <div class="row g-4">
      <div class="col-12">
        <div class="card">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h3 class="m-0">PAPs Recentes</h3>
              <a class="btn btn-primary" href="#/paps">Ver todas</a>
            </div>
            ${paps.length === 0 ? `
              <div class="text-center py-4">
                <p class="text-muted mb-3">Ainda não há PAPs disponíveis.</p>
                ${(state.role === 'admin' || state.role === 'professor' || state.role === 'aluno') ? '<a class="btn btn-primary" href="#/paps">Criar PAP</a>' : ''}
              </div>
            ` : `
              <div class="row g-3">
                ${paps.map(featuredCard).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
      <div class="col-12">
        <div class="card">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h3 class="m-0">FCTs Recentes</h3>
              <a class="btn btn-info text-white" href="#/fcts">Ver todas</a>
            </div>
            ${fcts.length === 0 ? `
              <div class="text-center py-4">
                <p class="text-muted mb-3">Ainda não há FCTs disponíveis.</p>
                ${(state.role === 'admin' || state.role === 'professor' || state.role === 'aluno') ? '<a class="btn btn-info text-white" href="#/fcts">Criar FCT</a>' : ''}
              </div>
            ` : `
              <div class="row g-3">
                ${fcts.map(featuredCard).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

async function renderCatalogBase(container, filterTipo, withCreate = false) {
  const role = state.role || null;
  const canCreate = withCreate && (role === 'admin' || role === 'professor' || role === 'aluno_final');

  const createForm = canCreate ? `
    <div class="mb-4">
      <button class="btn btn-primary d-flex align-items-center gap-2" type="button" data-bs-toggle="collapse" data-bs-target="#collapseCreateForm">
        <span class="fs-4">+</span> Adicionar Novo ${filterTipo}
      </button>
      <div class="collapse mt-3" id="collapseCreateForm">
        <div class="card card-body shadow-sm border-0 bg-light">
          <h5 class="fw-bold mb-3">Novo ${filterTipo}</h5>
          <form id="form-create-${filterTipo}" class="row g-3">
            <div class="col-12">
              <input required class="form-control" name="titulo" placeholder="Título do Projeto" />
            </div>
            <div class="col-md-6">
              <input required class="form-control" name="aluno" placeholder="Nome do aluno" />
            </div>
            <div class="col-md-6">
              <select required class="form-select" name="ano">${anoLetivoOptions()}</select>
            </div>
            <div class="col-md-6">
              <select required class="form-select" name="trienio">${trienioOptions()}</select>
            </div>
            <div class="col-md-6">
              <select required class="form-select" name="aluno_curso">${cursoOptions()}</select>
            </div>
            <div class="col-md-6">
              <input class="form-control" name="turma" placeholder="Turma" />
            </div>
            <div class="col-md-6">
              <select required class="form-select" name="area">${areaOptions()}</select>
            </div>
            <div class="col-12">
              <textarea class="form-control" name="descricao" rows="3" placeholder="Descrição do projeto"></textarea>
            </div>
            <div class="col-md-6">
              <input class="form-control" type="file" name="relatorio_file" accept=".pdf,.doc,.docx,.ppt,.pptx" />
              <div class="form-text">Upload do relatório (opcional)</div>
            </div>
            <div class="col-md-6 d-flex align-items-end">
              ${(state.role === 'admin' || state.role === 'professor') ? `
              <div class="input-group">
                <span class="input-group-text">Nota</span>
                <input class="form-control" name="nota" type="number" min="0" max="20" placeholder="0-20" />
              </div>
              ` : ''}
              <button class="btn btn-primary w-100 py-2 ms-2" type="submit">Guardar ${filterTipo}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  ` : '';

  const controls = `
    <div class="filters-wrapper mb-4">
      <div class="row g-2">
        <div class="col-12 col-md-6">
          <input class="form-control form-control-lg" type="search" placeholder="Pesquisar por título ou aluno..." value="${state.filters.q}" data-filter="q" />
        </div>
        <div class="col-6 col-md-3">
          <select class="form-select form-select-lg" data-filter="ano">
            ${['todos', ...years()].map(a => `<option value="${a}" ${a === state.filters.ano ? 'selected' : ''}>Ano: ${a === 'todos' ? 'todos' : a}</option>`).join('')}
          </select>
        </div>
        <div class="col-6 col-md-3">
          <select class="form-select form-select-lg" data-filter="area">
            ${['todas', ...areas()].map(a => `<option value="${a}" ${a === state.filters.area ? 'selected' : ''}>${a === 'todas' ? 'Área: todas' : a}</option>`).join('')}
          </select>
        </div>
        <div class="col-6 col-md-3">
          <select class="form-select" data-filter="trienio">
            ${['todos', ...trieniosFromProjects(filterTipo)].map(t => `<option value="${t}" ${t === state.filters.trienio ? 'selected' : ''}>Triénio: ${t === 'todos' ? 'todos' : t}</option>`).join('')}
          </select>
        </div>
        <div class="col-6 col-md-3">
          <select class="form-select" data-filter="curso">
            ${['todos', ...cursosFromProjects(filterTipo)].map(c => `<option value="${c}" ${c === state.filters.curso ? 'selected' : ''}>Curso: ${c === 'todos' ? 'todos' : c}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>
  `;

  const listContainer = document.createElement('div');
  listContainer.className = 'row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4';
  container.innerHTML = createForm + controls;
  container.appendChild(listContainer);

  container.querySelectorAll('[data-filter]').forEach(el => {
    el.addEventListener('input', async () => {
      state.filters[el.getAttribute('data-filter')] = el.value;
      await renderList(listContainer, filterTipo);
    });
  });

  if (canCreate) {
    const form = container.querySelector(`#form-create-${filterTipo}`);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'A guardar...';

      try {
        const fd = new FormData(form);
        const relatorioFile = fd.get('relatorio_file');
        let relatorioUrl = null;

        if (relatorioFile && relatorioFile.size > 0) {
          const fileName = `${Date.now()}_${relatorioFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          await db.uploadFile(relatorioFile, fileName);
          relatorioUrl = await db.getFileUrl(fileName);
        }

        const projectData = {
          titulo: fd.get('titulo'),
          tipo: filterTipo,
          trienio: fd.get('trienio') || null,
          turma: fd.get('turma') || null,
          aluno: fd.get('aluno'),
          aluno_curso: fd.get('aluno_curso'),
          aluno_ano_letivo: fd.get('ano'), // Mapear 'ano' para aluno_ano_letivo
          area: fd.get('area'),
          descricao: fd.get('descricao'),
          relatorio_url: relatorioUrl,
          nota: fd.get('nota') || null
        };

        await db.createProject(projectData);
        alert('Sucesso! O projeto foi adicionado.');
        const collapseEl = container.querySelector('#collapseCreateForm');
        if (window.bootstrap && bootstrap.Collapse) {
          const bsCollapse = bootstrap.Collapse.getInstance(collapseEl) || new bootstrap.Collapse(collapseEl);
          bsCollapse.hide();
        } else {
          collapseEl.classList.remove('show');
        }
        form.reset();
        await refreshProjectsAndRerender();
      } catch (err) {
        console.error(err);
        alert('Erro ao criar projeto');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

  await renderList(listContainer, filterTipo);
}

async function renderList(listEl, filterTipo) {
  const q = state.filters.q.toLowerCase().trim();

  const filtered = state.projects.filter(p => {
    if (filterTipo && p.tipo !== filterTipo) return false;
    if (state.filters.ano !== 'todos' && String(p.aluno_ano_letivo || p.ano) !== String(state.filters.ano)) return false;
    if (state.filters.area !== 'todas' && p.area !== state.filters.area) return false;
    if (state.filters.trienio !== 'todos' && (p.trienio || '') !== state.filters.trienio) return false;
    if (state.filters.curso !== 'todos' && (p.aluno_curso || '') !== state.filters.curso) return false;
    if (q && !(p.titulo.toLowerCase().includes(q) || (p.aluno && p.aluno.toLowerCase().includes(q)))) return false;
    return true;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="col-12">
        <div class="card">
          <div class="card-body text-center py-5">
            <h5 class="text-muted mb-3">Nenhum ${filterTipo} encontrado</h5>
            <p class="text-muted">${Object.values(state.filters).some(v => v !== 'todos' && v !== 'todas' && v !== '') ? 'Tente ajustar os filtros de pesquisa.' : 'Ainda não há projetos disponíveis.'}</p>
            ${(state.role === 'admin' || state.role === 'professor') ? `<a class="btn btn-primary" href="#/${filterTipo === 'PAP' ? 'paps' : 'fcts'}">Adicionar ${filterTipo}</a>` : ''}
          </div>
        </div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered.map(p => `
    <div class="col">
      <div class="card project-card">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <span class="badge bg-light text-dark border">${p.tipo}</span>
          </div>
          <h5 class="project-title">${p.titulo}</h5>
          
          <div class="project-meta">
            <div class="d-flex align-items-center gap-2 mb-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16">
                <path d="M3 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1H3zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>
              </svg>
              <span>${p.aluno}</span>
            </div>
            <div class="d-flex align-items-center gap-2 mb-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16">
                <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5zM1 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4H1z"/>
              </svg>
              <span>Ano: ${p.aluno_ano_letivo || p.ano} ${p.trienio ? `(${p.trienio})` : ''}</span>
            </div>
            ${p.turma || p.aluno_curso ? `
            <div class="text-muted small mb-2">
              ${p.aluno_curso ? `<span>Curso: ${p.aluno_curso}</span>` : ''}
              ${p.turma ? `<span class="ms-2">Turma: ${p.turma}</span>` : ''}
            </div>
            ` : ''}
            <div class="d-flex align-items-center gap-2">
              <span class="badge bg-secondary opacity-75">${p.area}</span>
            </div>
          </div >

          <p class="project-description">${p.descricao || 'Sem descrição disponível.'}</p>
          
          <div class="d-flex gap-2">
            <a class="btn btn-sm btn-outline-secondary flex-grow-1" href="#/projeto?id=${encodeURIComponent(p.id)}">Detalhes</a>
            ${p.relatorioUrl ? `<a class="btn btn-sm btn-primary" href="${p.relatorioUrl}" target="_blank" rel="noopener">Relatório</a>` : ''}
          </div>
        </div >
      </div >
    </div >
  `).join('');

  // Usar event delegation para garantir que os eventos funcionam mesmo após re-renderização
  // Os handlers de Edição e Eliminação foram movidos para renderProjectDetail
}

async function renderCatalogPAP(container) {
  // Restrição: aluno_inicial não pode aceder
  if (state.role === 'aluno_inicial') { location.hash = '/fcts'; return; }
  state.filters = { ...state.filters, q: '', ano: 'todos', area: 'todas', trienio: 'todos', curso: 'todos' };
  container.innerHTML = `<h2 class="mb-4 fw-bold">Catálogo de PAPs</h2>`;
  await renderCatalogBase(container, 'PAP', false);
}

async function renderCatalogFCT(container) {
  state.filters = { ...state.filters, q: '', ano: 'todos', area: 'todas', trienio: 'todos', curso: 'todos' };
  container.innerHTML = `<h2 class="mb-4 fw-bold">Catálogo de FCTs</h2>`;
  await renderCatalogBase(container, 'FCT', false);
}

function renderAdmin(container) {
  const papForm = `
  < div class="card" >
    <div class="card-body">
      <h3 class="mb-3">Adicionar PAP</h3>
      <form id="form-pap" class="vstack gap-2">
        <input required class="form-control" name="titulo" placeholder="Título" />
        <div class="row g-2">
          <div class="col-12 col-md-4"><select required class="form-select" name="ano">${anoLetivoOptions()}</select></div>
          <div class="col-12 col-md-4"><select required class="form-select" name="trienio">${trienioOptions()}</select></div>
          <div class="col-12 col-md-4"><select required class="form-select" name="area">${areaOptions()}</select></div>
        </div>
        <div class="row g-2">
          <div class="col-12 col-md-6"><input required class="form-control" name="aluno" placeholder="Nome do aluno" /></div>
          <div class="col-12 col-md-6"><input class="form-control" name="aluno_email" placeholder="Email do aluno" /></div>
        </div>
        <div class="row g-2">
          <div class="col-12 col-md-8"><select required class="form-select" name="aluno_curso">${cursoOptions()}</select></div>
          <div class="col-12 col-md-4"><input class="form-control" name="turma" placeholder="Turma" /></div>
        </div>
        <textarea class="form-control" name="descricao" placeholder="Descrição"></textarea>
        <div class="row g-2">
          <div class="col-12 col-md-6"><input class="form-control" name="relatorio_url" placeholder="URL do relatório (opcional)" /></div>
          <div class="col-12 col-md-6"><input class="form-control" type="file" name="relatorio_file" accept=".pdf,.doc,.docx,.ppt,.pptx" /></div>
        </div>
        <input class="form-control" name="nota" type="number" min="0" max="20" step="1" placeholder="Nota (0-20)" />
        <button class="btn btn-primary" type="submit">Guardar PAP</button>
      </form>
    </div>
    </div > `;

  const fctForm = `
  < div class="card" >
    <div class="card-body">
      <h3 class="mb-3">Adicionar FCT</h3>
      <form id="form-fct" class="vstack gap-2">
        <input required class="form-control" name="titulo" placeholder="Título" />
        <div class="row g-2">
          <div class="col-12 col-md-4"><select required class="form-select" name="ano">${anoLetivoOptions()}</select></div>
          <div class="col-12 col-md-4"><select required class="form-select" name="trienio">${trienioOptions()}</select></div>
          <div class="col-12 col-md-4"><select required class="form-select" name="area">${areaOptions()}</select></div>
        </div>
        <div class="row g-2">
          <div class="col-12 col-md-6"><input required class="form-control" name="aluno" placeholder="Nome do aluno" /></div>
          <div class="col-12 col-md-6"><input class="form-control" name="aluno_email" placeholder="Email do aluno" /></div>
        </div>
        <div class="row g-2">
          <div class="col-12 col-md-8"><select required class="form-select" name="aluno_curso">${cursoOptions()}</select></div>
          <div class="col-12 col-md-4"><input class="form-control" name="turma" placeholder="Turma" /></div>
        </div>
        <textarea class="form-control" name="descricao" placeholder="Descrição"></textarea>
        <div class="row g-2">
          <div class="col-12 col-md-6"><input class="form-control" name="relatorio_url" placeholder="URL do relatório (opcional)" /></div>
          <div class="col-12 col-md-6"><input class="form-control" type="file" name="relatorio_file" accept=".pdf,.doc,.docx,.ppt,.pptx" /></div>
        </div>
        <input class="form-control" name="nota" type="number" min="0" max="20" step="1" placeholder="Nota (0-20)" />
        <button class="btn btn-info text-white" type="submit">Guardar FCT</button>
      </form>
    </div>
    </div > `;

  container.innerHTML = `
  < div class="admin-panel" >
      <ul class="nav nav-tabs mb-4" id="adminTabs" role="tablist">
        <li class="nav-link active" id="projs-tab" data-bs-toggle="tab" data-bs-target="#projs" type="button">Projetos</li>
        <li class="nav-link" id="meta-tab" data-bs-toggle="tab" data-bs-target="#meta" type="button">Metadados</li>
      </ul>
      
      <div class="tab-content">
        <div class="tab-pane fade show active" id="projs">
          <div class="row g-4">
            <div class="col-12 col-lg-6">${papForm}</div>
            <div class="col-12 col-lg-6">${fctForm}</div>
            <div class="col-12">
              <div id="admin-tables" class="row g-4"></div>
            </div>
          </div>
        </div>
        
        <div class="tab-pane fade" id="meta">
          <div class="row g-4" id="metadata-panel">
            <!-- Renderizado dinamicamente -->
          </div>
        </div>
      </div>
    </div > `;

  const loadAdminMetadata = () => {
    const metaWrap = container.querySelector('#metadata-panel');
    if (!metaWrap) return;

    const sections = [
      { key: 'cursos', label: 'Cursos' },
      { key: 'trienios', label: 'Triénios' },
      { key: 'areas', label: 'Áreas' },
      { key: 'anosLetivos', label: 'Anos Letivos' }
    ];

    metaWrap.innerHTML = sections.map(s => `
  < div class="col-12 col-md-6" >
    <div class="card h-100">
      <div class="card-body">
        <h5 class="fw-bold mb-3">${s.label}</h5>
        <div class="list-group list-group-flush mb-3" style="max-height: 200px; overflow-y: auto;">
          ${state.metadata[s.key].map((val, idx) => `
                <div class="list-group-item d-flex justify-content-between align-items-center">
                  <span>${val}</span>
                  <button class="btn btn-sm text-danger p-0" data-del-meta="${s.key}" data-idx="${idx}">&times;</button>
                </div>
              `).join('')}
        </div>
        <div class="input-group">
          <input type="text" class="form-control" id="add-${s.key}" placeholder="Adicionar...">
            <button class="btn btn-outline-primary" data-add-meta="${s.key}">+</button>
        </div>
      </div>
    </div>
      </div >
  `).join('');

    metaWrap.querySelectorAll('[data-add-meta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-add-meta');
        const input = metaWrap.querySelector(`#add - ${key} `);
        const val = input.value.trim();
        if (val) {
          state.metadata[key].push(val);
          saveMetadata();
          loadAdminMetadata();
        }
      });
    });

    metaWrap.querySelectorAll('[data-del-meta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-del-meta');
        const idx = btn.getAttribute('data-idx');
        state.metadata[key].splice(idx, 1);
        saveMetadata();
        loadAdminMetadata();
      });
    });
  };

  loadAdminMetadata();

  const formPap = container.querySelector('#form-pap');
  formPap.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = formPap.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'A criar...';

    try {
      const fd = new FormData(formPap);

      // Processar upload de ficheiro se existir
      let relatorioUrl = fd.get('relatorio_url') || null;
      const relatorioFile = fd.get('relatorio_file');

      if (relatorioFile && relatorioFile.size > 0) {
        console.log('📤 Processando upload de ficheiro PAP...');
        try {
          const fileName = `${Date.now()}_${relatorioFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')} `;
          await db.uploadFile(relatorioFile, fileName);
          const url = await db.getFileUrl(fileName);
          relatorioUrl = url;
          console.log('✅ Ficheiro enviado com sucesso:', url);
        } catch (uploadError) {
          console.error('❌ Erro no upload:', uploadError);
          alert('Erro ao fazer upload do relatório: ' + (uploadError.message || 'Erro desconhecido'));
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
          return;
        }
      }

      const projectData = {
        titulo: fd.get('titulo') || '',
        tipo: 'PAP',
        ano: String(fd.get('ano') || ''),
        trienio: fd.get('trienio') || null,
        turma: fd.get('turma') || null,
        aluno: fd.get('aluno') || '',
        aluno_email: fd.get('aluno_email') || null,
        aluno_curso: fd.get('aluno_curso') || null,
        aluno_ano_letivo: String(fd.get('ano') || ''),
        area: fd.get('area') || null,
        descricao: fd.get('descricao') || null,
        relatorio_url: relatorioUrl,
        nota: fd.get('nota') || null
      };

      await db.createProject(projectData);
      formPap.reset();
      alert('PAP criada com sucesso!');
      await refreshProjectsAndRerender();
      loadAdminTables();
    } catch (error) {
      console.error('❌ Erro ao criar PAP:', error);
      alert('Erro ao criar PAP: ' + (error.message || 'Erro desconhecido'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  const formFct = container.querySelector('#form-fct');
  formFct.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = formFct.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'A criar...';

    try {
      const fd = new FormData(formFct);

      // Processar upload de ficheiro se existir
      let relatorioUrl = fd.get('relatorio_url') || null;
      const relatorioFile = fd.get('relatorio_file');

      if (relatorioFile && relatorioFile.size > 0) {
        console.log('📤 Processando upload de ficheiro FCT...');
        try {
          const fileName = `${Date.now()}_${relatorioFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')} `;
          await db.uploadFile(relatorioFile, fileName);
          const url = await db.getFileUrl(fileName);
          relatorioUrl = url;
          console.log('✅ Ficheiro enviado com sucesso:', url);
        } catch (uploadError) {
          console.error('❌ Erro no upload:', uploadError);
          alert('Erro ao fazer upload do relatório: ' + (uploadError.message || 'Erro desconhecido'));
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
          return;
        }
      }

      const projectData = {
        titulo: fd.get('titulo') || '',
        tipo: 'FCT',
        ano: String(fd.get('ano') || ''),
        trienio: fd.get('trienio') || null,
        turma: fd.get('turma') || null,
        aluno: fd.get('aluno') || '',
        aluno_email: fd.get('aluno_email') || null,
        aluno_curso: fd.get('aluno_curso') || null,
        aluno_ano_letivo: String(fd.get('ano') || ''),
        area: fd.get('area') || null,
        descricao: fd.get('descricao') || null,
        relatorio_url: relatorioUrl,
        nota: fd.get('nota') || null
      };

      await db.createProject(projectData);
      formFct.reset();
      alert('FCT criada com sucesso!');
      await refreshProjectsAndRerender();
      loadAdminTables();
    } catch (error) {
      console.error('❌ Erro ao criar FCT:', error);
      alert('Erro ao criar FCT: ' + (error.message || 'Erro desconhecido'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  container.querySelector('#refresh-admin').addEventListener('click', loadAdminTables);
  loadAdminTables();

  async function loadAdminTables() {
    const wrap = container.querySelector('#admin-tables');
    try {
      const allProjects = await db.getProjects();
      const paps = allProjects.filter(p => p.tipo === 'PAP');
      const fcts = allProjects.filter(p => p.tipo === 'FCT');

      const table = (rows, tipo) => `
  < div class="col-12 col-lg-6" >
    <div class="table-responsive">
      <table class="table table-sm align-middle">
        <thead>
          <tr><th>ID</th><th>Título</th><th>Triénio</th><th>Turma</th><th>Curso</th><th>Aluno</th><th></th></tr>
        </thead>
        <tbody>
          ${rows.map(r => `
                  <tr>
                    <td>${r.id}</td>
                    <td>${r.titulo}</td>
                    <td>${r.trienio || 'N/A'}</td>
                    <td>${r.turma || 'N/A'}</td>
                    <td>${r.aluno_curso || 'N/A'}</td>
                    <td>${r.aluno}</td>
                    <td class="text-end">
                      <button class="btn btn-sm btn-outline-danger" data-del="${r.id}">Eliminar</button>
                    </td>
                  </tr>
                `).join('')}
        </tbody>
      </table>
    </div>
        </div > `;
      wrap.innerHTML = table(paps, 'PAP') + table(fcts, 'FCT');
      wrap.querySelectorAll('[data-del]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();

          const id = btn.getAttribute('data-del');
          console.log('🗑️ Botão eliminar clicado (admin tables), ID:', id);

          // Desabilitar botão
          btn.disabled = true;
          const originalText = btn.textContent;
          btn.textContent = 'A eliminar...';

          try {
            // Eliminar diretamente da base de dados
            await db.deleteProject(id);
            console.log('✅ Projeto eliminado com sucesso da BD');

            // Remover do state local
            state.projects = state.projects.filter(p => String(p.id) !== String(id));

            // Recarregar
            await refreshProjectsAndRerender();
            loadAdminTables();
          } catch (error) {
            console.error('❌ Erro ao eliminar projeto:', error);
            alert('Erro ao eliminar projeto: ' + (error.message || 'Erro desconhecido'));

            // Reabilitar botão
            btn.disabled = false;
            btn.textContent = originalText;
          }
        });
      });
    } catch (error) {
      console.error('Erro ao carregar tabelas admin:', error);
      wrap.innerHTML = '<div class="col-12"><div class="alert alert-danger">Erro ao carregar dados</div></div>';
    }
  }
}

function yearOptions() {
  const years = state.metadata.anosLetivos;
  return years.map(y => `<option value="${y}">${y}</option>`).join('');
}
function anoLetivoOptions() {
  const items = state.metadata.anosLetivos;
  return items.map(a => `<option value="${a}">${a}</option>`).join('');
}
function trienioOptions() {
  const items = state.metadata.trienios;
  return items.map(t => `<option value="${t}">${t}</option>`).join('');
}
function cursoOptions() {
  const cursos = state.metadata.cursos;
  return cursos.map(c => `<option value="${c}">${c}</option>`).join('');
}
function areaOptions() {
  const areas = state.metadata.areas;
  return areas.map(a => `<option value="${a}">${a}</option>`).join('');
}

function renderProjectDetail(container, params) {
  const id = params.get('id');
  const p = state.projects.find(x => String(x.id) === String(id));
  if (!p) { renderNotFound(container); return; }
  container.innerHTML = `
  <div class="card">
    <div class="card-body">
      <div class="d-flex flex-wrap gap-2">
        <span class="badge text-bg-info">${p.tipo}</span>
        <span class="text-muted">${p.aluno}</span>
        <span class="badge text-bg-secondary">Ano Letivo: ${p.aluno_ano_letivo || p.ano || 'N/A'}</span>
        ${p.trienio ? `<span class="badge text-bg-secondary">Triénio: ${p.trienio}</span>` : ''}
        ${p.turma ? `<span class="badge text-bg-secondary">Turma: ${p.turma}</span>` : ''}
        ${p.aluno_curso ? `<span class="badge text-bg-secondary">Curso: ${p.aluno_curso}</span>` : ''}
        <span class="text-muted">${p.area}</span>
        ${(p.nota !== null && p.nota !== undefined && p.nota !== '') ? `<span class="badge text-bg-success">Nota: ${p.nota}</span>` : ''}
      </div>
      <h2 class="mt-2 mb-1">${p.titulo}</h2>
      <p class="text-muted mb-3">${p.descricao || p.ideia || ''}</p>
      <div class="d-flex gap-2 flex-wrap">
        <button id="back-btn" class="btn btn-outline-secondary">Voltar</button>
        ${p.relatorioUrl ? `<a class="btn btn-primary" href="${p.relatorioUrl}" target="_blank" rel="noopener">Abrir Relatório</a>` : ''}
        ${(state.role === 'admin' || state.role === 'professor') ? `
            <button id="edit-project-btn" class="btn btn-outline-primary">Editar</button>
            <button id="delete-project-btn" class="btn btn-outline-danger">Eliminar</button>
          ` : ''}
      </div>
    </div>
    </div>
  `;

  // Botão Voltar
  container.querySelector('#back-btn').addEventListener('click', () => {
    if (history.length > 1) { history.back(); return; }
    const fallback = p.tipo === 'PAP' ? '#/paps' : '#/fcts';
    location.hash = fallback;
  });

  // Botões de Gestão (apenas Admin/Professor)
  if (state.role === 'admin' || state.role === 'professor') {
    const editBtn = container.querySelector('#edit-project-btn');
    const deleteBtn = container.querySelector('#delete-project-btn');

    editBtn?.addEventListener('click', async () => {
      let turmasData = [];
      try {
        turmasData = await db.getTurmas(getTurmasAccessOpts());
      } catch (err) {
        console.error('Erro ao obter turmas:', err);
      }

      const modalHtml = `
      <div class="modal fade" id="editProjectModal" tabindex="-1">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Editar Projeto</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <form id="edit-project-form" class="row g-3">
                <div class="col-md-12">
                  <label class="form-label">Título do Projeto</label>
                  <input type="text" class="form-control" name="titulo" value="${p.titulo || ''}" required>
                </div>
                <div class="col-md-4">
                  <label class="form-label">Ano Letivo</label>
                  <select class="form-select sel-ano" name="ano">
                    <option value="">Nenhum</option>
                    ${state.metadata.anosLetivos.map(a => `<option value="${a}" ${(p.aluno_ano_letivo || p.ano) === a ? 'selected' : ''}>${a}</option>`).join('')}
                    ${(p.aluno_ano_letivo || p.ano) && !state.metadata.anosLetivos.includes((p.aluno_ano_letivo || p.ano)) ? `<option value="${p.aluno_ano_letivo || p.ano}" selected>${p.aluno_ano_letivo || p.ano}</option>` : ''}
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label">Triénio</label>
                  <select class="form-select" name="trienio">
                    <option value="">Nenhum</option>
                    ${state.metadata.trienios.map(t => `<option value="${t}" ${p.trienio === t ? 'selected' : ''}>${t}</option>`).join('')}
                    ${p.trienio && !state.metadata.trienios.includes(p.trienio) ? `<option value="${p.trienio}" selected>${p.trienio}</option>` : ''}
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label">Turma</label>
                  <select class="form-select sel-turma" name="turma">
                    <option value="">Nenhuma</option>
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label">Curso</label>
                  <select class="form-select" name="aluno_curso">
                    <option value="">Nenhum</option>
                    ${state.metadata.cursos.map(c => `<option value="${c}" ${p.aluno_curso === c ? 'selected' : ''}>${c}</option>`).join('')}
                    ${p.aluno_curso && !state.metadata.cursos.includes(p.aluno_curso) ? `<option value="${p.aluno_curso}" selected>${p.aluno_curso}</option>` : ''}
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label">Área</label>
                  <select class="form-select" name="area">
                    <option value="">Nenhuma</option>
                    ${state.metadata.areas.map(a => `<option value="${a}" ${p.area === a ? 'selected' : ''}>${a}</option>`).join('')}
                    ${p.area && !state.metadata.areas.includes(p.area) ? `<option value="${p.area}" selected>${p.area}</option>` : ''}
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label">Nota (0-20)</label>
                  <input type="number" class="form-control" name="nota" min="0" max="20" step="1" value="${p.nota !== null && p.nota !== undefined ? p.nota : ''}">
                </div>
                <div class="col-md-6">
                  <label class="form-label">URL do Relatório</label>
                  <input type="url" class="form-control" name="relatorio_url" value="${p.relatorio_url || ''}" placeholder="https://...">
                </div>
                <div class="col-12">
                  <label class="form-label">Descrição</label>
                  <textarea class="form-control" name="descricao" rows="4">${p.descricao || ''}</textarea>
                </div>
              </form>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
              <button type="button" class="btn btn-primary" id="save-project-btn">Guardar Alterações</button>
            </div>
          </div>
        </div>
      </div>
      `;

      const existingModal = document.getElementById('editProjectModal');
      if (existingModal) existingModal.remove();

      document.body.insertAdjacentHTML('beforeend', modalHtml);

      // Lógica de filtro dinâmico de turmas
      const selAno = document.querySelector('#editProjectModal .sel-ano');
      const selTurma = document.querySelector('#editProjectModal .sel-turma');

      const updateTurmas = () => {
        const ano = selAno.value;
        // Se houver ano selecionado, filtra. Senão, mostra todas.
        const turmasFiltradas = ano ? turmasData.filter(t => t.ano_letivo === ano) : turmasData;
        const nomesTurmas = [...new Set(turmasFiltradas.map(t => t.nome))].sort();
        
        let html = '<option value="">Nenhuma</option>';
        nomesTurmas.forEach(t => {
          html += `<option value="${t}" ${p.turma === t ? 'selected' : ''}>${t}</option>`;
        });
        
        // Manter a turma original se não existir na lista filtrada, MAS APENAS se o ano selecionado for o ano original do projeto
        const anoOriginal = p.aluno_ano_letivo || p.ano;
        if (p.turma && !nomesTurmas.includes(p.turma) && ano === anoOriginal) {
          html += `<option value="${p.turma}" selected>${p.turma}</option>`;
        }
        
        selTurma.innerHTML = html;
      };

      if (selAno && selTurma) {
        selAno.addEventListener('change', updateTurmas);
        updateTurmas(); // Preenche imediatamente ao abrir
      }

      const modalEl = document.getElementById('editProjectModal');
      const modal = new bootstrap.Modal(modalEl);
      modal.show();

      document.getElementById('save-project-btn').addEventListener('click', async () => {
        const form = document.getElementById('edit-project-form');
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }

        const formData = new FormData(form);
        const updates = {
          titulo: formData.get('titulo'),
          ano: formData.get('ano'),
          aluno_ano_letivo: formData.get('ano'),
          trienio: formData.get('trienio'),
          turma: formData.get('turma'),
          aluno_curso: formData.get('aluno_curso'),
          area: formData.get('area'),
          descricao: formData.get('descricao'),
          relatorio_url: formData.get('relatorio_url'),
          nota: formData.get('nota') !== '' ? parseInt(formData.get('nota')) : null
        };

        const saveBtn = document.getElementById('save-project-btn');
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> A guardar...';

        try {
          await db.updateProject(p.id, updates);
          
          modal.hide();
          modalEl.addEventListener('hidden.bs.modal', async () => {
            modalEl.remove();
            // Limpar forçadamente backdrops presos (bug comum no Bootstrap) para não congelar a página
            document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
            document.body.classList.remove('modal-open');
            document.body.style.overflow = '';
            document.body.style.paddingRight = '';
            
            await refreshProjectsAndRerender();
          }, { once: true });
        } catch (error) {
          console.error('Erro ao editar projeto:', error);
          alert('Erro ao atualizar projeto');
          saveBtn.disabled = false;
          saveBtn.innerHTML = 'Guardar Alterações';
        }
      });
    });

    deleteBtn?.addEventListener('click', async () => {
      const confirmDelete = state.role === 'admin' ? true : confirm('Tem certeza que deseja eliminar este projeto?');
      if (confirmDelete) {
        try {
          deleteBtn.disabled = true;
          deleteBtn.textContent = 'A eliminar...';
          await db.deleteProject(p.id);
          state.projects = state.projects.filter(x => String(x.id) !== String(p.id));
          await refreshProjectsAndRerender();
          alert('Projeto eliminado com sucesso!');
          // Voltar para o catálogo
          location.hash = p.tipo === 'PAP' ? '/paps' : '/fcts';
        } catch (error) {
          console.error('Erro ao eliminar projeto:', error);
          alert('Erro ao eliminar projeto');
          deleteBtn.disabled = false;
          deleteBtn.textContent = 'Eliminar';
        }
      }
    });
  }
}

// Docs (apenas alunos)
async function renderDocs(container) {
  const canManage = ['admin', 'professor'].includes(state.role);

  container.innerHTML = `
    <div class="card shadow-sm border-0">
    <div class="card-body p-4">
      <div class="d-flex justify-content-between align-items-center mb-4">
        <h2 class="fw-bold mb-0">Documentação e Ficheiros</h2>
        ${canManage ? '<button class="btn btn-primary rounded-pill px-4" data-action="upload-doc">Carregar Ficheiro</button>' : ''}
      </div>

      <div id="docs-upload-container" class="mb-4" style="display: none;">
        <div class="card bg-light border-0">
          <div class="card-body">
            <h5 class="fw-bold mb-3">Carregar Novo Documento</h5>
            <form id="upload-doc-form" class="row g-3">
              <div class="col-md-6">
                <input required class="form-control" name="titulo" placeholder="Título do documento">
              </div>
              <div class="col-md-6 d-flex align-items-center">
                <div class="form-check form-switch">
                  <input class="form-check-input" type="checkbox" id="check-individual">
                  <label class="form-check-label fw-bold" for="check-individual">Documento Individual (Apenas para um aluno)</label>
                </div>
              </div>

              <!-- Seleção de Aluno (Apenas aparece se categoria for Individual ou se o professor quiser especificar) -->
              <div class="col-12 aluno-selection-fields" style="display: none;">
                <div class="row g-3 border rounded p-3 bg-white mx-0">
                  <div class="col-md-4">
                    <label class="form-label small fw-bold">Ano Letivo</label>
                    <select class="form-select sel-ano">${anoLetivoOptions()}</select>
                  </div>
                  <div class="col-md-4">
                    <label class="form-label small fw-bold">Turma</label>
                    <select class="form-select sel-turma">
                      <option value="">Selecione a Turma...</option>
                    </select>
                  </div>
                  <div class="col-md-4">
                    <label class="form-label small fw-bold">Aluno Destinatário</label>
                    <select class="form-select sel-aluno">
                      <option value="">Selecione a Turma primeiro...</option>
                    </select>
                    <input type="hidden" name="aluno_email" class="input-email">
                    <input type="hidden" name="aluno_nome" class="input-aluno-nome">
                  </div>
                  <div class="col-12">
                    <div class="form-text">Deixe em branco para um documento geral, ou selecione um aluno para restringir a visibilidade.</div>
                  </div>
                </div>
              </div>

              <div class="col-md-12">
                <input type="file" required class="form-control" name="doc_file">
              </div>
              <div class="col-12 text-end">
                <button type="button" class="btn btn-link text-muted" data-action="cancel-upload">Cancelar</button>
                <button type="submit" class="btn btn-primary px-4 rounded-pill">Enviar Ficheiro</button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <div id="docs-list-container">
        <div class="text-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">A carregar...</span>
          </div>
        </div>
      </div>
    </div>
    </div>
  `;

  const listContainer = container.querySelector('#docs-list-container');
  const uploadContainer = container.querySelector('#docs-upload-container');
  const uploadBtn = container.querySelector('[data-action="upload-doc"]');

  if (uploadBtn) {
    uploadBtn.addEventListener('click', () => {
      uploadContainer.style.display = uploadContainer.style.display === 'none' ? 'block' : 'none';
    });
  }

  container.querySelector('[data-action="cancel-upload"]')?.addEventListener('click', () => {
    uploadContainer.style.display = 'none';
  });

  const loadDocs = async () => {
    try {
      // Se for aluno, filtrar pelos seus documentos
      const filterEmail = (state.role === 'aluno' || state.role === 'aluno_inicial') ? (state.user?.email) : null;
      const docs = await db.getDocuments(filterEmail);
      
      if (docs.length === 0) {
        listContainer.innerHTML = '<p class="text-muted text-center py-4">Nenhum documento disponível.</p>';
        return;
      }

      listContainer.innerHTML = `
        <div class="table-responsive">
          <table class="table table-hover align-middle">
            <thead class="table-light">
              <tr>
                <th>Documento</th>
                ${!filterEmail ? '<th>Para (Aluno)</th>' : ''}
                <th>Data</th>
                <th class="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${docs.map(doc => `
                <tr>
                  <td>
                    <div class="fw-bold text-primary">${doc.titulo}</div>
                  </td>
                  ${!filterEmail ? `<td><span class="small text-muted">${doc.aluno_email || 'Todos'}</span></td>` : ''}
                  <td>${new Date(doc.created_at).toLocaleDateString('pt-PT')}</td>
                  <td class="text-end">
                    <a href="${doc.url}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill me-2">Transferir</a>
                    ${canManage ? `<button class="btn btn-sm btn-outline-danger rounded-pill" data-delete-doc="${doc.id}" data-url="${doc.url}">Eliminar</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      listContainer.querySelectorAll('[data-delete-doc]').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (confirm('Tem a certeza que deseja eliminar este ficheiro?')) {
            const id = btn.getAttribute('data-delete-doc');
            const url = btn.getAttribute('data-url');
            try {
              await db.deleteDocument(id, url);
              await loadDocs();
            } catch (err) {
              alert('Erro ao eliminar documento: ' + err.message);
            }
          }
        });
      });
    } catch (err) {
      listContainer.innerHTML = `< div class="alert alert-danger" > Erro ao carregar documentos: ${err.message}</div > `;
    }
  };

  const form = container.querySelector('#upload-doc-form');
  if (form && canManage) {
    const checkIndiv = form.querySelector('#check-individual');
    const alunoDiv = form.querySelector('.aluno-selection-fields');
    
    checkIndiv.addEventListener('change', () => {
      alunoDiv.style.display = (checkIndiv.checked) ? 'block' : 'none';
      if (!checkIndiv.checked) {
         form.querySelector('.input-email').value = '';
      }
    });

    // Reutilizar lógica de cascading selects (Ano -> Turma -> Aluno)
    const selAno = form.querySelector('.sel-ano');
    const selTurma = form.querySelector('.sel-turma');
    const selAluno = form.querySelector('.sel-aluno');
    const inputEmail = form.querySelector('.input-email');

    const updateTurmas = async () => {
      const selectedAno = selAno.value;
      const turmas = await db.getTurmas(getTurmasAccessOpts());
      selTurma.innerHTML = '<option value="">Selecione a Turma...</option>';
      turmas.filter(t => t.ano_letivo === selectedAno).forEach(t => {
        selTurma.innerHTML += `<option value="${t.id}">${t.nome}</option>`;
      });
    };

    selAno.addEventListener('change', updateTurmas);
    updateTurmas();

    selTurma.addEventListener('change', async () => {
      const tid = selTurma.value;
      selAluno.innerHTML = '<option value="">A carregar alunos...</option>';
      if (!tid) return;
      const alunos = await db.getAlunosByTurma(tid);
      selAluno.innerHTML = '<option value="">Selecione o Aluno...</option>';
      alunos.forEach(a => {
        selAluno.innerHTML += `<option value="${a.email}" data-nome="${a.nome}">${a.nome}</option>`;
      });
    });

    selAluno.addEventListener('change', () => {
      inputEmail.value = selAluno.value;
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn.textContent;
  
      submitBtn.disabled = true;
      submitBtn.textContent = 'A enviar...';
  
      try {
        const formData = new FormData(form);
        const file = formData.get('doc_file');
        
        let targetEmail = formData.get('aluno_email');
        // Se for individual mas não selecionou aluno, avisar
        if (checkIndiv.checked && !targetEmail) {
          throw new Error('Por favor, selecione um aluno destinatário.');
        }

        const docData = {
          titulo: formData.get('titulo'),
          aluno_email: targetEmail || null
        };
  
        await db.uploadDocument(docData, file);
        form.reset();
        alunoDiv.style.display = 'none';
        uploadContainer.style.display = 'none';
        await loadDocs();
      } catch (err) {
        alert('Erro: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

  await loadDocs();
}

function renderAbout(container) {
  container.innerHTML = `
  < div class="card" >
    <div class="card-body">
      <h2>Sobre</h2>
      <p class="text-muted">Esta aplicação será ligada ao Supabase para autenticação e armazenamento de projetos no futuro.</p>
      <pre style="background:#f8fafc;border:1px solid #e5e7eb;padding:12px;border-radius:8px;overflow:auto">// Exemplo de configuração futura
      // const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
      </pre>
    </div>
    </div >
  `;
}

function renderNotFound(container) {
  container.innerHTML = `
  < div class="card" >
    <div class="card-body">
      <h2>Página não encontrada</h2>
      <a class="btn btn-outline-secondary" href="#/">Ir para Início</a>
    </div>
    </div >
  `;
}

function years() {
  const unique = new Set(state.projects.map(p => p.aluno_ano_letivo || p.ano).filter(Boolean));
  return Array.from(unique).sort((a, b) => b.localeCompare(a));
}
function areas() {
  const unique = new Set(state.projects.map(p => p.area).filter(Boolean));
  return Array.from(unique).sort();
}
function trieniosFromProjects(tipo) {
  const unique = new Set(
    state.projects
      .filter(p => !tipo || p.tipo === tipo)
      .map(p => p.trienio)
      .filter(Boolean)
  );
  return Array.from(unique).sort();
}
function cursosFromProjects(tipo) {
  const unique = new Set(
    state.projects
      .filter(p => !tipo || p.tipo === tipo)
      .map(p => p.aluno_curso)
      .filter(Boolean)
  );
  return Array.from(unique).sort();
}

// ============================================
// NOVAS FUNCIONALIDADES
// ============================================

async function showProfessorTurmasModal(professorId, professorNome) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop fade show';
  document.body.appendChild(backdrop);

  const modal = document.createElement('div');
  modal.className = 'modal fade show';
  modal.style.display = 'block';
  modal.innerHTML = `
    <div class="modal-dialog modal-lg">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Turmas de: ${professorNome}</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <p class="text-muted small">Selecione as turmas a que este/a professor/a pode aceder.</p>
          <div id="prof-turmas-loading" class="text-center py-4">
            <div class="spinner-border text-primary" role="status"></div>
          </div>
          <div id="prof-turmas-list" class="d-none"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="cancel-prof-turmas">Cancelar</button>
          <button type="button" class="btn btn-primary" id="save-prof-turmas" disabled>Guardar</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const closeModal = () => {
    modal.remove();
    backdrop.remove();
  };

  modal.querySelector('.btn-close').addEventListener('click', closeModal);
  modal.querySelector('#cancel-prof-turmas').addEventListener('click', closeModal);

  const loadingEl = modal.querySelector('#prof-turmas-loading');
  const listEl = modal.querySelector('#prof-turmas-list');
  const saveBtn = modal.querySelector('#save-prof-turmas');

  let allTurmas = [];
  let selectedIds = new Set();

  try {
    const [turmas, linkedIds] = await Promise.all([
      db.getTurmas(),
      db.getProfessorTurmaIds(professorId)
    ]);
    allTurmas = turmas;
    selectedIds = new Set(linkedIds);

    const grouped = {};
    allTurmas.forEach(t => {
      if (!grouped[t.ano_letivo]) grouped[t.ano_letivo] = [];
      grouped[t.ano_letivo].push(t);
    });

    listEl.innerHTML = Object.keys(grouped).sort((a, b) => b.localeCompare(a)).map(ano => `
      <div class="mb-3">
        <h6 class="fw-bold text-primary">${ano}</h6>
        ${grouped[ano].map(t => `
          <div class="form-check">
            <input class="form-check-input prof-turma-check" type="checkbox"
              value="${t.id}" id="pt-${t.id}" ${selectedIds.has(t.id) ? 'checked' : ''}>
            <label class="form-check-label" for="pt-${t.id}">
              ${t.nome} <span class="text-muted">(${t.curso || 'sem curso'})</span>
            </label>
          </div>
        `).join('')}
      </div>
    `).join('') || '<div class="alert alert-warning">Não existem turmas criadas. Crie turmas primeiro.</div>';

    loadingEl.classList.add('d-none');
    listEl.classList.remove('d-none');
    saveBtn.disabled = false;
  } catch (err) {
    loadingEl.innerHTML = `<div class="alert alert-danger">Erro ao carregar: ${err.message}</div>`;
    return;
  }

  saveBtn.addEventListener('click', async () => {
    const turmaIds = [...modal.querySelectorAll('.prof-turma-check:checked')].map(cb => cb.value);
    saveBtn.disabled = true;
    saveBtn.textContent = 'A guardar...';
    try {
      await db.setProfessorTurmas(professorId, turmaIds);
      alert('✅ Turmas do professor/a atualizadas!');
      closeModal();
    } catch (err) {
      alert('❌ Erro ao guardar: ' + err.message);
      saveBtn.disabled = false;
      saveBtn.textContent = 'Guardar';
    }
  });
}

// Gestão de Utilizadores (Admin)
async function renderUsersManagement(container) {
  // Verificar role novamente antes de renderizar
  if (!state.role || state.role !== 'admin') {
    console.warn('⚠️ Acesso negado - Role atual:', state.role);
    container.innerHTML = '<div class="alert alert-danger">Acesso negado. Apenas administradores podem aceder a esta página.<br>Role atual: ' + (state.role || 'não definido') + '</div>';
    return;
  }

  container.innerHTML = `
  <div class="card">
    <div class="card-body">
      <h2 class="mb-4">Gestão de Utilizadores</h2>
      <div class="d-flex flex-wrap gap-2 mb-3">
        <button class="btn btn-primary" data-action="create-user">Criar Novo Utilizador</button>
        <button class="btn btn-outline-danger" data-action="remove-duplicates">Remover duplicados (@example.com)</button>
      </div>
      <div id="users-list" class="table-responsive">
        <table class="table table-striped">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Email</th>
              <th>Tipo de Conta</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody id="users-tbody"></tbody>
        </table>
      </div>
    </div>
    </div>
  `;

  const createBtn = container.querySelector('[data-action="create-user"]');
  createBtn.addEventListener('click', () => showCreateUserModal(container));

  const removeDupBtn = container.querySelector('[data-action="remove-duplicates"]');
  if (removeDupBtn) {
    removeDupBtn.addEventListener('click', async () => {
      if (!confirm('Eliminar todas as contas de aluno com email @example.com? (dados antigos duplicados)')) return;
      removeDupBtn.disabled = true;
      const prev = removeDupBtn.textContent;
      removeDupBtn.textContent = 'A remover...';
      try {
        const res = await db.removeLegacyDuplicateStudentAccounts();
        let msg = `Removidas: ${res.removed} contas`;
        if (res.errors.length) {
          msg += `\n\nErros:\n` + res.errors.map(e => `${e.email}: ${e.message}`).join('\n');
        }
        alert(msg);
        await loadUsers(container);
      } catch (e) {
        alert('Erro: ' + e.message);
      } finally {
        removeDupBtn.disabled = false;
        removeDupBtn.textContent = prev;
      }
    });
  }

  await loadUsers(container);

  async function loadUsers(container) {
    try {
      const users = await db.getUsers();
      const listContainer = container.querySelector('#users-list');

      if (!listContainer) {
        console.error('❌ Elemento #users-list não encontrado!');
        return;
      }

      // Agrupar utilizadores por categoria
      const admins = users.filter(u => u.role === 'admin');
      const professores = users.filter(u => u.role === 'professor');
      const alunos = users.filter(u => u.role === 'aluno' || u.role === 'aluno_inicial' || u.role === 'aluno_final');
      const outros = users.filter(u => !['admin', 'professor', 'aluno', 'aluno_inicial', 'aluno_final'].includes(u.role));

      const renderSection = (title, userList, colorClass) => {
        if (userList.length === 0) return '';
        return `
          <div class="mt-4 mb-2">
            <h5 class="text-${colorClass} d-flex align-items-center">
              <span class="badge bg-${colorClass} me-2">${userList.length}</span> ${title}
            </h5>
          </div>
          <table class="table table-hover align-middle bg-white rounded shadow-sm mb-4">
            <thead class="table-light">
              <tr>
                <th>Nome</th>
                <th>Email</th>
                <th>Tipo de Conta</th>
                <th class="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${userList.map(user => `
                <tr>
                  <td><strong>${user.nome || '-'}</strong></td>
                  <td>${user.email || '-'}</td>
                  <td style="width: 250px">
                    <select class="form-select form-select-sm" data-user-id="${user.id}" data-current-role="${user.role}">
                      <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                      <option value="professor" ${user.role === 'professor' ? 'selected' : ''}>Professor/a</option>
                      <option value="aluno_final" ${user.role === 'aluno_final' ? 'selected' : ''}>Aluno (PAP e FCT)</option>
                      <option value="aluno_inicial" ${user.role === 'aluno_inicial' || user.role === 'aluno' ? 'selected' : ''}>Aluno (Só FCT)</option>
                    </select>
                  </td>
                  <td class="text-end">
                    ${user.role === 'professor' ? `<button class="btn btn-sm btn-outline-primary me-1" data-manage-turmas="${user.id}" data-user-nome="${(user.nome || user.email || '').replace(/"/g, '&quot;')}">Turmas</button>` : ''}
                    <button class="btn btn-sm btn-outline-danger" data-delete-user="${user.id}">Eliminar</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      };

      listContainer.innerHTML = `
        ${renderSection('Administradores', admins, 'danger')}
        ${renderSection('Professores', professores, 'primary')}
        ${renderSection('Alunos', alunos, 'success')}
        ${renderSection('Outros', outros, 'secondary')}
      `;

      // Event listeners para os selects
      listContainer.querySelectorAll('[data-user-id]').forEach(select => {
        select.addEventListener('change', async (e) => {
          const userId = e.target.getAttribute('data-user-id');
          const newRole = e.target.value;
          const currentRole = e.target.getAttribute('data-current-role');

          if (confirm(`Alterar tipo de conta para ${newRole}?`)) {
            try {
              await db.updateUserRole(userId, newRole);
              e.target.setAttribute('data-current-role', newRole);
              alert('✅ Tipo de conta atualizado!');
              loadUsers(container); // Recarregar para re-agrupar
            } catch (error) {
              console.error('Erro ao atualizar role:', error);
              alert('❌ Erro ao atualizar');
              e.target.value = currentRole;
            }
          } else {
            e.target.value = currentRole;
          }
        });
      });

      // Event listeners para botões eliminar
      listContainer.querySelectorAll('[data-delete-user]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-delete-user');
          if (confirm('Tem certeza que deseja eliminar este utilizador?')) {
            try {
              await db.deleteUser(userId);
              alert('✅ Utilizador eliminado!');
              loadUsers(container);
            } catch (error) {
              alert('❌ Erro ao eliminar: ' + error.message);
            }
          }
        });
      });

      listContainer.querySelectorAll('[data-manage-turmas]').forEach(btn => {
        btn.addEventListener('click', () => {
          showProfessorTurmasModal(
            btn.getAttribute('data-manage-turmas'),
            btn.getAttribute('data-user-nome') || 'Professor/a'
          );
        });
      });
    } catch (error) {
      console.error('Erro ao carregar utilizadores:', error);
      container.querySelector('#users-list').innerHTML = '<div class="alert alert-danger">Erro ao carregar utilizadores.</div>';
    }
  }

  function showCreateUserModal(container) {
    // Criar backdrop
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop fade show';
    document.body.appendChild(backdrop);

    const modal = document.createElement('div');
    modal.className = 'modal fade show';
    modal.style.display = 'block';
    modal.innerHTML = `
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Criar Novo Utilizador</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <form id="create-user-form">
            <div class="mb-3">
              <label class="form-label">Nome</label>
              <input type="text" class="form-control" name="nome" required placeholder="Nome completo do utilizador">
            </div>
            <div class="mb-3">
              <label class="form-label">Email</label>
              <input type="email" class="form-control" name="email" required
                placeholder="exemplo: aluno@escola.pt"
                pattern="[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$">
              <small class="form-text text-muted">Insira um email válido. Será usado para fazer login.</small>
            </div>
            <div class="mb-3">
              <label class="form-label">Palavra-passe</label>
              <input type="password" class="form-control" name="password" required
                minlength="6" placeholder="Mínimo 6 caracteres">
              <small class="form-text text-muted">A palavra-passe deve ter pelo menos 6 caracteres.</small>
            </div>
            <div class="mb-3">
              <label class="form-label">Tipo de Conta</label>
              <select class="form-select" name="role" required>
                <option value="admin">Admin</option>
                <option value="professor">Professor/a</option>
                <option value="aluno_final">Aluno (PAP e FCT)</option>
                <option value="aluno_inicial" selected>Aluno (Só FCT)</option>
              </select>
            </div>
          </form>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="cancel-create-user">Cancelar</button>
          <button type="button" class="btn btn-primary" id="submit-create-user">Criar</button>
        </div>
      </div>
    </div>
    `;
    document.body.appendChild(modal);

    // Função para fechar o modal
    function closeModal() {
      modal.remove();
      backdrop.remove();
    }

    modal.querySelector('#submit-create-user').addEventListener('click', async () => {
      const form = modal.querySelector('#create-user-form');
      const submitBtn = modal.querySelector('#submit-create-user');
      const originalText = submitBtn.textContent;

      // Validar formulário
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const formData = new FormData(form);
      const userData = {
        nome: formData.get('nome')?.trim() || '',
        email: formData.get('email')?.trim().toLowerCase() || '',
        password: formData.get('password') || '',
        role: formData.get('role') || 'aluno_inicial'
      };

      // Desabilitar botão durante criação
      submitBtn.disabled = true;
      submitBtn.textContent = 'A criar...';

      try {
        console.log('📝 Dados do utilizador a criar:', { ...userData, password: '***' });
        await db.createUser(userData);

        // Remover modal
        closeModal();

        // Aguardar um pouco para garantir que o DOM foi atualizado
        await new Promise(resolve => setTimeout(resolve, 100));

        // Encontrar o container correto - sempre usar #app
        const appContainer = document.getElementById('app');
        if (!appContainer) {
          throw new Error('Container #app não encontrado');
        }

        // Verificar se #users-tbody existe
        let tbody = appContainer.querySelector('#users-tbody');
        if (!tbody) {
          console.warn('⚠️ #users-tbody não encontrado, re-renderizando página de utilizadores...');
          // Re-renderizar a página de utilizadores chamando o router
          if (typeof router === 'function') {
            router();
            // Aguardar um pouco mais para a renderização
            await new Promise(resolve => setTimeout(resolve, 300));
            // Tentar novamente
            tbody = appContainer.querySelector('#users-tbody');
          }
        }

        // Se ainda não encontrou, recarregar a página
        if (!tbody) {
          console.warn('⚠️ Ainda não encontrou #users-tbody após re-renderização');
          alert('✅ Utilizador criado com sucesso! A página será recarregada.');
          window.location.reload();
          return;
        }

        // Carregar utilizadores no container correto
        await loadUsers(appContainer);

        alert('✅ Utilizador criado com sucesso!');
      } catch (error) {
        console.error('❌ Erro ao criar utilizador:', error);
        alert('❌ Erro ao criar utilizador:\n\n' + (error.message || 'Erro desconhecido') + '\n\nVerifique a consola (F12) para mais detalhes.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });

    modal.querySelector('.btn-close').addEventListener('click', closeModal);
    modal.querySelector('#cancel-create-user').addEventListener('click', closeModal);
  }
}



// Criar PAP (Aluno Final)
async function setupCascadingSelects(form) {
  const selCurso = form.querySelector('select[name="aluno_curso"]');
  const selAno = form.querySelector('select[name="ano"]');
  const selTrienio = form.querySelector('select[name="trienio"]');
  const selTurma = form.querySelector('.sel-turma');
  const hiddenTurma = form.querySelector('.hidden-turma');
  const txtTurma = form.querySelector('input[name="turma"]:not(.hidden-turma)');
  const selAluno = form.querySelector('.sel-aluno');
  const inputAluno = form.querySelector('.input-aluno');
  const inputEmail = form.querySelector('.input-email');

  if (!selCurso || !selTurma || !selAluno || !selAno) return;

  try {
    const turmas = await db.getTurmas(getTurmasAccessOpts());

    // Função para atualizar as turmas baseadas no Ano Letivo
    const updateTurmasList = () => {
      const selectedAno = selAno.value;
      selTurma.innerHTML = '<option value="">Selecione a Turma...</option>';
      
      // Filtrar as turmas pelo ano letivo selecionado no formulário
      const turmasAno = turmas.filter(t => t.ano_letivo === selectedAno);
      
      turmasAno.forEach(t => {
        selTurma.innerHTML += `<option value="${t.id}" data-nome="${t.nome}" data-curso="${t.curso}">${t.nome}</option>`;
      });
      selTurma.disabled = false;
      selAluno.innerHTML = '<option value="">Selecione a Turma primeiro...</option>';
      selAluno.disabled = true;
    };

    // Preencher as turmas iniciais baseadas no ano letivo que já lá estiver (default)
    updateTurmasList();

    // Se o professor mudar o Ano Letivo, atualizamos as turmas!
    selAno.addEventListener('change', updateTurmasList);

    selTurma.addEventListener('change', async () => {
      const turmaId = selTurma.value;
      selAluno.innerHTML = '<option value="">Aluno...</option>';
      
      const selOpt = selTurma.options[selTurma.selectedIndex];
      const nomeTurma = selOpt ? (selOpt.getAttribute('data-nome') || '') : '';
      const cursoDb = selOpt ? (selOpt.getAttribute('data-curso') || '') : '';
      
      if (hiddenTurma) hiddenTurma.value = nomeTurma;
      if (txtTurma) txtTurma.value = nomeTurma;

      // Atualizar a combobox de Curso automaticamente
      if (cursoDb && selCurso) {
        Array.from(selCurso.options).forEach(opt => {
          // Normalizar ambas strings para garantir correspondência (ex: espaços)
          if (opt.value.trim() === cursoDb.trim() || opt.text.trim() === cursoDb.trim()) {
            selCurso.value = opt.value;
          }
        });
        
        // Bloquear o curso para que só mude se mudar a turma
        selCurso.disabled = true;
      }

      // Atualizar a combobox de Triénio automaticamente
      let trienio = null;
      if (turmaId) {
        const turmaObj = turmas.find(t => String(t.id) === String(turmaId));
        if (turmaObj) {
          trienio = turmaObj.trienio || db._deriveTrienio(turmaObj.ano_letivo);
        }
      }

      if (trienio && selTrienio) {
        // Garantir que a opção existe no select
        let hasOpt = Array.from(selTrienio.options).some(opt => opt.value === trienio);
        if (!hasOpt) {
          const opt = document.createElement('option');
          opt.value = trienio;
          opt.textContent = trienio;
          selTrienio.appendChild(opt);
        }
        selTrienio.value = trienio;
        selTrienio.disabled = true;
      }

      if (!turmaId) {
        selAluno.disabled = true;
        // Se a turma for desmarcada, volta a permitir escolher o curso e o triénio manualmente
        if (selCurso) selCurso.disabled = false;
        if (selTrienio) selTrienio.disabled = false;
        return;
      }

      selAluno.innerHTML = '<option value="">A carregar alunos...</option>';
      selAluno.disabled = true;

      try {
        const alunos = await db.getAlunosByTurma(turmaId);
        selAluno.innerHTML = '<option value="">Selecione o Aluno...</option>';
        alunos.forEach(a => {
           selAluno.innerHTML += `<option value="${a.id}" data-nome="${a.nome}" data-email="${a.email || ''}">${a.nome}</option>`;
        });
        selAluno.disabled = false;
      } catch(e) {
        selAluno.innerHTML = '<option value="">Erro</option>';
      }
    });

    selAluno.addEventListener('change', () => {
      const opt = selAluno.options[selAluno.selectedIndex];
      if (opt && opt.value) {
        if (inputAluno) inputAluno.value = opt.getAttribute('data-nome') || '';
        if (inputEmail) inputEmail.value = opt.getAttribute('data-email') || '';
      } else {
        if (inputAluno) inputAluno.value = '';
        if (inputEmail) inputEmail.value = '';
      }
    });

    // É OBRIGATÓRIO reativar o curso e o triénio de volta antes do form.submit() senão o HTML não envia o valor na FormData!
    form.addEventListener('submit', () => {
      if (selCurso) selCurso.disabled = false;
      if (selTrienio) selTrienio.disabled = false;
    });

  } catch (err) {
    console.error('Erro ao carregar turmas para select:', err);
  }
}

function renderCreatePAP(container) {
  if (state.role !== 'admin' && state.role !== 'professor') {
    container.innerHTML = '<div class="alert alert-danger">Acesso negado. Apenas professores ou administradores podem criar PAPs.</div>';
    return;
  }

  const isAdminOrProf = state.role === 'admin' || state.role === 'professor';

  container.innerHTML = `
  <div class="card shadow-sm border-0">
    <div class="card-body p-4">
      <h2 class="mb-4 fw-bold">Criar Nova PAP</h2>
      <form id="create-pap-form" class="row g-3">
        <div class="col-12">
          <label class="form-label fw-bold">Título do Projeto</label>
          <input required class="form-control" name="titulo" placeholder="Título do projeto">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Curso</label>
          <select required class="form-select" name="aluno_curso">${cursoOptions()}</select>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Área Projeto</label>
          <select required class="form-select" name="area">${areaOptions()}</select>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold">Triénio</label>
          <select required class="form-select" name="trienio">${trienioOptions()}</select>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold">Ano Letivo</label>
          <select required class="form-select" name="ano">${anoLetivoOptions()}</select>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold">Nota Final</label>
          <select class="form-select" name="nota">
            <option value="">Sem nota</option>
            ${Array.from({ length: 21 }, (_, i) => `<option value="${i}">${i}</option>`).join('')}
          </select>
        </div>
        ${isAdminOrProf ? `
        <div class="col-12 mb-2">
          <label class="form-label fw-bold">O aluno concluiu o curso de forma regular?</label>
          <div>
            <div class="form-check form-check-inline">
              <input class="form-check-input" type="radio" name="concluiu_regular" id="concluiu_sim" value="sim" checked>
              <label class="form-check-label" for="concluiu_sim">Sim (Pesquisa por Turma)</label>
            </div>
            <div class="form-check form-check-inline">
              <input class="form-check-input" type="radio" name="concluiu_regular" id="concluiu_nao" value="nao">
              <label class="form-check-label" for="concluiu_nao">Não (Pesquisa por N.º Interno)</label>
            </div>
          </div>
        </div>
        
        <!-- Fluxo Normal (Sim) -->
        <div id="fluxo-regular" class="row g-3 w-100 m-0 p-0">
          <div class="col-md-6 mt-0">
            <label class="form-label fw-bold">Turma</label>
            <select class="form-select sel-turma" required>
              <option value="">A carregar turmas...</option>
            </select>
            <input type="hidden" name="turma" class="hidden-turma">
          </div>
          <div class="col-md-6 mt-0">
            <label class="form-label fw-bold">Aluno</label>
            <select class="form-select sel-aluno" required>
              <option value="">Selecione a Turma primeiro...</option>
            </select>
            <!-- Estes inputs serão usados por ambos os fluxos -->
            <input type="hidden" name="aluno" class="input-aluno">
            <input type="hidden" name="aluno_email" class="input-email">
          </div>
        </div>

        <!-- Fluxo Atrasado (Não) -->
        <div id="fluxo-atrasado" class="row g-3 w-100 m-0 p-0" style="display: none;">
          <div class="col-md-6 mt-0">
            <label class="form-label fw-bold">Número Interno do Aluno</label>
            <div class="input-group">
              <input type="text" class="form-control" id="input-numero-interno" placeholder="Ex: 12345">
              <button class="btn btn-outline-secondary" type="button" id="btn-procurar-aluno">Procurar</button>
            </div>
          </div>
          <div class="col-md-6 mt-0">
            <div id="resultado-procura-aluno" class="alert alert-info py-2 m-0" style="display: none;">
               Preencha o número e clique em Procurar.
            </div>
          </div>
        </div>
        ` : `
        <!-- Campos manuais para Alunos Finais -->
        <div class="col-md-6">
          <label class="form-label fw-bold">Nome do Aluno</label>
          <input required class="form-control input-aluno" name="aluno" placeholder="Nome do aluno" value="${state.user?.user_metadata?.nome || ''}" readonly>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Turma (Manual)</label>
          <input class="form-control" name="turma" placeholder="Turma (ex: 12ºA)">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Email do Aluno</label>
          <input type="email" class="form-control input-email" name="aluno_email" placeholder="Email do aluno" value="${state.user?.email || ''}" readonly>
        </div>
        `}
        <div class="col-12">
          <label class="form-label fw-bold">Descrição / Ideia do Projeto</label>
          <textarea required class="form-control" name="descricao" rows="5" placeholder="Descrição detalhada do projeto"></textarea>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">URL do Relatório</label>
          <input class="form-control" name="relatorio_url" placeholder="URL do relatório (opcional)">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Carregar Ficheiro</label>
          <input class="form-control" type="file" name="relatorio_file" accept=".pdf,.doc,.docx,.ppt,.pptx" />
        </div>
        <div class="col-12 mt-4 text-end">
          <button class="btn btn-primary btn-lg px-5 rounded-pill" type="submit">Criar PAP</button>
        </div>
      </form>
    </div>
    </div>
  `;

  const form = container.querySelector('#create-pap-form');
  if (isAdminOrProf) {
    setupCascadingSelects(form);

    const radSim = form.querySelector('#concluiu_sim');
    const radNao = form.querySelector('#concluiu_nao');
    const fluxoRegular = form.querySelector('#fluxo-regular');
    const fluxoAtrasado = form.querySelector('#fluxo-atrasado');
    const selTurma = form.querySelector('.sel-turma');
    const selAluno = form.querySelector('.sel-aluno');
    const inputNumero = form.querySelector('#input-numero-interno');
    const btnProcurar = form.querySelector('#btn-procurar-aluno');
    const resultadoProcura = form.querySelector('#resultado-procura-aluno');
    const inputAlunoHidden = form.querySelector('.input-aluno');
    const inputEmailHidden = form.querySelector('.input-email');
    const hiddenTurma = form.querySelector('.hidden-turma');

    const toggleFluxo = () => {
      if (radSim.checked) {
        fluxoRegular.style.display = 'flex';
        fluxoAtrasado.style.display = 'none';
        selTurma.required = true;
        selAluno.required = true;
        // reset estado da procura
        resultadoProcura.style.display = 'none';
        inputAlunoHidden.value = '';
        inputEmailHidden.value = '';
        hiddenTurma.value = '';
        // forçar re-preenchimento caso já houvesse um aluno selecionado no dropdown
        if (selAluno.value) selAluno.dispatchEvent(new Event('change'));
      } else {
        fluxoRegular.style.display = 'none';
        fluxoAtrasado.style.display = 'flex';
        selTurma.required = false;
        selAluno.required = false;
        
        // Limpar a turma selecionada e notificar alteração para desbloquear curso/triénio
        selTurma.value = '';
        selTurma.dispatchEvent(new Event('change'));
        
        inputAlunoHidden.value = '';
        inputEmailHidden.value = '';
        hiddenTurma.value = '';
        resultadoProcura.style.display = 'block';
        resultadoProcura.className = 'alert alert-info py-2 m-0';
        resultadoProcura.innerHTML = 'Preencha o n.º e clique em Procurar.';
      }
    };

    radSim.addEventListener('change', toggleFluxo);
    radNao.addEventListener('change', toggleFluxo);

    btnProcurar.addEventListener('click', async () => {
      const num = inputNumero.value.trim();
      if (!num) return;
      
      btnProcurar.disabled = true;
      btnProcurar.innerHTML = '...';
      resultadoProcura.className = 'alert alert-info py-2 m-0';
      resultadoProcura.innerHTML = 'A procurar...';

      try {
        const aluno = await db.getAlunoByNumero(num);
        if (aluno) {
          inputAlunoHidden.value = aluno.nome;
          inputEmailHidden.value = aluno.email || '';
          hiddenTurma.value = ''; // Não há turma
          resultadoProcura.className = 'alert alert-success py-2 m-0';
          resultadoProcura.innerHTML = `<strong>${aluno.nome}</strong><br><small>${aluno.email || 'S/ Email'}</small>`;
        } else {
          inputAlunoHidden.value = '';
          inputEmailHidden.value = '';
          resultadoProcura.className = 'alert alert-danger py-2 m-0';
          resultadoProcura.innerHTML = 'Nenhum aluno encontrado.';
        }
      } catch (e) {
        console.error(e);
        resultadoProcura.className = 'alert alert-danger py-2 m-0';
        resultadoProcura.innerHTML = 'Erro ao procurar aluno.';
      } finally {
        btnProcurar.disabled = false;
        btnProcurar.innerHTML = 'Procurar';
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'A submeter...';

    // RE-ATIVAR campos desativados para que o FormData os consiga ler!
    const disabledFields = Array.from(form.querySelectorAll(':disabled'));
    disabledFields.forEach(f => f.disabled = false);

    // Validação de segurança para garantir que um aluno foi selecionado (em qualquer fluxo)
    if (isAdminOrProf) {
      const inputAlunoHidden = form.querySelector('.input-aluno');
      if (!inputAlunoHidden.value) {
        alert('Por favor, selecione um aluno válido (pela Turma ou por Número Interno).');
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
        return;
      }
    }

    try {
      const formData = new FormData(form);

      // Processar upload de ficheiro se existir
      let relatorioUrl = formData.get('relatorio_url') || null;
      const relatorioFile = formData.get('relatorio_file');

      if (relatorioFile && relatorioFile.size > 0) {
        console.log('📤 Processando upload de ficheiro PAP (aluno final)...');
        try {
          const fileName = `${Date.now()}_${relatorioFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')} `;
          await db.uploadFile(relatorioFile, fileName);
          const url = await db.getFileUrl(fileName);
          relatorioUrl = url;
          console.log('✅ Ficheiro enviado com sucesso:', url);
        } catch (uploadError) {
          console.error('❌ Erro no upload:', uploadError);
          alert('Erro ao fazer upload do relatório: ' + (uploadError.message || 'Erro desconhecido'));
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
          return;
        }
      }

      const projectData = {
        titulo: formData.get('titulo') || '',
        tipo: 'PAP',
        ano: String(formData.get('ano') || ''),
        trienio: formData.get('trienio') || null,
        turma: formData.get('turma') || null,
        aluno: formData.get('aluno') || '',
        aluno_email: formData.get('aluno_email') || null,
        aluno_curso: formData.get('aluno_curso') || null,
        area: formData.get('area') || null,
        descricao: formData.get('descricao') || null,
        relatorio_url: relatorioUrl,
        nota: formData.get('nota') !== '' ? formData.get('nota') : null
      };

      await db.createProject(projectData);
      form.reset();
      alert('PAP criada com sucesso!');
      location.hash = '/paps';
    } catch (error) {
      console.error('❌ Erro ao criar PAP:', error);
      alert('Erro ao submeter PAP: ' + (error.message || 'Erro desconhecido'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
}

// Criar FCT (Aluno Final)
function renderCreateFCT(container) {
  if (state.role !== 'admin' && state.role !== 'professor') {
    container.innerHTML = '<div class="alert alert-danger">Acesso negado. Apenas professores ou administradores podem criar FCTs.</div>';
    return;
  }

  const isAdminOrProf = state.role === 'admin' || state.role === 'professor';

  container.innerHTML = `
  <div class="card shadow-sm border-0">
    <div class="card-body p-4">
      <h2 class="mb-4 fw-bold">Criar Nova FCT</h2>
      <form id="create-fct-form" class="row g-3">
        <div class="col-12">
          <label class="form-label fw-bold">Título do Projeto</label>
          <input required class="form-control" name="titulo" placeholder="Título do projeto">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Curso</label>
          <select required class="form-select" name="aluno_curso">${cursoOptions()}</select>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Área Projeto</label>
          <select required class="form-select" name="area">${areaOptions()}</select>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold">Triénio</label>
          <select required class="form-select" name="trienio">${trienioOptions()}</select>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold">Ano Letivo</label>
          <select required class="form-select" name="ano">${anoLetivoOptions()}</select>
        </div>
        <div class="col-md-4">
          <label class="form-label fw-bold">Nota Final</label>
          <select class="form-select" name="nota">
            <option value="">Sem nota</option>
            ${Array.from({ length: 21 }, (_, i) => `<option value="${i}">${i}</option>`).join('')}
          </select>
        </div>
        ${isAdminOrProf ? `
        <!-- Integração direta do selecionador de Turmas para Admins -->
        <div class="col-md-6">
          <label class="form-label fw-bold">Turma</label>
          <select class="form-select sel-turma" required>
            <option value="">A carregar turmas...</option>
          </select>
          <input type="hidden" name="turma" class="hidden-turma">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Aluno</label>
          <select class="form-select sel-aluno" required>
            <option value="">Selecione a Turma primeiro...</option>
          </select>
          <input type="hidden" name="aluno" class="input-aluno">
          <input type="hidden" name="aluno_email" class="input-email">
        </div>
        ` : `
        <!-- Campos manuais para Alunos Finais -->
        <div class="col-md-6">
          <label class="form-label fw-bold">Nome do Aluno</label>
          <input required class="form-control input-aluno" name="aluno" placeholder="Nome do aluno" value="${state.user?.user_metadata?.nome || ''}" readonly>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Turma (Manual)</label>
          <input class="form-control" name="turma" placeholder="Turma (ex: 12ºA)">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Email do Aluno</label>
          <input type="email" class="form-control input-email" name="aluno_email" placeholder="Email do aluno" value="${state.user?.email || ''}" readonly>
        </div>
        `}
        <div class="col-12">
          <label class="form-label fw-bold">Descrição / Ideia do Projeto</label>
          <textarea required class="form-control" name="descricao" rows="5" placeholder="Descrição detalhada do projeto"></textarea>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">URL do Relatório</label>
          <input class="form-control" name="relatorio_url" placeholder="URL do relatório (opcional)">
        </div>
        <div class="col-md-6">
          <label class="form-label fw-bold">Carregar Ficheiro</label>
          <input class="form-control" type="file" name="relatorio_file" accept=".pdf,.doc,.docx,.ppt,.pptx" />
        </div>
        <div class="col-12 mt-4 text-end">
          <button class="btn btn-info text-white btn-lg px-5 rounded-pill" type="submit">Criar FCT</button>
        </div>
      </form>
    </div>
    </div>
  `;

  const form = container.querySelector('#create-fct-form');
  if (isAdminOrProf) {
    setupCascadingSelects(form);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'A submeter...';

    // RE-ATIVAR campos desativados para que o FormData os consiga ler!
    const disabledFields = Array.from(form.querySelectorAll(':disabled'));
    disabledFields.forEach(f => f.disabled = false);

    try {
      const formData = new FormData(form);

      // Processar upload de ficheiro se existir
      let relatorioUrl = formData.get('relatorio_url') || null;
      const relatorioFile = formData.get('relatorio_file');

      if (relatorioFile && relatorioFile.size > 0) {
        console.log('📤 Processando upload de ficheiro FCT (aluno final)...');
        try {
          const fileName = `${Date.now()}_${relatorioFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')} `;
          await db.uploadFile(relatorioFile, fileName);
          const url = await db.getFileUrl(fileName);
          relatorioUrl = url;
          console.log('✅ Ficheiro enviado com sucesso:', url);
        } catch (uploadError) {
          console.error('❌ Erro no upload:', uploadError);
          alert('Erro ao fazer upload do relatório: ' + (uploadError.message || 'Erro desconhecido'));
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
          return;
        }
      }

      const projectData = {
        titulo: formData.get('titulo') || '',
        tipo: 'FCT',
        ano: String(formData.get('ano') || ''),
        trienio: formData.get('trienio') || null,
        turma: formData.get('turma') || null,
        aluno: formData.get('aluno') || '',
        aluno_email: formData.get('aluno_email') || null,
        aluno_curso: formData.get('aluno_curso') || null,
        area: formData.get('area') || null,
        descricao: formData.get('descricao') || null,
        relatorio_url: relatorioUrl,
        nota: formData.get('nota') !== '' ? formData.get('nota') : null
      };

      await db.createProject(projectData);
      form.reset();
      alert('FCT criada com sucesso!');
      location.hash = '/fcts';
    } catch (error) {
      console.error('❌ Erro ao criar FCT:', error);
      alert('Erro ao submeter FCT: ' + (error.message || 'Erro desconhecido'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
}

function renderTurmasManagement(container) {
  if (state.role !== 'admin' && state.role !== 'professor') {
    location.hash = '/';
    return;
  }

  container.innerHTML = `
    <div class="admin-panel mt-4">
      <div class="d-flex justify-content-between align-items-center mb-4">
        <h2>Gestão de Turmas</h2>
        ${state.role === 'admin' ? '<button class="btn btn-primary" id="btn-show-create-turma">Nova Turma</button>' : ''}
      </div>
      ${state.role === 'professor' ? '<p class="text-muted small mb-3">Só vê e gere as turmas às quais está vinculado/a. Contacte o administrador para novos acessos.</p>' : ''}

      <!-- Loading State -->
      <div id="turmas-loading" class="text-center py-5">
        <div class="spinner-border text-primary" role="status"></div>
      </div>

      <!-- Conteúdo principal -->
      <div id="turmas-content" class="d-none">
        <div class="row g-4" id="turmas-list"></div>
      </div>
    </div>

    <!-- Modal Nova/Editar Turma -->
    <div class="modal fade" id="turmaModal" tabindex="-1">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="turmaModalLabel">Nova Turma</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <form id="turma-form">
              <input type="hidden" name="id">
              <div class="mb-3">
                <label class="form-label">Nome da Turma (Ex: 12º A)</label>
                <input type="text" class="form-control" name="nome" required>
              </div>
              <div class="mb-3">
                <label class="form-label">Curso</label>
                <select class="form-select" name="curso" required>
                  <option value="">Selecione um curso...</option>
                  ${state.metadata.cursos.map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label">Ano Letivo</label>
                <select class="form-select" name="ano_letivo" required>
                  ${state.metadata.anosLetivos.map(a => `<option value="${a}">${a}</option>`).join('')}
                </select>
              </div>
              <div class="text-end mt-4">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btn-save-turma">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Projetos do Aluno -->
    <div class="modal fade" id="studentProjectsModal" tabindex="-1">
      <div class="modal-dialog modal-lg">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Projetos de: <span id="modal-student-name">...</span></h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div id="modal-projects-loading" class="text-center py-4 d-none">
              <div class="spinner-border text-primary" role="status"></div>
            </div>
            <div id="modal-projects-list"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  let turmas = [];
  let allAlunos = []; // Lista mestre
  let alunosPorTurma = {};

  const loadData = async () => {
    try {
      container.querySelector('#turmas-loading').classList.remove('d-none');
      container.querySelector('#turmas-content').classList.add('d-none');

      // Carregar tudo em paralelo
      const [turmasData, masterAlunos] = await Promise.all([
        db.getTurmas(getTurmasAccessOpts()),
        db.getAllAlunos()
      ]);

      turmas = turmasData;
      allAlunos = masterAlunos;
      alunosPorTurma = {};

      // Carregar associações de cada turma
      await Promise.all(turmas.map(async t => {
        alunosPorTurma[t.id] = await db.getAlunosByTurma(t.id);
      }));

      renderList();
    } catch (e) {
      alert('Erro ao carregar turmas: ' + e.message);
    } finally {
      const loading = container.querySelector('#turmas-loading');
      const content = container.querySelector('#turmas-content');
      if (loading) loading.classList.add('d-none');
      if (content) content.classList.remove('d-none');
    }
  };

  const renderList = () => {
    const listWrap = container.querySelector('#turmas-list');
    if (!listWrap) return;

    if (turmas.length === 0) {
      const msg = state.role === 'professor'
        ? 'Não tem turmas atribuídas. Peça ao administrador para o/a vincular às turmas corretas.'
        : 'Sem turmas registadas.';
      listWrap.innerHTML = `<div class="col-12"><div class="alert alert-info">${msg}</div></div>`;
      return;
    }

    const groupedTurmas = {};
    turmas.forEach(t => {
      if (!groupedTurmas[t.ano_letivo]) groupedTurmas[t.ano_letivo] = [];
      groupedTurmas[t.ano_letivo].push(t);
    });

    const anosKeys = Object.keys(groupedTurmas).sort((a, b) => b.localeCompare(a));

    listWrap.innerHTML = anosKeys.map(ano => `
      <div class="col-12 mt-4 mb-3">
        <h4 class="fw-bold text-primary border-bottom pb-2">Turmas do Ano Letivo: ${ano}</h4>
      </div>
      <div class="col-12">
        <div class="accordion" id="accordion-${ano.replace(/\//g, '-')}" style="border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
          ${groupedTurmas[ano].map((t, idx) => `
          <div class="accordion-item border-0 border-bottom">
            <h2 class="accordion-header">
              <button class="accordion-button collapsed py-3" type="button" data-bs-toggle="collapse" data-bs-target="#collapse-${t.id}">
                <div class="d-flex justify-content-between align-items-center w-100 me-3">
                  <div>
                    <span class="fw-bold me-2">${t.nome}</span>
                    <span class="text-muted small d-none d-md-inline">${t.curso}</span>
                  </div>
                  <span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle rounded-pill">
                    ${alunosPorTurma[t.id]?.length || 0} Alunos
                  </span>
                </div>
              </button>
            </h2>
            <div id="collapse-${t.id}" class="accordion-collapse collapse" data-bs-parent="#accordion-${ano.replace(/\//g, '-')}">
              <div class="accordion-body bg-light-subtle">
                <div class="d-flex justify-content-between align-items-center mb-3">
                  <h6 class="fw-bold m-0">Lista de Alunos</h6>
                  <div class="d-flex gap-2">
                    <button class="btn btn-sm btn-outline-primary btn-edit-turma" data-id="${t.id}">Editar Turma</button>
                    ${state.role === 'admin' ? `<button class="btn btn-sm btn-outline-danger btn-del-turma" data-id="${t.id}">Eliminar Turma</button>` : ''}
                  </div>
                </div>
                
                <div class="table-responsive bg-white rounded border mb-3">
                  <table class="table table-sm table-hover align-middle mb-0">
                    <thead class="table-light">
                      <tr>
                        <th class="ps-3">Nome do Aluno</th>
                        <th class="text-end pe-3">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${(alunosPorTurma[t.id] || []).map(a => `
                        <tr>
                          <td class="ps-3">
                            <a href="javascript:void(0)" class="text-decoration-none view-student-projects fw-semibold" 
                               data-id="${a.id}" data-nome="${a.nome}" data-email="${a.email || ''}">
                               ${a.nome}
                            </a>
                            ${a.numero ? `<span class="badge bg-secondary ms-1">Nº ${a.numero}</span>` : ''}
                          </td>
                          <td class="text-end pe-3">
                            <button class="btn btn-sm text-danger p-0" data-remove-aluno="${a.id}" data-turma="${t.id}" title="Remover da turma">&times;</button>
                          </td>
                        </tr>
                      `).join('')}
                      ${(alunosPorTurma[t.id] || []).length === 0 ? '<tr><td colspan="2" class="text-center py-3 text-muted">Sem alunos associados.</td></tr>' : ''}
                    </tbody>
                  </table>
                </div>

                <div class="p-3 bg-white border rounded">
                  <h6 class="small fw-bold mb-2 text-muted">Adicionar Aluno à Turma</h6>
                  <form class="add-aluno-to-turma-form" data-turma="${t.id}">
                    <div class="input-group input-group-sm">
                      <select class="form-select" name="aluno_id" required>
                        <option value="">Selecionar Aluno...</option>
                        ${allAlunos
                          .filter(a => !alunosPorTurma[t.id]?.some(existing => existing.id === a.id))
                          .map(a => `<option value="${a.id}">${a.nome} (Nº ${a.numero})</option>`).join('')}
                      </select>
                      <button class="btn btn-primary" type="submit">Adicionar</button>
                    </div>
                    <div class="mt-2 text-end">
                      <small><a href="#/alunos" class="text-decoration-none">+ Criar novo aluno no registo</a></small>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
          `).join('')}
        </div>
      </div>
    `).join('');

    // Handlers
    listWrap.querySelectorAll('.view-student-projects').forEach(link => {
      link.addEventListener('click', async (e) => {
        e.preventDefault();
        const name = link.getAttribute('data-nome');
        const email = link.getAttribute('data-email');
        
        const modalEl = container.querySelector('#studentProjectsModal');
        const nameSpan = modalEl.querySelector('#modal-student-name');
        const loadingDiv = modalEl.querySelector('#modal-projects-loading');
        const listDiv = modalEl.querySelector('#modal-projects-list');
        
        nameSpan.textContent = name;
        listDiv.innerHTML = '';
        loadingDiv.classList.remove('d-none');
        
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
        
        try {
          const projects = await db.getProjectsByStudent(name, email);
          loadingDiv.classList.add('d-none');
          
          if (projects.length === 0) {
            listDiv.innerHTML = '<div class="alert alert-light text-center">Nenhum projeto encontrado para este aluno.</div>';
            return;
          }
          
          listDiv.innerHTML = `
            <div class="table-responsive">
              <table class="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Tipo</th>
                    <th>Ano</th>
                    <th>Nota</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${projects.map(p => `
                    <tr>
                      <td><div class="fw-bold text-truncate" style="max-width: 250px">${p.titulo}</div></td>
                      <td><span class="badge bg-info text-white">${p.tipo}</span></td>
                      <td>${p.ano}</td>
                      <td>${p.nota != null && p.nota !== '' ? p.nota : '—'}</td>
                      <td>
                         <a href="#/projeto?id=${encodeURIComponent(p.id)}" class="btn btn-sm btn-outline-secondary" data-bs-dismiss="modal">Ver</a>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
        } catch (err) {
          loadingDiv.classList.add('d-none');
          listDiv.innerHTML = `<div class="alert alert-danger">Erro ao carregar projetos: ${err.message}</div>`;
        }
      });
    });

    listWrap.querySelectorAll('.add-aluno-to-turma-form').forEach(form => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const turmaId = form.getAttribute('data-turma');
        const alunoId = form.querySelector('[name="aluno_id"]').value;
        if (!alunoId) return;
        
        try {
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          
          await db.addAlunoToTurma(alunoId, turmaId);
          await loadData(); // Refresh total
        } catch (err) {
          alert('Erro ao associar aluno: ' + err.message);
          form.querySelector('button[type="submit"]').disabled = false;
        }
      });
    });

    listWrap.querySelectorAll('[data-remove-aluno]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const alunoId = btn.getAttribute('data-remove-aluno');
        const turmaId = btn.getAttribute('data-turma');
        if (!confirm('Deseja remover este aluno da turma?')) return;
        
        btn.disabled = true;
        try {
          await db.removeAlunoFromTurma(alunoId, turmaId);
          await loadData();
        } catch (err) {
          alert('Erro: ' + err.message);
          btn.disabled = false;
        }
      });
    });

    listWrap.querySelectorAll('.btn-del-turma').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Deseja eliminar esta turma? Esta ação removerá as associações dos alunos (não apaga os alunos do registo).')) return;
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        try {
          await db.deleteTurma(id);
          await loadData();
        } catch (err) {
          alert('Erro: ' + err.message);
          btn.disabled = false;
        }
      });
    });

    listWrap.querySelectorAll('.btn-edit-turma').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const turma = turmas.find(t => String(t.id) === String(id));
        if (turma) {
          const form = container.querySelector('#turma-form');
          form.reset();
          form.querySelector('[name="id"]').value = turma.id;
          form.querySelector('[name="nome"]').value = turma.nome;
          form.querySelector('[name="curso"]').value = turma.curso;
          form.querySelector('[name="ano_letivo"]').value = turma.ano_letivo;
          
          container.querySelector('#turmaModalLabel').textContent = 'Editar Turma';
          const modal = bootstrap.Modal.getOrCreateInstance(container.querySelector('#turmaModal'));
          modal.show();
        }
      });
    });
  };

  // Setup form Nova/Editar Turma
  const formTurma = container.querySelector('#turma-form');
  const modalTurmaEl = container.querySelector('#turmaModal');
  const modalTurma = bootstrap.Modal.getOrCreateInstance(modalTurmaEl);

  const btnCreateTurma = container.querySelector('#btn-show-create-turma');
  if (btnCreateTurma) {
    btnCreateTurma.addEventListener('click', () => {
      formTurma.reset();
      formTurma.querySelector('[name="id"]').value = '';
      container.querySelector('#turmaModalLabel').textContent = 'Nova Turma';
      modalTurma.show();
    });
  }

  if (formTurma) {
    formTurma.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = formTurma.querySelector('button[type="submit"]');
      const formData = new FormData(formTurma);
      const id = formData.get('id');
      
      const turmaData = {
        nome: formData.get('nome'),
        curso: formData.get('curso'),
        ano_letivo: formData.get('ano_letivo')
      };

      try {
        btn.disabled = true;
        if (id) {
          await db.updateTurma(id, turmaData);
        } else {
          await db.createTurma(turmaData);
        }
        
        modalTurma.hide();
        formTurma.reset();
        await loadData();
      } catch (err) {
        alert('Erro ao guardar turma: ' + err.message);
      } finally {
        btn.disabled = false;
      }
    });
  }

  loadData();
}

function renderConfiguracoes(container) {
  if (state.role !== 'admin') {
    location.hash = '/';
    return;
  }

  container.innerHTML = `
    <div class="admin-panel mt-4">
      <h2 class="mb-4">Opções do Sistema</h2>
      <p class="text-muted mb-4">Efetue a gestão das listas e campos usados nos projetos (Cursos, Áreas, Anos, etc).</p>
      <div class="row g-4" id="metadata-panel">
        <div class="col-12 text-center py-4">
          <div class="spinner-border text-primary" role="status"></div>
        </div>
      </div>
    </div>
  `;

  const sections = [
    { key: 'cursos', label: 'Cursos' },
    { key: 'trienios', label: 'Triénios' },
    { key: 'areas', label: 'Áreas' },
    { key: 'anosLetivos', label: 'Anos Letivos' }
  ];

  const renderMetadataPanel = () => {
    const metaWrap = container.querySelector('#metadata-panel');
    if (!metaWrap) return;

    metaWrap.innerHTML = sections.map(s => `
      <div class="col-12 col-md-6">
        <div class="card h-100 shadow-sm border-0">
          <div class="card-body">
            <h5 class="fw-bold mb-3">${s.label}</h5>
            <div class="list-group list-group-flush mb-3" style="max-height: 200px; overflow-y: auto;">
              ${state.metadata[s.key].map((val) => `
                <div class="list-group-item d-flex justify-content-between align-items-center">
                  <span>${val}</span>
                  <button class="btn btn-sm text-danger p-0 fw-bold border-0 bg-transparent" style="font-size: 1.2rem;"
                    data-del-meta="${s.key}" data-val="${val.replace(/"/g, '&quot;')}">&times;</button>
                </div>
              `).join('')}
            </div>
            <div class="input-group">
              <input type="text" class="form-control" id="add-${s.key}" placeholder="Adicionar..." />
              <button class="btn btn-primary" data-add-meta="${s.key}">Adicionar</button>
            </div>
          </div>
        </div>
      </div>
    `).join('');

    // --- ADD handler ---
    metaWrap.querySelectorAll('[data-add-meta]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const key = btn.getAttribute('data-add-meta');
        const input = metaWrap.querySelector(`#add-${key}`);
        const val = input.value.trim();
        if (!val) return;

        btn.disabled = true;
        const orig = btn.textContent;
        btn.textContent = '...';
        try {
          await db.addMetadataOption(key, val);
          // Reload from DB so state is in sync
          const fresh = await db.getMetadata();
          state.metadata = { ...state.metadata, ...fresh };
          renderMetadataPanel();
        } catch (err) {
          alert('Erro ao adicionar: ' + (err.message || err));
          btn.disabled = false;
          btn.textContent = orig;
        }
      });
    });

    // --- DELETE handler ---
    metaWrap.querySelectorAll('[data-del-meta]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const key = btn.getAttribute('data-del-meta');
        const val = btn.getAttribute('data-val');
        if (!confirm(`Tem a certeza que deseja remover "${val}"?`)) return;

        btn.disabled = true;
        try {
          await db.deleteMetadataOption(key, val);
          // Reload from DB
          const fresh = await db.getMetadata();
          state.metadata = { ...state.metadata, ...fresh };
          renderMetadataPanel();
        } catch (err) {
          alert('Erro ao remover: ' + (err.message || err));
          btn.disabled = false;
        }
      });
    });
  };

  // Load fresh metadata from DB before rendering
  db.getMetadata().then(fresh => {
    state.metadata = { ...state.metadata, ...fresh };
    renderMetadataPanel();
  }).catch(err => {
    const metaWrap = container.querySelector('#metadata-panel');
    if (metaWrap) {
      metaWrap.innerHTML = `<div class="col-12"><div class="alert alert-danger">Erro ao carregar metadados: ${err.message || err}</div></div>`;
    }
  });
}

function renderAlunosManagement(container) {
  if (state.role !== 'admin' && state.role !== 'professor') {
    location.hash = '/';
    return;
  }

  container.innerHTML = `
    <div class="admin-panel mt-4">
      <div class="d-flex justify-content-between align-items-center mb-4">
        <h2>Registo de Alunos</h2>
        <div class="d-flex gap-2 flex-wrap">
          <button class="btn btn-primary" id="btn-novo-aluno">Novo Aluno</button>
          ${state.role === 'admin' ? '<button class="btn btn-outline-primary" id="btn-criar-contas-falta">Criar contas em falta</button>' : ''}
        </div>
      </div>

      <p class="text-muted small mb-3">
        A conta de login é associada ao registo do aluno pelo <strong>mesmo email</strong>
        (em Utilizadores e aqui). Se o email for diferente, aparece como «Sem conta de login».
      </p>

      <div class="card shadow-sm mb-4">
        <div class="card-body">
          <div class="input-group">
            <span class="input-group-text bg-white">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-search text-muted" viewBox="0 0 16 16">
                <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z"/>
              </svg>
            </span>
            <input type="text" id="search-alunos" class="form-control border-start-0" placeholder="Procurar por nome, email ou número...">
          </div>
        </div>
      </div>

      <div id="alunos-loading" class="text-center py-5">
        <div class="spinner-border text-primary" role="status"></div>
      </div>

      <div id="alunos-content" class="d-none">
        <div class="table-responsive">
          <table class="table table-hover align-middle bg-white rounded shadow-sm">
            <thead class="table-light">
              <tr>
                <th>Nº</th>
                <th>Nome</th>
                <th>Email</th>
                <th class="text-end">Ações</th>
              </tr>
            </thead>
            <tbody id="alunos-tbody"></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal Novo/Editar Aluno -->
    <div class="modal fade" id="alunoModal" tabindex="-1">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="alunoModalLabel">Novo Aluno</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <form id="aluno-form">
              <input type="hidden" name="id">
              <div class="mb-3">
                <label class="form-label">Número Interno</label>
                <input type="text" class="form-control" name="numero" required>
              </div>
              <div class="mb-3">
                <label class="form-label">Nome Completo</label>
                <input type="text" class="form-control" name="nome" required>
              </div>
              <div class="mb-3">
                <label class="form-label">Email</label>
                <input type="email" class="form-control" name="email" required>
                <small class="text-muted">O aluno deve usar este email para ver os seus documentos.</small>
              </div>
              <div class="text-end mt-4">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btn-save-aluno">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  `;

  let allAlunos = [];
  let userEmailsCache = new Set();

  const sortAlunos = (list) => [...list].sort((a, b) => {
    const na = parseInt(String(a.numero || '').replace(/\D/g, ''), 10);
    const nb = parseInt(String(b.numero || '').replace(/\D/g, ''), 10);
    if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
    return (a.nome || '').localeCompare(b.nome || '', 'pt');
  });

  const modalEl = container.querySelector('#alunoModal');
  const modal = new bootstrap.Modal(modalEl);
  const form = container.querySelector('#aluno-form');

  const loadAlunos = async () => {
    try {
      container.querySelector('#alunos-loading').classList.remove('d-none');
      container.querySelector('#alunos-content').classList.add('d-none');
      
      const [alunos, registeredEmails] = await Promise.all([
        db.getAllAlunos(),
        db.getRegisteredEmails()
      ]);
      
      allAlunos = sortAlunos(alunos);
      userEmailsCache = registeredEmails;
      
      renderAlunosTable(allAlunos, userEmailsCache);
    } catch (e) {
      alert('Erro ao carregar alunos: ' + e.message);
    } finally {
      const loading = container.querySelector('#alunos-loading');
      const content = container.querySelector('#alunos-content');
      if (loading) loading.classList.add('d-none');
      if (content) content.classList.remove('d-none');
    }
  };

  const renderAlunosTable = (alunos, userEmails = new Set()) => {
    const tbody = container.querySelector('#alunos-tbody');
    if (!tbody) return;

    if (alunos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">Nenhum aluno encontrado.</td></tr>';
      return;
    }

    tbody.innerHTML = alunos.map(a => {
      const emailNorm = (a.email || '').trim().toLowerCase();
      const hasAccount = emailNorm && userEmails.has(emailNorm);
      return `
      <tr>
        <td><span class="badge bg-secondary">Nº ${a.numero || '---'}</span></td>
        <td>
          <div class="fw-bold">${a.nome}</div>
          ${a.curso ? `<div class="text-muted small">${a.curso}</div>` : ''}
          ${hasAccount 
            ? '<span class="badge bg-success-subtle text-success border border-success-subtle mt-1" style="font-size: 0.7rem">Com conta</span>' 
            : (a.email ? '<span class="badge bg-light text-muted border mt-1" style="font-size: 0.7rem">Sem conta de login</span>' : '')}
        </td>
        <td>${a.email || '<span class="text-muted">—</span>'}</td>
        <td class="text-end">
          ${a.email && !hasAccount ? `<button class="btn btn-sm btn-info text-white btn-sync-one" data-id="${a.id}">Criar Conta</button>` : ''}
          <button class="btn btn-sm btn-outline-primary btn-edit-aluno" data-id="${a.id}">Editar</button>
          <button class="btn btn-sm btn-outline-danger btn-del-aluno" data-id="${a.id}">Eliminar</button>
        </td>
      </tr>
    `}).join('');

    // Eventos
    tbody.querySelectorAll('.btn-edit-aluno').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const aluno = allAlunos.find(x => String(x.id) === String(id));
        if (aluno) {
          form.reset();
          form.querySelector('[name="id"]').value = aluno.id;
          form.querySelector('[name="numero"]').value = aluno.numero || '';
          form.querySelector('[name="nome"]').value = aluno.nome;
          form.querySelector('[name="email"]').value = aluno.email || '';
          container.querySelector('#alunoModalLabel').textContent = 'Editar Aluno';
          modal.show();
        }
      });
    });

    tbody.querySelectorAll('.btn-del-aluno').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (confirm('Tem a certeza que deseja eliminar este aluno? Esta ação removerá o aluno de todas as turmas.')) {
          try {
            await db.deleteMasterAluno(id);
            loadAlunos();
          } catch (e) {
            alert('Erro ao eliminar aluno: ' + e.message);
          }
        }
      });
    });

    tbody.querySelectorAll('.btn-sync-one').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const aluno = allAlunos.find(x => String(x.id) === String(id));
        if (!aluno?.email) {
          alert('Defina um email no registo do aluno antes de criar a conta.');
          return;
        }
        const password = prompt(
          `Palavra-passe inicial para ${aluno.email}:`,
          'aluno123'
        );
        if (!password) return;

        btn.disabled = true;
        btn.textContent = '...';
        try {
          const res = await db.syncStudentAccount(aluno, password);
          if (res?.alreadyExists) {
            alert(`Já existe conta com o email ${aluno.email}.`);
          } else {
            alert(`Conta criada com o email ${aluno.email}.\nPalavra-passe: ${res.temporaryPassword || password}`);
          }
          loadAlunos();
        } catch (e) {
          alert('Erro ao criar conta: ' + e.message);
          btn.disabled = false;
          btn.textContent = 'Criar Conta';
        }
      });
    });
  };

  // Search
  container.querySelector('#search-alunos').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const filtered = allAlunos.filter(a => 
      a.nome.toLowerCase().includes(q) || 
      (a.email && a.email.toLowerCase().includes(q)) || 
      (a.numero && a.numero.toString().includes(q))
    );
    renderAlunosTable(filtered, userEmailsCache);
  });

  const btnCriarContas = container.querySelector('#btn-criar-contas-falta');
  if (btnCriarContas) {
    btnCriarContas.addEventListener('click', async () => {
      const password = prompt(
        'Palavra-passe inicial para TODOS os alunos sem conta (mesmo email do registo):',
        'aluno123'
      );
      if (!password) return;
      if (!confirm('Criar conta de login para todos os alunos que ainda não têm?')) return;

      btnCriarContas.disabled = true;
      const originalText = btnCriarContas.textContent;
      btnCriarContas.textContent = 'A criar contas...';

      try {
        const res = await db.createAllMissingStudentAccounts(password);
        let msg = `Contas criadas: ${res.created}`;
        if (res.alreadyExists) msg += `\nJá existiam: ${res.alreadyExists}`;
        msg += `\nPalavra-passe: ${res.password}`;
        if (res.errors.length) {
          msg += `\n\nErros (${res.errors.length}):\n` + res.errors
            .slice(0, 5)
            .map(e => `${e.nome} (${e.email}): ${e.message}`)
            .join('\n');
        }
        alert(msg);
        loadAlunos();
      } catch (e) {
        alert('Erro: ' + e.message);
      } finally {
        btnCriarContas.disabled = false;
        btnCriarContas.textContent = originalText;
      }
    });
  }

  // Novo Aluno
  container.querySelector('#btn-novo-aluno').addEventListener('click', () => {
    form.reset();
    form.querySelector('[name="id"]').value = '';
    container.querySelector('#alunoModalLabel').textContent = 'Novo Aluno';
    modal.show();
  });


  // Form Submit
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const id = formData.get('id');
    const alunoData = {
      nome: formData.get('nome'),
      email: formData.get('email'),
      numero: formData.get('numero')
    };

    const btn = container.querySelector('#btn-save-aluno');
    btn.disabled = true;
    btn.textContent = 'A guardar...';

    try {
      let res;
      if (id) {
        res = await db.updateMasterAluno(id, alunoData);
      } else {
        res = await db.createMasterAluno(alunoData);
        if (res.syncStatus === 'already_exists') {
          alert('Aluno criado com sucesso, mas o email já estava associado a uma conta existente.');
        } else if (res.syncStatus === 'error') {
          alert('Aluno criado, mas ocorreu um erro ao criar a conta de acesso. Pode tentar criar manualmente na lista.');
        }
      }
      modal.hide();
      loadAlunos();
    } catch (err) {
      alert('Erro ao guardar aluno: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Guardar';
    }
  });

  loadAlunos();
}

// Inicialização
startApp();
