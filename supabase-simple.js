import { createClient } from '@supabase/supabase-js'

// Configuração direta (sem variáveis de ambiente)
const supabaseUrl = 'https://sqyiuwnahlryimkezkym.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNxeWl1d25haGxyeWlta2V6a3ltIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA5Njg4ODIsImV4cCI6MjA3NjU0NDg4Mn0.mTJVkJjXcd4SpEh7M-vVphT2Yekdji0W1XvA-xDlPw4'

console.log('🔧 Supabase Simple - Configuração:', { url: supabaseUrl, key: supabaseKey ? 'OK' : 'ERRO' })

export const supabase = createClient(supabaseUrl, supabaseKey)

// Mapeamento de credenciais
const CREDENCIAIS = {
  'admin@pap.local': { senha: 'admin123', role: 'admin', nome: 'Admin' },
  'professor@pap.local': { senha: 'prof123', role: 'professor', nome: 'Professor/a' },
  'aluno.inicial@pap.local': { senha: 'inic123', role: 'aluno_inicial', nome: 'Aluno Inicial' },
  'aluno.final@pap.local': { senha: 'final123', role: 'aluno_final', nome: 'Aluno Final' }
}

// Debug: verificar se admin está no mapeamento ao carregar o módulo
console.log('🔍 [SUPABASE-SIMPLE] Módulo carregado')
console.log('🔍 [SUPABASE-SIMPLE] CREDENCIAIS:', Object.keys(CREDENCIAIS))
console.log('🔍 [SUPABASE-SIMPLE] Admin existe?', 'admin@pap.local' in CREDENCIAIS)
if (CREDENCIAIS['admin@pap.local']) {
  console.log('✅ [SUPABASE-SIMPLE] Admin configurado:', CREDENCIAIS['admin@pap.local'].role)
} else {
  console.error('❌ [SUPABASE-SIMPLE] Admin NÃO encontrado no mapeamento!')
}

