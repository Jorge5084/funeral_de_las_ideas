import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
const isPlaceholderKey = !supabaseKey || /tu[-_]?clave|your[-_]?/i.test(supabaseKey)

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey && !isPlaceholderKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null
