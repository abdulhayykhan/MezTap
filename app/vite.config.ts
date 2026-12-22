import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // NEXT_PUBLIC_ is included so the Vercel Supabase integration variables
  // (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY) reach the app.
  // Only public anon values use that prefix here, never service role keys.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
})
