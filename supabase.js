import { createClient } from '@supabase/supabase-js'
import { SUPABASE_CONFIG } from './config.js'

// Usar configuração local (import.meta.env não está disponível no navegador sem Vite)
const supabaseUrl = SUPABASE_CONFIG.url
const supabaseKey = SUPABASE_CONFIG.anonKey

console.log('🔧 Configuração Supabase:', {
  url: supabaseUrl,
  key: supabaseKey ? 'Configurada' : 'Não encontrada'
});

export const supabase = createClient(supabaseUrl, supabaseKey)

// Funções de autenticação
export const auth = {
  async signIn(tipo, senha) {
    console.log('🔐 Tentativa de login:', { tipo, senha: '***' });

    const emailMap = {
      'admin': 'admin@pap.local',
      'professor': 'professor@pap.local',
      'aluno_inicial': 'aluno.inicial@pap.local',
      'aluno_final': 'aluno.final@pap.local'
    }

    const senhaMap = {
      'admin': 'admin123',
      'professor': 'prof123',
      'aluno_inicial': 'inic123',
      'aluno_final': 'final123'
    }

    const email = emailMap[tipo]
    const expectedPassword = senhaMap[tipo]

    if (!email) {
      throw new Error('❌ Tipo de utilizador inválido. Escolha: admin, professor, aluno_inicial ou aluno_final')
    }

    if (senha !== expectedPassword) {
      throw new Error(`❌ Palavra-passe incorreta para ${tipo}. Use: ${expectedPassword}`)
    }

    console.log('✅ Credenciais válidas, a tentar login no Supabase...');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: expectedPassword
    })

    if (error) {
      console.error('❌ Erro Supabase Auth:', error);
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('❌ Credenciais inválidas no Supabase. Verifique se o utilizador existe na base de dados.')
      } else if (error.message.includes('Email not confirmed')) {
        throw new Error('❌ Email não confirmado. Verifique as configurações de autenticação no Supabase.')
      } else {
        throw new Error(`❌ Erro de autenticação: ${error.message}`)
      }
    }

    console.log('✅ Login bem-sucedido:', data.user?.email);
    return data
  },

  async signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  async getSession() {
    try {
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error) {
        console.error('❌ Erro ao obter sessão:', error);
        throw error
      }
      console.log('📋 Sessão atual:', session ? 'Ativa' : 'Inativa');
      return session
    } catch (error) {
      console.error('❌ Erro ao verificar sessão:', error);
      throw error
    }
  },

  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange(callback)
  }
}

