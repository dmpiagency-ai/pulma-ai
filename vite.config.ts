import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createPulmaApiApp } from './server/apiMiddleware';

const NO_WS_VITE_CLIENT_SHIM = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
`;

function pulmaBackendPlugin(): Plugin {
  return {
    name: 'pulma-backend-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/@vite/client' || req.url?.startsWith('/@vite/client?')) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(NO_WS_VITE_CLIENT_SHIM);
          return;
        }
        next();
      });
      const apiApp = createPulmaApiApp();
      server.middlewares.use(apiApp);
    },
    configurePreviewServer(server) {
      const apiApp = createPulmaApiApp();
      server.middlewares.use(apiApp);
    },
  };
}

const runtimePort = Number(process.env.PORT || 3000);

export default defineConfig({
  plugins: [react(), tailwindcss(), pulmaBackendPlugin()],
  server: {
    port: runtimePort,
    host: '0.0.0.0',
    allowedHosts: true,
    hmr: false,
    ws: false,
    watch: {
      ignored: ['**/server/data/**', '**/server/uploads/**'],
    },
  },
  preview: {
    port: runtimePort,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
