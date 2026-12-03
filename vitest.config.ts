import path from 'path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react-swc'

import { resolveContractsDir } from './scripts/contracts-path.mjs'

const contractsDir = resolveContractsDir(__dirname)

// Config de tests independiente del vite.config (sin el plugin de rutas de
// TanStack, que no hace falta para unit tests).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@chat-crm/contracts': path.join(contractsDir, 'index.ts'),
    },
    dedupe: ['zod'],
  },
  test: {
    environment: 'jsdom',
    // jsdom setup is heavy: the fork pool times out starting workers, threads
    // do not. Cap at half the cores; auto workers also time out.
    pool: 'threads',
    maxWorkers: '50%',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // `src/**` covers the app; `scripts/**/*.spec.mjs` covers the build-time
    // tooling (contracts resolver) with plain Node tests.
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'scripts/**/*.spec.mjs'],
    css: false,
  },
})
