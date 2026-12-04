import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Docker Desktop bind mounts on Windows do not forward file events, so poll.
  server: { watch: { usePolling: true, interval: 300 } },
  build: { outDir: 'dist' },
});
