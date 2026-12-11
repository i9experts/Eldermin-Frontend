import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { execSync } from 'child_process'

// Deploy-version visibility (mirrors the backend's GET /health): stamp the
// build with the commit it was built from and when, so anyone - a school
// admin testing a fix, a future Claude session - can visually confirm what
// is actually live without shell access. Vercel checks out the repo fresh
// for every build and runs `npm run build`, so `git rev-parse` here always
// reflects the commit being deployed. Falls back gracefully if git isn't
// available (e.g. a build from a tarball with no .git directory).
function getBuildCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'unknown'
  }
}

// Public address of the app, used where a full URL is required: link
// preview images (og:image), robots.txt's Sitemap line and the sitemap.
// Set VITE_SITE_URL on the host to override; password-reset and login
// emails already send people to app.eldermin.com.
const SITE_URL = (process.env.VITE_SITE_URL || 'https://app.eldermin.com').replace(/\/+$/, '')

// Pages a search engine may list: the sign-in pages and public event pages.
// Private token links (admission forms, e-sign, password reset) stay
// crawlable only so their "noindex" header/tag can be seen; everything
// else is the signed-in app, which would only show the login screen under
// hundreds of different URLs.
const ROBOTS_TXT = `User-agent: *
Allow: /$
Allow: /login
Allow: /partner/login
Allow: /e/
Allow: /apply/
Allow: /e-sign/
Allow: /reset-password
Disallow: /

Sitemap: ${SITE_URL}/sitemap.xml
`

const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE_URL}/login</loc></url>
  <url><loc>${SITE_URL}/partner/login</loc></url>
</urlset>
`

function seoFiles(): Plugin {
  return {
    name: 'eldermin-seo-files',
    transformIndexHtml: (html) => html.replace(/__SITE_URL__/g, SITE_URL),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/robots.txt') { res.setHeader('Content-Type', 'text/plain'); res.end(ROBOTS_TXT); return }
        if (req.url === '/sitemap.xml') { res.setHeader('Content-Type', 'application/xml'); res.end(SITEMAP_XML); return }
        next()
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: ROBOTS_TXT })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: SITEMAP_XML })
    },
  }
}

export default defineConfig({
  plugins: [react(), seoFiles()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  base: '/',
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ['eldermin.com', 'www.eldermin.com', 'localhost', 'all'],
  },
  build: {
    outDir: 'dist',
  },
  define: {
    __BUILD_COMMIT__: JSON.stringify(getBuildCommit()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
