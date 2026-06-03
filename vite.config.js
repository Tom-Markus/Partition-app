import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration for the Partiture app.
// - React plugin enables JSX/Fast Refresh.
// - The dev server is opened on port 5173 by default.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
