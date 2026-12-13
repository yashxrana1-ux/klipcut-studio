import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: {
      ignored: ['**/server/**', '**/release/**', '**/electron/**', '**/.git/**'],
    },
    proxy: {
      '/api': 'http://localhost:5174',
      '/media': 'http://localhost:5174',
    },
  },
})
