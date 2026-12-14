import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: mode === 'spring' ? 'http://127.0.0.1:8082' : 'http://127.0.0.1:8088',
        // Giữ Host khớp Origin của trình duyệt khi POST qua Vite.
        changeOrigin: false,
        ws: true,
      },
    },
  },
}))
