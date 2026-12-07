import {defineConfig, loadEnv} from 'vite';
import react from '@vitejs/plugin-react';

// The browser calls the API on the frontend's origin: the backend rejects a foreign Origin. The proxy keeps the Host
// header (changeOrigin: false; the string shorthand would rewrite it), as the backend compares Origin with Host.
// BACKEND_PORT comes from .env like for docker compose; an environment variable wins (the e2e tests set it).
export default defineConfig(({mode}) => {
  const backendPort = loadEnv(mode, process.cwd(), '').BACKEND_PORT || '8080';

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
      proxy: {'/api/': {target: `http://127.0.0.1:${backendPort}`, changeOrigin: false}},
    },
  };
});
