import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/festivals': 'http://127.0.0.1:8000',
      '/api/destinations': 'http://127.0.0.1:8000',
      '/api/auth': 'http://127.0.0.1:8000',
    },
  },
})
