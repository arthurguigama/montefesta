import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigurado = Boolean(url && key)

export const supabase = supabaseConfigurado
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null

// Traduz as mensagens de erro mais comuns do Supabase
export function mensagemErro(error) {
  if (!error) return ''
  const m = (error.message || String(error)).toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).'
  if (m.includes('user already registered')) return 'Já existe uma conta com esse e-mail.'
  if (m.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (m.includes('email address not authorized')) return 'O envio de e-mails ainda não está configurado (SMTP). Avise o suporte.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Espere alguns minutos e tente de novo.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sem conexão com a internet.'
  if (m.includes('row-level security') || m.includes('permission denied')) return 'Você não tem permissão para fazer isso.'
  return error.message || 'Algo deu errado. Tente de novo.'
}
