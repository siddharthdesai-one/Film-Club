import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Loads the built script and stylesheet from a tiny inline loader instead of fixed tags, so they resolve
 * from the site root when a web server hands the page out at a deeper address (e.g. /posts/search),
 * and stay relative inside the desktop app (file://) and the TV app.
 */
function rootSafeAssets() {
  return {
    name: 'root-safe-assets',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const js = [];
        const css = [];
        html = html.replace(/\s*<script type="module" crossorigin src="([^"]+)"><\/script>/g, (_, src) => { js.push(src); return ''; });
        html = html.replace(/\s*<link rel="stylesheet" crossorigin href="([^"]+)">/g, (_, href) => { css.push(href); return ''; });
        html = html.replace(/\s*<link rel="modulepreload" crossorigin href="[^"]+">/g, '');
        const loader = `<script>(function(){var p=location.pathname,b='';if(/^https?:$/.test(location.protocol)&&!/\\/$|\\.html?$/.test(p)&&p.split('/').length>2)b='/';function u(s){return b?b+s.replace(/^\\.\\//,''):s}var h=document.head;[['icon','./icon.svg'],['manifest','./manifest.webmanifest']].forEach(function(x){var l=document.createElement('link');l.rel=x[0];l.href=u(x[1]);h.appendChild(l)});${JSON.stringify(css)}.forEach(function(s){var l=document.createElement('link');l.rel='stylesheet';l.href=u(s);h.appendChild(l)});${JSON.stringify(js)}.forEach(function(s){var e=document.createElement('script');e.type='module';e.src=u(s);h.appendChild(e)});})();</script>`;
        return html.replace('</head>', `    ${loader}\n  </head>`);
      },
    },
  };
}

// Test pages in public/test (used by ?demo&testembeds) load the same bridge the apps put into players.
function testBridge() {
  const file = new URL('./electron/frame-bridge.js', import.meta.url);
  return {
    name: 'test-bridge',
    configureServer(server) {
      server.middlewares.use('/test/frame-bridge.js', async (_req, res) => {
        const fs = await import('node:fs');
        res.setHeader('Content-Type', 'text/javascript');
        res.end(fs.readFileSync(file));
      });
    },
    async generateBundle() {
      const fs = await import('node:fs');
      this.emitFile({ type: 'asset', fileName: 'test/frame-bridge.js', source: fs.readFileSync(file, 'utf8') });
    },
  };
}

// base './' so the same build works from a web server, inside the desktop app and inside the TV app.
export default defineConfig({
  base: './',
  plugins: [react(), rootSafeAssets(), testBridge()],
  // chrome69: older Android TV WebViews (the build also rewrites newer CSS such as inset for them)
  build: { outDir: 'dist', target: ['es2019', 'chrome69'], chunkSizeWarningLimit: 800 },
  worker: { format: 'iife' },
});
