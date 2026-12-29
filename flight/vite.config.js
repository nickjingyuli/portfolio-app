import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  css: { postcss: { plugins: [] } },
  server: { host: '127.0.0.1', port: 5178 },
  build: { assetsInlineLimit: 3 * 1024 * 1024, chunkSizeWarningLimit: 4096 },
})
