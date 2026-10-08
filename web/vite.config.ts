/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The single .env lives at the repo root; Vite only exposes VITE_* variables.
  envDir: '..',
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'app', environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], include: ['src/**/*.test.{ts,tsx}'], testTimeout: 15_000 },
      },
      {
        // Each SQL file builds a migrated Postgres (PGlite): one at a time, or they fight for the CPU.
        extends: true,
        test: { name: 'sql', environment: 'node', include: ['sql/**/*.test.ts'], fileParallelism: false, hookTimeout: 60_000, testTimeout: 30_000 },
      },
    ],
  },
})
