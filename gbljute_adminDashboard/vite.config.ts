import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_PROXY_TARGET;
  const port = env.PORT ? Number(env.PORT) : undefined;
  // Host names allowed to reach the server, comma-separated (e.g. "admin.example.com").
  // Without a list, the dev server only answers localhost and IP addresses, which blocks
  // DNS-rebinding attacks from other websites. `vite preview` keeps accepting any host
  // until ADMIN_ALLOWED_HOSTS is set, so an existing deployment is not cut off.
  const allowedHostList = (env.ADMIN_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean);
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      host: true,
      port,
      allowedHosts: allowedHostList.length ? allowedHostList : undefined,
      proxy: proxyTarget ? {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
      } : undefined,
    },
    preview: {
      host: true,
      port,
      allowedHosts: allowedHostList.length ? allowedHostList : true,
      proxy: proxyTarget ? {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
      } : undefined,
    },
  };
});
