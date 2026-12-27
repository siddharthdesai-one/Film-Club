import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the same build works from a web server, inside the desktop app and inside the TV app.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', target: 'es2019', chunkSizeWarningLimit: 800 },
});
