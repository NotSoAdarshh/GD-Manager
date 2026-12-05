import { cwd } from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  if (mode === 'android') {
    const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = loadEnv(mode, cwd())
    if (!VITE_SUPABASE_URL || !URL.canParse(VITE_SUPABASE_URL) ||
        new URL(VITE_SUPABASE_URL).protocol !== 'https:' || !VITE_SUPABASE_PUBLISHABLE_KEY) {
      throw new Error('Set the hosted Supabase HTTPS URL and publishable key in .env.android.local before syncing Android.')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    build: { outDir: mode === 'android' ? 'dist-android' : 'dist' },
  }
})
