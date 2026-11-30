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
  const { data, error } = await client.rpc('get_own_staff_profile').maybeSingle()
  if (error?.code === 'PGRST202') {
    throw new Error('The lab server is missing a required sign-in update. Contact the lab administrator.')
  }
  if (error) throw error
  return data?.user_id === id ? data : null
}
