import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || 8000)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Two copies, such as the app and its tests, can run at once only if each has a cache of its own.
  cacheDir: `node_modules/.vite/port-${webPort}`,
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: {
    // 127.0.0.1 keeps it off the network: only this computer can reach it.
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    // Vite refuses a request for a site with any other name, such as a web page elsewhere that points its own name at
    // 127.0.0.1 (DNS rebinding). The name goes on to the backend unchanged, so the backend refuses it as well.
    proxy: { '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
  },
  test: {
    environment: 'node',
    setupFiles: ['src/testSetup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
