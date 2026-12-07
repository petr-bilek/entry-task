import {defineConfig, loadEnv} from 'vite';
import react from '@vitejs/plugin-react';

// Ports come from the root .env like for docker compose; a process environment variable wins over .env. The directory
// is the one of this file, not process.cwd(): Playwright starts Vite from tests/e2e.
export default defineConfig(({mode}) => {
  const env = loadEnv(mode, __dirname, '');

  return {
    plugins: [
      react({
        babel: {
          plugins: ['babel-plugin-react-compiler'],
        },
      }),
    ],
    build: {
      outDir: 'build',
    },
    server: {
      port: Number(env.FRONTEND_PORT || 5173),
      strictPort: true,
      // The browser calls the API on the frontend's origin: the backend rejects a write with a foreign Origin.
      // changeOrigin: false keeps the browser's Host header (the string shorthand would rewrite it), as the backend
      // compares Origin with Host. 127.0.0.1, not localhost: the backend ports listen on IPv4 only and Node may
      // resolve localhost to ::1.
      proxy: {
        '/api/': {target: `http://127.0.0.1:${env.BACKEND_PORT || 8080}`, changeOrigin: false},
      },
    },
  };
});
