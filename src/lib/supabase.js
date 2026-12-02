import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/** true quando o .env com os dados do Supabase foi preenchido. */
export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('SEU-PROJETO'))

/**
 * Cliente único do Supabase para o site e o painel.
 * A chave anon é pública por natureza: quem protege os dados são as regras RLS
 * definidas em supabase/migrations.
 */
export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null

if (!isSupabaseConfigured) {
  console.warn('[Quartzo] Supabase não configurado: copie .env.example para .env e preencha. Veja docs/SETUP.md.')
}