// Funções de base de dados
export const db = {
  async getProjects() {
    // Usar a tabela projects (unificada)
    // Obter TODOS os projetos usando paginação
    let allProjects = [];
    let page = 0;
    const pageSize = 1000; // Máximo do Supabase
    let hasMore = true;
    let totalCount = 0;

    console.log('📥 Carregando projetos com paginação...');

    while (hasMore) {
      console.log(`📥 Carregando página ${page + 1}...`);

      const { data, error, count } = await supabase
        .from('projects')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        console.error('❌ Erro ao carregar projetos (página ' + (page + 1) + '):', error);
        console.error('❌ Código do erro:', error.code);
        console.error('❌ Mensagem do erro:', error.message);
        console.error('❌ Detalhes do erro:', error.details);
        console.error('❌ Hint do erro:', error.hint);

        // Se for erro de RLS, dar mensagem mais clara
        if (error.code === '42501' || error.message?.includes('row-level security') || error.message?.includes('RLS')) {
          console.error('🔒 ERRO DE RLS DETECTADO!');
          console.error('🔒 Execute o script FIX-VISUALIZACAO-ADMIN-ALUNO.sql no Supabase SQL Editor');
        }

        throw error;
      }

      if (count !== undefined && totalCount === 0) {
        totalCount = count;
        console.log('📊 Total de projetos na BD:', totalCount);
      }

      const pageData = data || [];
      allProjects = allProjects.concat(pageData);

      console.log(`✅ Página ${page + 1}: ${pageData.length} projetos (total: ${allProjects.length})`);

      // Se retornou menos que o tamanho da página, não há mais dados
      if (pageData.length < pageSize) {
        hasMore = false;
        console.log('✅ Todas as páginas carregadas');
      } else {
        page++;
      }
    }

    console.log('✅ Total de projetos carregados:', allProjects.length);

    // Verificar o role do utilizador atual para garantir a segurança das notas no lado do cliente
    let canSeeGrades = false;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
        if (profile && (profile.role === 'admin' || profile.role === 'professor')) {
          canSeeGrades = true;
        }
      }
    } catch (e) {
      console.warn('⚠️ Não foi possível verificar permissões para notas:', e);
    }

    // Mapear campos da tabela para o formato esperado pelo app
    console.log('📦 Dados brutos da tabela projects:', allProjects?.slice(0, 2));
    const mapped = (allProjects || []).map(p => {
      const mappedProject = {
        id: p.id || String(p.id),
        tipo: p.tipo || 'PAP',
        titulo: p.titulo || '',
        aluno: p.aluno || '',
        ano: p.ano || '',
        trienio: p.trienio || null,
        turma: p.turma || null,
        aluno_curso: p.aluno_curso || null,
        aluno_ano_letivo: p.aluno_ano_letivo || null,
        area: p.area || '',
        descricao: p.descricao || '',
        ideia: p.descricao || '',
        relatorioUrl: p.relatorio_url || p.relatorioUrl || null,
        relatorio_url: p.relatorio_url || p.relatorioUrl || null,
        nota: canSeeGrades ? (p.nota || null) : null,
        status: p.status || 'approved',
        created_by: p.created_by || null,
        created_at: p.created_at || null
      };
      return mappedProject;
    });
    console.log('📦 Projetos mapeados:', mapped.length, 'total');
    return mapped;
  },

  async getProjectsByStudent(name, email = null) {
    console.log('📥 Procurando projetos do aluno:', { name, email });
    let query = supabase.from('projects').select('*');

    if (email) {
      // Prioridade ao email se existir
      query = query.eq('aluno_email', email);
    } else {
      // Se não houver email, tenta pelo nome exato
      query = query.eq('aluno', name);
    }

    const { data, error } = await query.order('ano', { ascending: false });

    if (error) {
      console.error('❌ Erro ao procurar projetos do aluno:', error);
      throw error;
    }

    return (data || []).map(p => ({
      id: p.id,
      tipo: p.tipo,
      titulo: p.titulo,
      aluno: p.aluno,
      ano: p.ano,
      turma: p.turma,
      status: p.status,
      nota: p.nota,
      relatorio_url: p.relatorio_url
    }));
  },

  async createProject(projectData) {
    console.log('📝 Criando projeto:', projectData);

    const tipo = projectData.tipo || 'PAP';

    // Verificar autenticação
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('❌ Erro de autenticação:', authError);
      throw new Error('Utilizador não autenticado. Por favor, inicie sessão novamente.');
    }

    console.log('✅ Utilizador autenticado:', user.id, user.email);

    // Verificar permissões
    console.log('🔍 Verificando perfil do utilizador...');
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, role, nome')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('❌ Erro ao obter perfil:', profileError);
      console.error('❌ Código:', profileError.code);
      console.error('❌ Mensagem:', profileError.message);
      throw new Error('Erro ao verificar permissões: ' + (profileError.message || 'Perfil não encontrado'));
    }

    if (!profile) {
      console.error('❌ Perfil não encontrado para utilizador:', user.id);
      throw new Error('Perfil não encontrado. Por favor, contacte o administrador.');
    }

    console.log('👤 Perfil encontrado:', profile);
    console.log('👤 Role do utilizador:', profile.role);

    if (profile.role !== 'admin' && profile.role !== 'professor' && profile.role !== 'aluno'
        && profile.role !== 'aluno_final' && profile.role !== 'aluno_inicial') {
      throw new Error('Sem permissão para criar projetos.');
    }

    const insertData = {
      titulo: projectData.titulo || '',
      tipo: tipo,
      ano: projectData.ano || `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
      aluno: projectData.aluno || '',
      aluno_email: projectData.aluno_email || null,
      aluno_curso: projectData.aluno_curso || null,
      aluno_ano_letivo: projectData.aluno_ano_letivo || null,
      trienio: projectData.trienio || null,
      turma: projectData.turma || null,
      area: projectData.area || null,
      descricao: projectData.descricao || null,
      relatorio_url: projectData.relatorio_url || null,
      relatorio_path: projectData.relatorio_path || null,
      nota: projectData.nota !== undefined ? (projectData.nota !== '' ? parseInt(projectData.nota) : null) : null,
      status: 'approved',
      created_by: user.id
    };

    console.log('📤 Dados a inserir na base de dados:');
    console.log('  - Tipo:', insertData.tipo);
    console.log('  - Título:', insertData.titulo);
    console.log('  - Created by:', insertData.created_by);
    console.log('  - Role do utilizador:', profile.role);

    console.log('🚀 Tentando inserir projeto na base de dados...');
    const { data, error } = await supabase
      .from('projects')
      .insert([insertData])
      .select()
      .single()

    if (error) {
      console.error(`❌ Erro ao criar ${tipo}:`, error);
      console.error(`❌ Código:`, error.code);
      console.error(`❌ Mensagem:`, error.message);
      console.error(`❌ Detalhes:`, error.details);
      console.error(`❌ Hint:`, error.hint);
      console.error(`❌ Dados tentados:`, insertData);

      // Mensagens de erro mais específicas
      if (error.code === '42501' || error.message?.includes('row-level security')) {
        throw new Error('Erro de permissão RLS. Execute o script CORRIGIR-RLS-PROJECTS.sql no Supabase SQL Editor. Detalhes: ' + error.message);
      } else if (error.code === 'PGRST301' || error.message?.includes('permission denied')) {
        throw new Error('Sem permissão para criar projetos. Verifique se tem permissões de admin ou professor.');
      } else if (error.message?.includes('violates check constraint')) {
        throw new Error('Dados inválidos. Verifique se todos os campos obrigatórios estão preenchidos corretamente.');
      } else if (error.message?.includes('null value in column')) {
        throw new Error('Campos obrigatórios em falta. Por favor, preencha todos os campos marcados com *.');
      } else {
        throw new Error(`Erro ao criar ${tipo}: ${error.message || 'Erro desconhecido'} (Código: ${error.code || 'N/A'})`);
      }
    }

    console.log(`✅ ${tipo} criado com sucesso:`, data);

    return {
      id: data.id,
      tipo: data.tipo,
      titulo: data.titulo,
      aluno: data.aluno,
      ano: data.ano,
      trienio: data.trienio || null,
      turma: data.turma || null,
      aluno_curso: data.aluno_curso || null,
      aluno_ano_letivo: data.aluno_ano_letivo || null,
      area: data.area || '',
      descricao: data.descricao || '',
      ideia: data.descricao || '',
      relatorioUrl: data.relatorio_url || null,
      relatorio_url: data.relatorio_url || null,
      nota: data.nota || null,
      status: data.status
    };
  },

  async updateProject(id, updates) {
    console.log('✏️ Atualizando projeto:', id, updates);

    const { data: project, error: getError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single();

    if (getError || !project) {
      throw new Error('Projeto não encontrado');
    }

    const updateData = {};
    if (updates.titulo !== undefined) updateData.titulo = updates.titulo;
    if (updates.ano !== undefined) updateData.ano = updates.ano;
    if (updates.trienio !== undefined) updateData.trienio = updates.trienio;
    if (updates.turma !== undefined) updateData.turma = updates.turma;
    if (updates.aluno_curso !== undefined) updateData.aluno_curso = updates.aluno_curso;
    if (updates.aluno_ano_letivo !== undefined) updateData.aluno_ano_letivo = updates.aluno_ano_letivo;
    if (updates.area !== undefined) updateData.area = updates.area;
    if (updates.descricao !== undefined) updateData.descricao = updates.descricao;
    if (updates.relatorio_url !== undefined) updateData.relatorio_url = updates.relatorio_url;
    if (updates.nota !== undefined) updateData.nota = (updates.nota !== null && updates.nota !== '') ? parseInt(updates.nota) : null;

    const { data, error } = await supabase
      .from('projects')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error(`❌ Erro ao atualizar projeto:`, error);
      throw error;
    }

    console.log(`✅ Projeto atualizado com sucesso`);

    return {
      id: data.id,
      tipo: data.tipo,
      titulo: data.titulo,
      aluno: data.aluno,
      ano: data.ano,
      trienio: data.trienio || null,
      turma: data.turma || null,
      aluno_curso: data.aluno_curso || null,
      aluno_ano_letivo: data.aluno_ano_letivo || null,
      area: data.area || '',
      descricao: data.descricao || '',
      ideia: data.descricao || '',
      relatorioUrl: data.relatorio_url || null,
      relatorio_url: data.relatorio_url || null,
      nota: data.nota || null,
      status: data.status
    };
  },

  async deleteProject(id) {
    console.log('🗑️ Eliminando projeto:', id);
    console.log('📋 Tipo do ID:', typeof id);

    // Verificar se o ID é válido
    if (!id) {
      throw new Error('ID do projeto não fornecido');
    }

    // Verificar autenticação
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('❌ Erro de autenticação:', authError);
      throw new Error('Utilizador não autenticado. Por favor, inicie sessão novamente.');
    }

    console.log('✅ Utilizador autenticado:', user.id, user.email);

    // Verificar permissões usando a tabela utilizadores (conforme script SQL fornecido)
    console.log('🔍 Verificando permissões antes de eliminar...');
    const { data: utilizador, error: utilizadorError } = await supabase
      .from('utilizadores')
      .select('id, role, nome')
      .eq('id', user.id)
      .single();

    // Se não encontrar em utilizadores, tentar profiles (fallback)
    let role = null;
    let userProfile = null;

    if (utilizadorError || !utilizador) {
      console.log('⚠️ Não encontrado em utilizadores, tentando profiles...');
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, role, nome')
        .eq('id', user.id)
        .single();

      if (profileError) {
        console.error('❌ Erro ao buscar em profiles:', profileError);
      }

      if (profile) {
        role = profile.role;
        userProfile = profile;
        console.log('👤 Perfil encontrado em profiles:', profile);
      }
    } else {
      role = utilizador.role;
      userProfile = utilizador;
      console.log('👤 Utilizador encontrado:', utilizador);
    }

    if (!role || !userProfile) {
      console.error('❌ Role não encontrado para utilizador:', user.id);
      console.error('❌ Erro utilizadores:', utilizadorError);
      throw new Error('Perfil não encontrado. Por favor, contacte o administrador.');
    }

    console.log('👤 Role do utilizador:', role);
    console.log('👤 Perfil completo:', userProfile);

    // Verificar se tem permissão
    if (role !== 'admin' && role !== 'professor') {
      console.error('❌ Role não permitido:', role);
      throw new Error('Sem permissão para eliminar projetos. Apenas admins e professores podem eliminar.');
    }

    console.log('✅ Permissão confirmada. A eliminar projeto diretamente da base de dados...');

    // Eliminar diretamente da base de dados (sem verificar se existe primeiro para ser mais rápido)
    console.log('🚀 Executando DELETE direto na base de dados...');
    console.log('📋 ID do projeto:', id);
    console.log('📋 Tipo do ID:', typeof id);

    const { data, error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id)
      .select()

    if (error) {
      console.error(`❌ ERRO AO ELIMINAR PROJETO:`);
      console.error(`❌ Código:`, error.code);
      console.error(`❌ Mensagem:`, error.message);
      console.error(`❌ Detalhes:`, error.details);
      console.error(`❌ Hint:`, error.hint);
      console.error(`❌ ID tentado:`, id);
      console.error(`❌ Tipo do ID:`, typeof id);
      console.error(`❌ Role do utilizador:`, role);
      console.error(`❌ User ID:`, user.id);
      console.error(`❌ Profile ID:`, userProfile.id);

      // Verificar se o problema é RLS
      if (error.code === '42501' || error.message?.includes('row-level security') || error.message?.includes('RLS')) {
        console.error('❌ ERRO RLS DETETADO!');
        console.error('❌ Execute o script FIX-ELIMINAR-SIMPLES.sql no Supabase SQL Editor');
        throw new Error('Erro de permissão RLS. Execute o script FIX-ELIMINAR-SIMPLES.sql no Supabase SQL Editor. Código: ' + error.code);
      } else if (error.code === 'PGRST301' || error.message?.includes('permission denied') || error.message?.includes('permission')) {
        throw new Error('Sem permissão para eliminar este projeto. Verifique se tem permissões de admin ou professor. Código: ' + error.code);
      } else if (error.message?.includes('foreign key')) {
        throw new Error('Não é possível eliminar este projeto porque está referenciado noutras tabelas.');
      } else {
        throw new Error(`Erro ao eliminar: ${error.message || 'Erro desconhecido'} (Código: ${error.code || 'N/A'})`);
      }
    }

    console.log(`✅ Projeto eliminado com sucesso`);
    console.log(`📋 Dados eliminados:`, data);
    return data;
  },

  // ============================================
  // NOVAS FUNCIONALIDADES
  // ============================================

  _normalizeEmail(email) {
    return (email || '').trim().toLowerCase();
  },

  /** Emails com conta de login (profiles + utilizadores), para associar ao registo de alunos */
  async getRegisteredEmails() {
    const emails = new Set();
    const [profilesRes, utilizadoresRes] = await Promise.all([
      supabase.from('profiles').select('email'),
      supabase.from('utilizadores').select('email')
    ]);
    if (profilesRes.error) throw profilesRes.error;
    if (utilizadoresRes.error) throw utilizadoresRes.error;
    for (const row of [...(profilesRes.data || []), ...(utilizadoresRes.data || [])]) {
      const e = this._normalizeEmail(row.email);
      if (e) emails.add(e);
    }
    return emails;
  },

  // Gestão de utilizadores (Admin) - mostrar o máximo de contas possível
  // Nota: com anon key não é possível listar auth.users; por isso juntamos "profiles" + "utilizadores".
  async getUsers() {
    const [profilesRes, utilizadoresRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, nome, email, role, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('utilizadores')
        .select('id, nome, email, role, created_at')
        .order('created_at', { ascending: false })
    ]);

    if (profilesRes.error) throw profilesRes.error;
    if (utilizadoresRes.error) throw utilizadoresRes.error;

    const profiles = profilesRes.data || [];
    const utilizadores = utilizadoresRes.data || [];

    // Merge por id (preferir dados mais completos de "utilizadores", mas manter role de profiles se existir)
    const byId = new Map();
    for (const u of utilizadores) {
      if (!u?.id) continue;
      byId.set(u.id, { ...u });
    }
    for (const p of profiles) {
      if (!p?.id) continue;
      const existing = byId.get(p.id);
      byId.set(p.id, {
        ...(existing || {}),
        ...p,
        // manter nome/email de utilizadores se profile tiver vazio
        nome: p.nome || existing?.nome || null,
        email: p.email || existing?.email || null,
        role: p.role || existing?.role || null,
        created_at: p.created_at || existing?.created_at || null
      });
    }

    // Também incluir utilizadores que não tenham id (segurança) via email
    const list = Array.from(byId.values());
    list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    return list;
  },

  async createUser(userData) {
    console.log('👤 Criando utilizador:', { email: userData.email, role: userData.role });

    // Normalizar email
    const email = userData.email.trim().toLowerCase();

    // Validar email - formato mais permissivo
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error('Email inválido. Use o formato: nome@dominio.com (exemplo: aluno@escola.pt)');
    }

    // Validar password
    if (!userData.password || userData.password.length < 6) {
      throw new Error('A palavra-passe deve ter pelo menos 6 caracteres');
    }

    console.log('🔗 Criando utilizador via cliente secundário isolado para evitar conflitos de sessão...');
    
    // Criar um cliente Supabase secundário totalmente isolado do cliente principal em memória.
    // Usamos um storageKey diferente e um storage que não faz nada para evitar que o BroadcastChannel
    // do GoTrue envie um evento de login que substituiria a sessão do administrador no cliente principal.
    const signupClient = createClient(supabaseUrl, supabaseKey, {
      auth: {
        storageKey: 'supabase.auth.signup.temp',
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storage: {
          getItem: (key) => null,
          setItem: (key, value) => {},
          removeItem: (key) => {}
        }
      }
    });

    const { data: authData, error: authError } = await signupClient.auth.signUp({
      email: email,
      password: userData.password,
      options: {
        data: {
          nome: userData.nome || email.split('@')[0],
          role: userData.role || 'aluno_inicial'
        }
      }
    });

    if (authError) {
      console.error('❌ Erro ao registar utilizador no Auth:', authError);
      
      if (authError.message.includes('already registered') ||
          authError.message.includes('already exists') ||
          authError.message.includes('User already registered')) {
        throw new Error('Este email já está registado. Use outro email ou elimine o utilizador existente.');
      } else if (authError.message.includes('email') && authError.message.includes('confirm')) {
        throw new Error('Erro: Confirmação de email está ativada. Vá ao Supabase Dashboard → Authentication → Settings → Email Auth → Desative "Enable email confirmations"');
      } else {
        throw new Error(`Erro ao registar utilizador: ${authError.message}`);
      }
    }

    if (!authData || !authData.user) {
      throw new Error('Utilizador não foi criado. Resposta inválida do Supabase.');
    }

    console.log('✅ Utilizador criado no Auth:', authData.user.id);

    // Aguardar um pouco para garantir que o utilizador foi registado
    await new Promise(resolve => setTimeout(resolve, 500));

    // Criar perfil na tabela profiles usando o cliente secundário!
    // Como o cliente secundário está autenticado como o novo utilizador, a política RLS default
    // "profiles_insert_self" (auth.uid() = id) é perfeitamente satisfeita!
    const { data: profileData, error: profileError } = await signupClient
      .from('profiles')
      .insert([{
        id: authData.user.id,
        nome: userData.nome || email.split('@')[0],
        email: email,
        role: userData.role || 'aluno_inicial'
      }])
      .select()
      .single();

    if (profileError) {
      console.error('❌ Erro ao criar perfil:', profileError);

      // Se o perfil já existe, tentar atualizar (usando o cliente secundário)
      if (profileError.code === '23505' || profileError.message.includes('duplicate')) {
        console.log('⚠️ Perfil já existe, atualizando...');
        const { data: updatedProfile, error: updateError } = await signupClient
          .from('profiles')
          .update({
            nome: userData.nome || email.split('@')[0],
            email: email,
            role: userData.role || 'aluno_inicial'
          })
          .eq('id', authData.user.id)
          .select()
          .single();

        if (updateError) {
          throw new Error(`Erro ao atualizar perfil: ${updateError.message}`);
        }

        return updatedProfile;
      }

      throw new Error(`Erro ao criar perfil: ${profileError.message}`);
    }

    console.log('✅ Perfil criado com sucesso:', profileData);

    // Sincronizar também com tabela "utilizadores" para compatibilidade usando o cliente secundário
    try {
      await signupClient
        .from('utilizadores')
        .upsert([{
          id: authData.user.id,
          nome: userData.nome || email.split('@')[0],
          email: email,
          role: userData.role || 'aluno'
        }], { onConflict: 'id' });
    } catch (syncError) {
      console.warn('⚠️ Erro ao sincronizar utilizador em "utilizadores":', syncError);
    }

    return profileData;
  },

  async updateUserRole(userId, newRole) {
    // Atualizar role em profiles
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    // Tentar manter tabela "utilizadores" em sintonia (ignorar erros de sync)
    try {
      const { error: utilizadorError } = await supabase
        .from('utilizadores')
        .update({ role: newRole })
        .eq('id', userId);

      if (utilizadorError) {
        console.warn('⚠️ Erro ao atualizar role em "utilizadores":', utilizadorError);
      }
    } catch (syncError) {
      console.warn('⚠️ Exceção ao atualizar role em "utilizadores":', syncError);
    }

    return data;
  },

  async deleteUser(userId) {
    console.log('🗑️ Eliminando utilizador (via RPC):', userId);

    // Não permitir eliminar a si mesmo (verificação client-side precoce)
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) throw new Error('Não está autenticado');
    if (userId === currentUser.id) throw new Error('Não pode eliminar a sua própria conta');

    // Chamar a função SQL SECURITY DEFINER que remove de auth.users + profiles + utilizadores
    // Esta função verifica internamente se o chamador é admin
    const { error } = await supabase.rpc('delete_user_by_admin', {
      target_user_id: userId
    });

    if (error) {
      console.error('❌ Erro ao eliminar utilizador via RPC:', error);
      throw new Error('Erro ao eliminar utilizador: ' + (error.message || 'Erro desconhecido'));
    }

    console.log('✅ Utilizador eliminado com sucesso (auth + profiles + utilizadores)');
    return { success: true, message: 'Utilizador eliminado com sucesso' };
  },

  // ============================================
  // DOCUMENTOS (DOCS)
  // ============================================

  async getDocuments(email = null) {
    console.log('📥 Carregando documentos...', email ? `(filtrando por: ${email})` : '(todos)');
    let query = supabase.from('documents').select('*');
    
    if (email) {
      // Se email fornecido (aluno), filtrar por documentos dele ou gerais (null)
      query = query.or(`aluno_email.is.null,aluno_email.eq.${email}`);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Erro ao carregar documentos:', error);
      throw error;
    }
    return data || [];
  },

  async uploadDocument(docData, file) {
    console.log('📤 Fazendo upload de documento:', docData.titulo);

    // 1. Upload do ficheiro para o bucket 'docs'
    const fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error: uploadError } = await supabase.storage
      .from('docs')
      .upload(fileName, file);

    if (uploadError) throw uploadError;

    // 2. Obter URL pública
    const { data: { publicUrl } } = supabase.storage
      .from('docs')
      .getPublicUrl(fileName);

    // 3. Inserir na tabela documents
    const { data, error } = await supabase
      .from('documents')
      .insert([{
        titulo: docData.titulo,
        aluno_email: docData.aluno_email || null,
        url: publicUrl,
        storage_path: fileName, // Adicionar storage_path para facilitar eliminação
        created_by: (await supabase.auth.getUser()).data.user?.id
      }])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteDocument(id, url) {
    console.log('🗑️ Eliminando documento:', id);

    // 1. Extrair nome do ficheiro do URL
    const fileName = url.split('/').pop();

    // 2. Eliminar do storage
    const { error: storageError } = await supabase.storage
      .from('docs')
      .remove([fileName]);

    if (storageError) console.warn('⚠️ Erro ao remover ficheiro do storage:', storageError);

    // 3. Eliminar da tabela
    const { error } = await supabase
      .from('documents')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  },


  // ============================================
  // STORAGE HELPERS (PROJECTS)
  // ============================================

  async uploadFile(file, path) {
    console.log('📤 Fazendo upload do ficheiro:', path);
    const { data, error } = await supabase.storage
      .from('reports')
      .upload(path, file);

    if (error) throw error;
    return data;
  },

  async getFileUrl(path) {
    const { data } = supabase.storage
      .from('reports')
      .getPublicUrl(path);
    return data.publicUrl;
  },

  // ============================================
  // METADADOS (opcoes_metadados)
  // ============================================

  async getMetadata() {
    console.log('📥 Carregando metadados da BD...');
    const { data, error } = await supabase
      .from('opcoes_metadados')
      .select('tipo, valor')
      .order('valor', { ascending: true });

    if (error) {
      console.error('❌ Erro ao carregar metadados:', error);
      throw error;
    }

    // Agrupar por tipo
    const result = { cursos: [], trienios: [], areas: [], anosLetivos: [] };
    for (const row of (data || [])) {
      if (result[row.tipo] !== undefined) {
        result[row.tipo].push(row.valor);
      }
    }
    console.log('✅ Metadados carregados:', result);
    return result;
  },

  async addMetadataOption(tipo, valor) {
    console.log(`➕ Adicionando metadado [${tipo}]: ${valor}`);
    const { data, error } = await supabase
      .from('opcoes_metadados')
      .insert([{ tipo, valor }])
      .select()
      .single();

    if (error) {
      console.error('❌ Erro ao adicionar metadado:', error);
      throw error;
    }
    return data;
  },

  async deleteMetadataOption(tipo, valor) {
    console.log(`🗑️ Removendo metadado [${tipo}]: ${valor}`);
    const { error } = await supabase
      .from('opcoes_metadados')
      .delete()
      .eq('tipo', tipo)
      .eq('valor', valor);

    if (error) {
      console.error('❌ Erro ao remover metadado:', error);
      throw error;
    }
    return true;
  },

  // ============================================
  // TURMAS
  // ============================================

  async getTurmas({ role, userId } = {}) {
    const { data, error } = await supabase
      .from('turmas')
      .select('*')
      .order('ano_letivo', { ascending: false })
      .order('nome', { ascending: true });
    if (error) throw error;

    let turmas = data || [];
    if (role === 'professor' && userId) {
      const links = await this.getProfessorTurmaLinks(userId);
      turmas = turmas.filter(t => links.some(l => this._turmaMatchesProfessorLink(t, l)));
    }
    return turmas;
  },

  async createTurma(turmaData) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('turmas')
      .insert([{ ...turmaData, created_by: user?.id }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteTurma(id) {
    const { error } = await supabase.from('turmas').delete().eq('id', id);
    if (error) throw error;
    return true;
  },

  async updateTurma(id, turmaData) {
    const { data, error } = await supabase
      .from('turmas')
      .update(turmaData)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  _deriveAnoEscolar(nome, fallback = null) {
    if (fallback) return String(fallback);
    if (!nome) return 'N/A';
    const match = String(nome).trim().match(/^(\d{1,2})/);
    return match ? match[1] : String(nome).trim();
  },

  _deriveTrienio(anoLetivo) {
    if (!anoLetivo) return '2023/2026';
    const parts = String(anoLetivo).split('/');
    if (parts.length !== 2) return anoLetivo;
    const start = parseInt(parts[0], 10);
    const end = parseInt(parts[1], 10);
    if (Number.isNaN(start) || Number.isNaN(end)) return anoLetivo;
    return `${start - 2}/${end}`;
  },

  _turmaMatchesProfessorLink(turma, link) {
    const anoEscolar = turma.ano_escolar || this._deriveAnoEscolar(turma.nome);
    const trienio = turma.trienio || this._deriveTrienio(turma.ano_letivo);
    return link.turma === turma.nome
      && (link.curso || '') === (turma.curso || '')
      && (link.ano_letivo || '') === (turma.ano_letivo || '')
      && (link.ano_escolar || '') === (anoEscolar || '')
      && (link.trienio || '') === (trienio || '');
  },

  async getProfessorTurmaLinks(professorId) {
    const { data, error } = await supabase
      .from('professor_turmas')
      .select('turma, curso, ano_letivo, trienio, ano_escolar')
      .eq('professor_id', professorId);
    
    if (error) {
      // Fallback sem ano_escolar
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('professor_turmas')
        .select('turma, curso, ano_letivo, trienio')
        .eq('professor_id', professorId);
      if (fallbackError) throw fallbackError;
      return fallbackData || [];
    }
    
    return data || [];
  },

  async getProfessorTurmaIds(professorId) {
    const links = await this.getProfessorTurmaLinks(professorId);
    let turmas = [];
    
    const { data: turmasComAno, error: turmasError } = await supabase
      .from('turmas')
      .select('id, nome, curso, ano_letivo, ano_escolar');
      
    if (turmasError) {
      const { data: turmasFallback, error: fallbackError } = await supabase
        .from('turmas')
        .select('id, nome, curso, ano_letivo');
      if (fallbackError) throw fallbackError;
      turmas = turmasFallback || [];
    } else {
      turmas = turmasComAno || [];
    }
    
    return turmas
      .filter(t => links.some(l => this._turmaMatchesProfessorLink(t, l)))
      .map(t => t.id);
  },

  async setProfessorTurmas(professorId, turmaIds) {
    const { error: delError } = await supabase
      .from('professor_turmas')
      .delete()
      .eq('professor_id', professorId);
    if (delError) throw delError;

    if (!turmaIds?.length) return [];

    let turmas = [];
    const { data: turmasComAno, error: turmasError } = await supabase
      .from('turmas')
      .select('nome, curso, ano_letivo, trienio, ano_escolar')
      .in('id', turmaIds);
    if (turmasError) {
      const { data: turmasFallback, error: fallbackError } = await supabase
        .from('turmas')
        .select('nome, curso, ano_letivo, trienio')
        .in('id', turmaIds);
      if (fallbackError) throw fallbackError;
      turmas = turmasFallback || [];
    } else {
      turmas = turmasComAno || [];
    }

    const rows = turmas.map(t => ({
      professor_id: professorId,
      turma: t.nome,
      curso: t.curso || null,
      ano_letivo: t.ano_letivo || null,
      trienio: t.trienio || this._deriveTrienio(t.ano_letivo),
      ano_escolar: t.ano_escolar || this._deriveAnoEscolar(t.nome)
    }));

    const { data, error } = await supabase
      .from('professor_turmas')
      .insert(rows)
      .select('turma');
    if (error) throw error;
    return data || [];
  },

  // ============================================
  // ALUNOS (Registo Mestre e Associações)
  // ============================================

  async getAllAlunos() {
    console.log('📥 Carregando todos os alunos (registo mestre)...');
    const { data, error } = await supabase
      .from('alunos')
      .select('*')
      .order('nome', { ascending: true });
    if (error) throw error;
    // Normalizar ID
    return (data || []).map(a => ({ ...a, id: a.id || a.idaluno }));
  },

  async getAlunoByNumero(numero) {
    console.log('📥 Procurando aluno pelo número interno:', numero);
    const { data, error } = await supabase
      .from('alunos')
      .select('*')
      .eq('numero', numero)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') return null; // Não encontrado
      throw error;
    }
    
    return data ? { ...data, id: data.id || data.idaluno } : null;
  },

  async getAlunosByTurma(turmaId) {
    console.log('📥 Carregando alunos da turma:', turmaId);
    const { data, error } = await supabase
      .from('turma_alunos')
      .select('aluno_id, alunos!aluno_id(*)')
      .eq('turma_id', turmaId);
    
    if (error) {
      console.error('❌ Erro ao carregar alunos da turma:', error);
      if (error.message.includes('relationship')) {
        console.error('💡 DICA: Execute o script FIX-RELATIONSHIP-FINAL.sql no Supabase SQL Editor para corrigir as relações.');
      }
      throw error;
    }
    
    // Mapear para retornar a lista de alunos diretamente e normalizar ID
    return (data || []).map(item => {
      const a = item.alunos;
      if (!a) return null;
      return { ...a, id: a.id || a.idaluno };
    }).filter(Boolean);
  },

  async createMasterAluno(alunoData) {
    console.log('➕ Criando aluno mestre:', alunoData);
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('alunos')
      .insert([{ 
        nome: alunoData.nome,
        email: alunoData.email || null,
        numero: alunoData.numero || null,
        created_by: user?.id 
      }])
      .select()
      .single();
    
    if (error) {
      if (error.code === '23505') {
        throw new Error('Já existe um aluno com este Email ou Número Interno.');
      }
      throw error;
    }

    // Sincronizar conta se houver email
    let syncStatus = 'no_email';
    if (data && data.email) {
      try {
        await this.syncStudentAccount(data);
        console.log('✅ Conta de aluno sincronizada automaticamente');
        syncStatus = 'success';
      } catch (syncErr) {
        console.warn('⚠️ Erro ao sincronizar conta:', syncErr);
        if (syncErr.message?.includes('already exists') || syncErr.code === '23505') {
          syncStatus = 'already_exists';
        } else {
          syncStatus = 'error';
        }
      }
    }

    // Normalizar ID
    return { ...data, id: data.id || data.idaluno, syncStatus };
  },

  async updateMasterAluno(id, updates) {
    console.log('✏️ Atualizando aluno mestre:', id, updates);
    // Tenta 'id' primeiro, se falhar tenta 'idaluno'
    const { data, error } = await supabase
      .from('alunos')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error && (error.code === '42703' || error.message.includes('column "id" does not exist') || error.message.includes('alunos.id'))) {
      const { data: d2, error: e2 } = await supabase
        .from('alunos')
        .update(updates)
        .eq('idaluno', id)
        .select()
        .single();
      if (e2) throw e2;
      return { ...d2, id: d2.id || d2.idaluno };
    }
    if (error) throw error;

    // Sincronizar se o email foi atualizado
    if (data && data.email) {
      try {
        await this.syncStudentAccount(data);
      } catch (syncErr) {
        console.warn('⚠️ Erro ao sincronizar conta após update:', syncErr);
      }
    }

    return { ...data, id: data.id || data.idaluno };
  },

  async deleteMasterAluno(id) {
    console.log('🗑️ Eliminando aluno mestre:', id);
    const { error } = await supabase.from('alunos').delete().eq('id', id);
    
    if (error && (error.code === '42703' || error.message.includes('column "id" does not exist') || error.message.includes('alunos.id'))) {
      const { error: e2 } = await supabase.from('alunos').delete().eq('idaluno', id);
      if (e2) throw e2;
      return true;
    }
    if (error) throw error;
    return true;
  },

  async addAlunoToTurma(alunoId, turmaId) {
    console.log('🔗 Associando aluno à turma:', { alunoId, turmaId });
    const { data, error } = await supabase
      .from('turma_alunos')
      .insert([{ aluno_id: alunoId, turma_id: turmaId }])
      .select()
      .single();
    
    if (error) {
      if (error.code === '23505') return { success: true, alreadyExists: true };
      throw error;
    }
    return data;
  },

  async removeAlunoFromTurma(alunoId, turmaId) {
    console.log('✂️ Removendo aluno da turma:', { alunoId, turmaId });
    const { error } = await supabase
      .from('turma_alunos')
      .delete()
      .eq('aluno_id', alunoId)
      .eq('turma_id', turmaId);
    if (error) throw error;
    return true;
  },

  // Mantido por compatibilidade
  async createAluno(alunoData) {
    // Se vier com turma_id, associamos após criar/encontrar o aluno
    const masterAluno = await this.createMasterAluno({
      nome: alunoData.nome,
      email: alunoData.email,
      numero: alunoData.numero
    });
    
    if (alunoData.turma_id) {
      await this.addAlunoToTurma(masterAluno.id, alunoData.turma_id);
    }
    return masterAluno;
  },

  async deleteAluno(id) {
    // Na verdade agora removemos a associação ou o aluno mestre?
    // Para compatibilidade com a UI antiga de Turmas, removemos apenas a associação
    // Mas a UI de Alunos removerá o mestre.
    // Vamos assumir que se vem de 'deleteAluno' (contexto de turma), removemos da turma.
    // Mas o ID passado pode ser o ID da associação ou do aluno? No código antigo era o ID do aluno.
    // Então removemos de TODAS as turmas ou só da que estávamos?
    // Vamos remover apenas o aluno mestre para limpar tudo (ON DELETE CASCADE cuidará das associações)
    return this.deleteMasterAluno(id);
  },

  async syncStudentAccount(aluno, password = null) {
    if (!aluno?.email) throw new Error('O aluno precisa de um email no registo.');

    const email = this._normalizeEmail(aluno.email);
    const registered = await this.getRegisteredEmails();

    if (registered.has(email)) {
      console.log('✅ Já existe conta com este email:', email);
      return { alreadyExists: true, email };
    }

    const pwd = password || 'aluno123';
    console.log('🔄 A criar conta de login com o mesmo email do registo:', email);

    const profile = await this.createUser({
      nome: aluno.nome,
      email,
      password: pwd,
      role: 'aluno_final'
    });

    return { created: true, email, profile, temporaryPassword: pwd };
  },

  async createAllMissingStudentAccounts(password = 'aluno123') {
    const [alunos, registered] = await Promise.all([
      this.getAllAlunos(),
      this.getRegisteredEmails()
    ]);

    const missing = alunos.filter(a => {
      const e = this._normalizeEmail(a.email);
      return e && !registered.has(e);
    });

    const results = { created: 0, alreadyExists: 0, errors: [], password };

    for (const aluno of missing) {
      try {
        const res = await this.syncStudentAccount(aluno, password);
        if (res?.alreadyExists) results.alreadyExists++;
        else results.created++;
        await new Promise(r => setTimeout(r, 500));
      } catch (err) {
        results.errors.push({
          nome: aluno.nome,
          email: aluno.email,
          message: err.message || String(err)
        });
      }
    }

    return results;
  },

  async removeLegacyDuplicateStudentAccounts() {
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) throw new Error('Não está autenticado');

    const users = await this.getUsers();
    const toRemove = users.filter(u => {
      if (!u?.id || u.id === currentUser.id) return false;
      if (['admin', 'professor'].includes(u.role)) return false;
      const email = this._normalizeEmail(u.email);
      return email.endsWith('@example.com');
    });

    const results = { removed: 0, errors: [] };

    for (const u of toRemove) {
      try {
        await this.deleteUser(u.id);
        results.removed++;
        await new Promise(r => setTimeout(r, 400));
      } catch (err) {
        results.errors.push({ email: u.email, nome: u.nome, message: err.message });
      }
    }

    return results;
  }
}
