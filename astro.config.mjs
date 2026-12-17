import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const SITE = 'https://lettersolver.net';
// Build the sitemap from the rendered, indexable pages in scripts/ensure-sitemap.mjs.
export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  integrations: [react()],
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: [
        { find: "@", replacement: new URL("./src", import.meta.url).pathname },
      ],
      extensions: [".astro", ".ts", ".tsx", ".js", ".jsx", ".json"],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: undefined,
        },
      },
    },
  },
});
