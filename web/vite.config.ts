/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The single .env lives at the repo root; Vite only exposes VITE_* variables.
  envDir: '..',
  // PGlite (demo mode only) finds its .wasm next to itself; pre-bundling would break that.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  test: {
    projects: [
      {
        extends: true,
        // A fake Supabase address: tests never reach the real database, and run without the .env (GitHub, Vercel).
        test: {
          name: 'app', environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], include: ['src/**/*.test.{ts,tsx}'], testTimeout: 15_000,
          env: { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
        },
      },
      {
        // Each SQL file builds a migrated Postgres (PGlite): one at a time, or they fight for the CPU.
        extends: true,
        test: { name: 'sql', environment: 'node', include: ['sql/**/*.test.ts'], fileParallelism: false, hookTimeout: 60_000, testTimeout: 30_000 },
      },
    ],
  },
})
