import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The page bars every network request with its Content Security Policy. The dev server
// needs its own scripts and live reload, so `npm run dev` drops the policy while serving;
// `npm run build` keeps it, and scripts/inline.mjs folds everything into ../index.html.
const devCsp = {
  name: 'dev-csp',
  apply: 'serve' as const,
  transformIndexHtml: (html: string) => html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '')
};

export default defineConfig({
  root: 'src',
  base: './',
  plugins: [react(), devCsp],
  define: { __ATLAS_WEB__: 'true' },
  build: {
    outDir: '../dist', emptyOutDir: true, modulePreload: false, cssCodeSplit: false,
    assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 10_000,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});
