import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // El SDK de Firebase va en su propio trozo y solo se descarga al usar cuentas.
    chunkSizeWarningLimit: 700,
  },
})
