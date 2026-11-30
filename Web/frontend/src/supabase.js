import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
export const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

function configuredClient() {
  if (!supabaseUrl || !publishableKey) return null
  try {
    return createClient(supabaseUrl, publishableKey, { auth: { detectSessionInUrl: false, flowType: 'implicit' } })
  } catch {
    return null
  }
}

export const client = configuredClient()

export async function staffProfile(id) {
  const { data, error } = await client.from('staff_profiles')
    .select('user_id, display_name, role, active, dataset').eq('user_id', id).maybeSingle()
  if (error) throw error
  return data
}
