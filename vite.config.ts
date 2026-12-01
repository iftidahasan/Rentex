import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Dev-only SPA fallback so deep links (e.g. /invoices) resolve to index.html */
function spaFallbackPlugin(): Plugin {
  return {
    name: 'rentex-spa-fallback',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        if (
          url.startsWith('/api') ||
          url.startsWith('/auth') ||
          url.startsWith('/@vite') ||
          url.startsWith('/@fs') ||
          url.startsWith('/@id') ||
          url.startsWith('/@react-refresh') ||
          url.includes('.')
        ) {
          return next();
        }
        const indexPath = path.resolve(__dirname, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.setHeader('Content-Type', 'text/html');
          fs.createReadStream(indexPath).pipe(res);
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [preact(), spaFallbackPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
  server: {
    port: 5678,
    strictPort: true,
    allowedHosts: ['unmoralistic-pedro-nonorthographical.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: 'http://localhost:6757',
        changeOrigin: true,
      },
      '/auth': {
        target: 'http://localhost:6757',
        changeOrigin: true,
      },
    },
    // SPA fallback for development
    middlewareMode: false,
  },
});
