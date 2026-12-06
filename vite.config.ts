import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const DEFAULT_CLOUDFLARE_ANALYTICS_TOKEN = 'f1fcef5d88764252b19e6c233bd0fe08';

function cloudflareAnalyticsPlugin(token: string) {
  return {
    name: 'cloudflare-web-analytics',
    apply: 'build' as const,
    transformIndexHtml() {
      const cleanToken = token.trim();
      if (!cleanToken || cleanToken === 'off' || cleanToken === 'false') {
        return [];
      }
      return [
        {
          tag: 'script',
          attrs: {
            type: 'module',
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
    DEFAULT_CLOUDFLARE_ANALYTICS_TOKEN;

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