// Função de login simplificada e robusta
export async function loginCompleto(email, senha, tipoConta = null) {
  console.log('🔐 ===== INÍCIO DO LOGIN =====')
  console.log('📧 Email:', email)
  console.log('🎭 Tipo de conta:', tipoConta)
  console.log('📋 Parâmetros recebidos:', { email, senha: '***', tipoConta })
  
  try {
    // Verificar se os parâmetros são válidos
    if (!email || typeof email !== 'string') {
      throw new Error('Email inválido ou não fornecido')
    }
    
    if (!senha || typeof senha !== 'string') {
      throw new Error('Senha inválida ou não fornecida')
    }
    
    console.log('✅ Parâmetros válidos')
    // PASSO 1: Validar credenciais
    // Normalizar email (trim e lowercase)
    const emailNormalizado = email.trim().toLowerCase()
    console.log('📧 Email original:', email)
    console.log('📧 Email normalizado:', emailNormalizado)
    console.log('📋 Chaves disponíveis:', Object.keys(CREDENCIAIS))
    
    // Debug detalhado
    console.log('🔍 ===== DEBUG CREDENCIAIS =====')
    console.log('📧 Email recebido:', email)
    console.log('📧 Email normalizado:', emailNormalizado)
    console.log('📋 Tipo do email normalizado:', typeof emailNormalizado)
    console.log('📋 Comprimento do email normalizado:', emailNormalizado.length)
    console.log('📋 Chaves no CREDENCIAIS:', Object.keys(CREDENCIAIS))
    console.log('📋 Tipo das chaves:', Object.keys(CREDENCIAIS).map(k => typeof k))
    console.log('📋 Comparação direta:', emailNormalizado === 'admin@pap.local')
    console.log('📋 CREDENCIAIS["admin@pap.local"]:', CREDENCIAIS['admin@pap.local'])
    console.log('📋 CREDENCIAIS[emailNormalizado]:', CREDENCIAIS[emailNormalizado])
    console.log('📋 hasOwnProperty:', CREDENCIAIS.hasOwnProperty(emailNormalizado))
    console.log('📋 in operator:', emailNormalizado in CREDENCIAIS)
    
    // Verificar cada chave individualmente
    for (const key of Object.keys(CREDENCIAIS)) {
      console.log(`📋 Chave: "${key}" (tipo: ${typeof key}, comprimento: ${key.length})`)
      console.log(`📋 Comparação com "${emailNormalizado}":`, key === emailNormalizado)
      console.log(`📋 Comparação com trim:`, key.trim() === emailNormalizado.trim())
    }
    
    // Tentar encontrar credencial pré-definida primeiro
    let credencial = CREDENCIAIS[emailNormalizado]
    console.log('🔍 Credencial pré-definida encontrada:', credencial ? 'SIM ✅' : 'NÃO ❌')
    
    // Se não encontrar, tentar variações
    if (!credencial) {
      console.log('🔄 Tentando variações do email...')
      const variacoes = [
        emailNormalizado,
        email.trim(),
        email.trim().toLowerCase(),
        email,
        email.toLowerCase(),
        email.toUpperCase(),
        emailNormalizado.trim()
      ]
      
      for (const variacao of variacoes) {
        console.log(`🔍 Tentando: "${variacao}"`)
        if (CREDENCIAIS[variacao]) {
          console.log('✅ Encontrado com variação:', variacao)
          credencial = CREDENCIAIS[variacao]
          emailNormalizado = variacao
          break
        }
      }
    }
    
    // Se ainda não encontrou credencial pré-definida, tentar login direto no Supabase
    if (!credencial) {
      console.log('🔄 Email não está nas credenciais pré-definidas, tentando login direto no Supabase...')
      console.log('📧 Tentando login com:', emailNormalizado)
      
      // Tentar fazer login diretamente no Supabase
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: emailNormalizado,
        password: senha
      })
      
      if (authError) {
        console.error('❌ Erro no login direto:', authError)
        if (authError.message?.includes('Invalid login credentials') || authError.message?.includes('Invalid login')) {
          throw new Error('Email ou palavra-passe incorretos. Verifique as credenciais.')
        }
        throw new Error(`Erro de autenticação: ${authError.message}`)
      }
      
      if (!authData?.user) {
        throw new Error('Login falhou: utilizador não retornado')
      }
      
      console.log('✅ Login direto bem-sucedido')
      
      // Obter perfil para determinar o role
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single()
      
      if (profileError && profileError.code !== 'PGRST116') {
        console.error('❌ Erro ao obter perfil:', profileError)
        throw new Error(`Erro ao obter perfil: ${profileError.message}`)
      }
      
      const profile = profileData || {
        id: authData.user.id,
        email: emailNormalizado,
        nome: emailNormalizado.split('@')[0],
        role: tipoConta || 'aluno_inicial' // Usar tipoConta se fornecido, senão default
      }
      
      const roleFinal = String(profile.role || tipoConta || 'aluno_inicial').trim()
      
      // Validar tipo de conta se fornecido
      if (tipoConta) {
        const isMatch = (tipoConta === 'aluno' && (roleFinal === 'aluno_inicial' || roleFinal === 'aluno_final')) || (roleFinal === tipoConta);
        if (!isMatch) {
          throw new Error(`O tipo de conta selecionado (${tipoConta}) não corresponde ao role na base de dados (${roleFinal})`)
        }
      }
      
      console.log('✅ ===== LOGIN COMPLETO COM SUCESSO (LOGIN DIRETO) =====')
      return {
        success: true,
        user: authData.user,
        role: roleFinal,
        profile: profile,
        message: 'Login bem-sucedido!'
      }
    }
    
    // Se encontrou credencial pré-definida, validar senha
    if (senha !== credencial.senha) {
      throw new Error(`Palavra-passe incorreta. Use: ${credencial.senha}`)
    }
    
    console.log('✅ Credenciais válidas (pré-definidas)')
    
    // PASSO 2: Validar tipo de conta se fornecido
    if (tipoConta) {
      const roleMap = {
        'admin': 'admin',
        'professor': 'professor',
        'aluno_inicial': 'aluno_inicial',
        'aluno_final': 'aluno_final'
      }
      const roleEsperado = roleMap[tipoConta]
      if (roleEsperado && roleEsperado !== credencial.role) {
        throw new Error(`O tipo de conta selecionado (${tipoConta}) não corresponde ao email fornecido`)
      }
    }
    
    // PASSO 3: Fazer login no Supabase Auth
    console.log('🔗 Fazendo login no Supabase Auth...')
    console.log('📧 Email a usar no Auth:', emailNormalizado)
    console.log('🔑 Senha a usar:', credencial.senha ? '***' : 'NÃO DEFINIDA')
    
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: emailNormalizado,
      password: credencial.senha
    })
    
    if (authError) {
      console.error('❌ Erro Supabase Auth:', authError)
      console.error('❌ Código do erro:', authError.code)
      console.error('❌ Mensagem do erro:', authError.message)
      
      // Se o erro for "Invalid login credentials", o utilizador não existe no Auth
      if (authError.message?.includes('Invalid login credentials') || authError.message?.includes('Invalid login')) {
        throw new Error(`Utilizador não existe no Supabase Auth. Crie o utilizador "${emailNormalizado}" no Supabase Dashboard (Authentication > Users > Add user).`)
      }
      
      throw new Error(`Erro de autenticação: ${authError.message}`)
    }
    
    if (!authData?.user) {
      throw new Error('Login falhou: utilizador não retornado')
    }
    
    console.log('✅ Login Supabase bem-sucedido')
    console.log('👤 ID do utilizador:', authData.user.id)
    console.log('📧 Email do utilizador:', authData.user.email)
    
    // PASSO 4: Verificar/criar perfil
    console.log('🔍 Verificando perfil na base de dados...')
    let profile = null
    
    // Tentar obter perfil existente
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single()
    
    if (profileError) {
      // Se o erro for "não encontrado", criar perfil
      if (profileError.code === 'PGRST116' || profileError.message?.includes('No rows')) {
        console.log('📝 Perfil não encontrado, criando novo perfil...')
        
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            id: authData.user.id,
            nome: credencial.nome,
            email: emailNormalizado,
            role: credencial.role
          })
          .select()
          .single()
        
        if (createError) {
          console.error('❌ Erro ao criar perfil:', createError)
          // Se já existe (duplicado), tentar obter novamente
          if (createError.code === '23505') {
            console.log('🔄 Perfil já existe, obtendo novamente...')
            const { data: existingProfile, error: getError } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', authData.user.id)
              .single()
            
            if (getError) {
              // Se ainda houver erro, usar dados do credencial como fallback
              console.warn('⚠️ Não foi possível obter perfil, usando dados do credencial')
              profile = {
                id: authData.user.id,
                nome: credencial.nome,
                email: emailNormalizado,
                role: credencial.role
              }
            } else {
              profile = existingProfile
            }
          } else {
            // Se houver erro de RLS ou recursão, usar dados do credencial como fallback
            if (createError.message?.includes('recursion') || createError.message?.includes('policy')) {
              console.warn('⚠️ Erro de RLS detectado, usando dados do credencial como fallback')
              profile = {
                id: authData.user.id,
                nome: credencial.nome,
                email: emailNormalizado,
                role: credencial.role
              }
            } else {
              throw new Error(`Erro ao criar perfil: ${createError.message}`)
            }
          }
        } else {
          profile = newProfile
          console.log('✅ Perfil criado com sucesso')
        }
      } else {
        // Se houver erro de RLS ou recursão, usar dados do credencial como fallback
        if (profileError.message?.includes('recursion') || profileError.message?.includes('policy') || profileError.message?.includes('utilizadores')) {
          console.warn('⚠️ Erro de RLS detectado, usando dados do credencial como fallback')
          profile = {
            id: authData.user.id,
            nome: credencial.nome,
            email: emailNormalizado,
            role: credencial.role
          }
        } else {
          console.error('❌ Erro ao verificar perfil:', profileError)
          throw new Error(`Erro ao verificar perfil: ${profileError.message}`)
        }
      }
    } else {
      profile = profileData
      console.log('✅ Perfil encontrado na base de dados')
    }
    
    if (!profile) {
      // Fallback final: usar dados do credencial
      console.warn('⚠️ Perfil não encontrado, usando dados do credencial')
      profile = {
        id: authData.user.id,
        nome: credencial.nome,
        email: email,
        role: credencial.role
      }
    }
    
    // PASSO 5: Validar role final
    const roleFinal = String(profile.role || credencial.role).trim()
    console.log('🎭 Role final:', roleFinal)
    console.log('📋 Perfil completo:', profile)
    
    // Validar se o tipo de conta corresponde ao role
    if (tipoConta) {
      const isMatch = (tipoConta === 'aluno' && (roleFinal === 'aluno_inicial' || roleFinal === 'aluno_final')) || (roleFinal === tipoConta);
      if (!isMatch) {
        throw new Error(`O tipo de conta selecionado (${tipoConta}) não corresponde ao role na base de dados (${roleFinal})`)
      }
    }
    
    console.log('✅ ===== LOGIN COMPLETO COM SUCESSO =====')
    console.log('📋 Resultado final:', {
      success: true,
      userEmail: authData.user?.email,
      userId: authData.user?.id,
      role: roleFinal,
      profileId: profile?.id,
      profileRole: profile?.role
    })
    
    // Verificar se o role final é válido
    const rolesValidos = ['admin', 'professor', 'aluno_inicial', 'aluno_final']
    if (!rolesValidos.includes(roleFinal)) {
      console.error('❌ ERRO: Role final inválido:', roleFinal)
      throw new Error(`Role inválido: ${roleFinal}. Valores esperados: ${rolesValidos.join(', ')}`)
    }
    
    return {
      success: true,
      user: authData.user,
      role: roleFinal,
      profile: profile,
      message: 'Login bem-sucedido!'
    }
    
  } catch (error) {
    console.error('❌ ===== ERRO NO LOGIN =====')
    console.error('❌ Erro:', error.message)
    console.error('❌ Stack:', error.stack)
    return {
      success: false,
      error: error.message
    }
  }
}

// Função para obter sessão atual
export async function obterSessao() {
  try {
    const { data: { session }, error } = await supabase.auth.getSession()
    if (error) throw error
    return session
  } catch (error) {
    console.error('❌ Erro ao obter sessão:', error)
    return null
  }
}

// Função para logout
export async function logout() {
  try {
    // Limpar sessão do Supabase
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    
    // Limpar localStorage e sessionStorage
    localStorage.clear()
    sessionStorage.clear()
    
    console.log('✅ Logout bem-sucedido - estado limpo')
  } catch (error) {
    console.error('❌ Erro no logout:', error)
    // Mesmo com erro, limpar o estado local
    localStorage.clear()
    sessionStorage.clear()
    throw error
  }
}
