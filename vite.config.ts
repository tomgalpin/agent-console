import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Bound to 127.0.0.1 so the dev server is never exposed on the local network.
export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
