import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const rawPort = process.env.PORT ?? '22437';

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? '/';
const storeWhatsAppNumber = (process.env.STORE_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');

export default defineConfig({
  base: basePath,
  plugins: [
    {
      name: "voltura-canonical-domain",
      transformIndexHtml(html) {
        html = html.replaceAll('__STORE_WHATSAPP_NUMBER__', storeWhatsAppNumber);
        const site = process.env.VITE_SITE_URL;
        if (!site) return html;
        const origin = new URL(site).origin;
        return {
          html,
          tags: [
            { tag: "link", attrs: { rel: "canonical", href: `${origin}/` }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:url", content: `${origin}/` }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:image", content: `${origin}/images/hero.webp` }, injectTo: "head" },
            { tag: "meta", attrs: { name: "twitter:image", content: `${origin}/images/hero.webp` }, injectTo: "head" },
          ],
        };
      },
    },
    react(),
    tailwindcss({ optimize: false }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    // Generated API hooks come from a linked workspace package. They must use
    // the same React Query context as QueryClientProvider in this app.
    dedupe: ['react', 'react-dom', '@tanstack/react-query'],
  },
  root: path.resolve(import.meta.dirname),
  envDir: path.resolve(import.meta.dirname, '../..'),
  define: {
    'import.meta.env.VITE_STORE_WHATSAPP_NUMBER': JSON.stringify(process.env.STORE_WHATSAPP_NUMBER ?? ''),
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
    fs: {
      strict: false,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
