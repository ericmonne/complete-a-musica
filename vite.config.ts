import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function cloudflareAnalyticsPlugin(token: string) {
  return {
    name: 'cloudflare-web-analytics',
    apply: 'build' as const,
    transformIndexHtml() {
      const cleanToken = token.trim();
      if (!cleanToken) {
        return [];
      }
      return [
        {
          tag: 'script',
          attrs: {
            defer: true,
            src: 'https://static.cloudflareinsights.com/beacon.min.js',
            'data-cf-beacon': JSON.stringify({ token: cleanToken }),
          },
          injectTo: 'body' as const,
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const cfToken =
    process.env.VITE_CLOUDFLARE_ANALYTICS_TOKEN ||
    env.VITE_CLOUDFLARE_ANALYTICS_TOKEN ||
    '';

  return {
    plugins: [react(), cloudflareAnalyticsPlugin(cfToken)],
    base: './',
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/testSetup.ts',
    },
  };
});
