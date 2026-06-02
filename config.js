// Configuração do Supabase
export const SUPABASE_CONFIG = {
  url: 'https://sqyiuwnahlryimkezkym.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNxeWl1d25haGxyeWlta2V6a3ltIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA5Njg4ODIsImV4cCI6MjA3NjU0NDg4Mn0.mTJVkJjXcd4SpEh7M-vVphT2Yekdji0W1XvA-xDlPw4'
};

// Credenciais de teste
export const TEST_CREDENTIALS = {
  professor: {
    email: 'professor@pap.local',
    password: 'prof123',
    role: 'professor'
  },
  aluno_inicial: {
    email: 'aluno.inicial@pap.local',
    password: 'inic123',
    role: 'aluno_inicial'
  },
  aluno_final: {
    email: 'aluno.final@pap.local',
    password: 'final123',
    role: 'aluno_final'
  }
};
