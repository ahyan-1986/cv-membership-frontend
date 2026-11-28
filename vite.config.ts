import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'https://api-gateway.clafoodventure.com',
        changeOrigin: true,
        secure: true,
      },
      '/s': {
        target: 'https://api-gateway.clafoodventure.com',
        changeOrigin: true,
        secure: true,
      },
      '/ws': {
        target: 'https://api-gateway.clafoodventure.com',
        changeOrigin: true,
        secure: true,
        ws: true,
      },
    },
  },
})
