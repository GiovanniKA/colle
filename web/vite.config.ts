/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The single .env lives at the repo root; Vite only exposes VITE_* variables.
  envDir: '..',
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    hookTimeout: 60_000, // the SQL tests build a migrated Postgres per file; many at once is slow
  },
})
