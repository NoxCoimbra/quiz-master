import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev: Vite em :5173 com proxy do socket/api para o servidor em :3000.
// Produção: `vite build` → o servidor Express serve client/dist na mesma origem.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    fs: { allow: ['..'] }, // shared/ vive fora de client/
    proxy: {
      '/socket.io': { target: 'http://localhost:3000', ws: true },
      '/api': { target: 'http://localhost:3000' },
    },
  },
})
