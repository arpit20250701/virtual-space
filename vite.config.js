import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Client lives in /client; dev server proxies the WS to the node server.
export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: {
    outDir: '../dist', // emit to project-root/dist so static hosts find it
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/ws': { target: 'ws://localhost:8787', ws: true },
    },
  },
})
