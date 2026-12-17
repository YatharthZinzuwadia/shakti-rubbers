# Shakti Rubbers website

The new website for Shakti Rubbers, makers of rubber expansion joints, valve sleeves, diaphragms, seals and moulded
rubber parts in Naroda, Ahmedabad, since 1982. 56 static pages: home, a products catalogue with 40 product pages,
8 industry pages, about, quality, contact (quote form), privacy and 404.

Every fact, photograph and product comes from the client's old site (www.shakti.net.in) and their Google profile.

Every major change and the commit to go back to is listed in [CHANGELOG.md](CHANGELOG.md).

## Run it

Needs Node 22 or later.

```bash
npm install
npm run dev          # http://localhost:4321, live reload
npm run build        # the site in dist/, with its security headers and old-URL redirects
npm run preview      # serves dist/ at http://localhost:4321
npm run check:links  # every internal link and #anchor in dist/ lands
```

`dist/` is plain HTML, CSS, JS and images. It needs a web server (links start at the site root), so open it with
`npm run preview` or any static server, not by double-clicking `index.html`.

## What is where

| Path | What it holds |
|---|---|
| `src/pages/` | Every page. `products/[slug].astro` and `industries/[slug].astro` build one page per entry in `src/data/` |
| `src/data/` | The facts: `site.js` (contacts, address, clients, compounds), `products.js` (40 products in six families), `industries.js` |
| `src/components/` | Nav, footer, product tiles and rows, `Photo.astro` (responsive WebP, never wider than its file), section drawings for products without a photograph |
| `src/scripts/joint3d.js` | The home page's 3D expansion joint (three.js): drag to turn, a poster still before it loads and when WebGL is refused, nothing moves under reduced motion |
| `src/scripts/smooth.js` | Smooth wheel scrolling (Lenis) on a mouse or trackpad only; touch, keyboard and anchors stay native |
| `src/assets/` | The client's photographs: products (trimmed and sharpened from the old site), works photos from the Google profile, banners |
| `public/assets/` | The design system (layout, motion and scroll moments), loaded as plain files and never edited |
| `scripts/postbuild.mjs` | Writes `_headers`, `_redirects` (53 old URLs, 301) and `vercel.json` after the build |

## Security

- Static output: no server code, no database, no cookies, no analytics, no third-party scripts, fonts or images.
- A strict Content Security Policy on every page, with a SHA-256 hash for each inline script and style
  (no `unsafe-inline`), `object-src 'none'`, `base-uri 'self'` and `form-action 'self' mailto:`.
- Host headers from `scripts/postbuild.mjs`: HSTS (two years, preload), `frame-ancestors 'none'` and
  `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, a locked-down Permissions-Policy and
  same-origin COOP and CORP.
- `npm audit` reports no known vulnerabilities (two transitive packages are pinned in `overrides`).

## Deploy

Any static host. Vercel reads `vercel.json`; Netlify and Cloudflare Pages read `dist/_headers` and `dist/_redirects`.
The canonical domain is set to `https://www.shakti.net.in` in `astro.config.mjs`.

The quote form opens the visitor's email app (a `mailto:` form) until a form endpoint is added: set
`data-endpoint` on the form in `src/pages/contact.astro` and add a server route.

## Design checks

`npm run build:check` builds `dist-check/`, the same pages without the CSP meta tag, for the design checker
(taste-skill). Its finish gate passes on the home page with five waivers, each with its reason in
`.taste-skill/waivers.json`.
