import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In dev, /api goes to the Functions emulator (region australia-southeast1).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5001/phrase-wise/australia-southeast1/api',
        changeOrigin: true,
        rewrite: (path) => path
      }
    }
  }
});
