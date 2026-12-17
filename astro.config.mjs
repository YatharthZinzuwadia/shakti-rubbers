// Astro config for shakti.net.in: a static, multi-page site with a strict Content Security Policy.
// Why Astro and not Next.js: every page ships as plain HTML with no framework runtime, the CSP below hashes every
// inline script and style at build time (no 'unsafe-inline' for scripts or styles), and the design kit's plain
// scripts in /public/assets run on every page without hydration clashes. Server endpoints (the quote form) can
// be added later with an adapter without changing a page.
import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'

export default defineConfig({
  site: 'https://www.shakti.net.in',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  // hover prefetch makes the page-to-page hop feel instant without a client router
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [
    sitemap({
      filter: (page) => !/\/404\/?$/.test(page),
      changefreq: 'monthly',
    }),
  ],
  image: {
    // only our own build-time images; nothing is fetched from another host
    domains: [],
  },
  security: {
    // checkOrigin protects any future server endpoint (the quote form) from cross-site posts
    checkOrigin: true,
    csp: {
      algorithm: 'SHA-256',
      // script-src and style-src are filled by Astro with 'self' plus a hash of every inline block
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "media-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self' mailto:",
        "manifest-src 'self'",
        "worker-src 'self'",
        'upgrade-insecure-requests',
      ],
    },
  },
  vite: {
    build: { assetsInlineLimit: 0 },
  },
})
