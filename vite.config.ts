import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createPulmaApiApp } from './server/apiMiddleware';

function pulmaBackendPlugin(): Plugin {
  return {
    name: 'pulma-backend-api',
    configureServer(server) {
      const apiApp = createPulmaApiApp();
      server.middlewares.use(apiApp);
    },
    configurePreviewServer(server) {
      const apiApp = createPulmaApiApp();
      server.middlewares.use(apiApp);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pulmaBackendPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});
