import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

const storefrontPages = {
  '/': {
    title: 'Thai Restaurant in Vermont South | Vermont Thai',
    description: 'Vermont Thai serves Thai curries, noodles and stir-fries at 503A Burwood Highway, Vermont South. Join us for dine-in or order Thai takeaway for pickup.',
  },
  '/order': {
    title: 'Order Thai Takeaway for Pickup | Vermont Thai',
    description: 'Browse the Vermont Thai menu and order curries, noodles and stir-fries for pickup at 503A Burwood Highway, Vermont South.',
  },
  '/catering': {
    title: 'Thai Catering in Vermont South | Vermont Thai',
    description: 'Explore Thai catering for office lunches, parties and family events in Vermont South. Choose 2-litre party trays, bento boxes or per-person packages.',
  },
};

function storefrontSeo(): Plugin {
  const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return {
    name: 'vermont-storefront-seo',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const page = bundle['index.html'];
      if (!page || page.type !== 'asset' || typeof page.source !== 'string') {
        this.error('Vermont storefront HTML is missing from the build.');
      }
      const template = page.source;
      const titleTag = /<title>[^<]*<\/title>/i;
      const descriptionTag = /<meta\s+name="description"[^>]*>/i;
      if (!titleTag.test(template) || !descriptionTag.test(template) || !/<\/head>/i.test(template)) {
        this.error('Vermont storefront HTML is missing its SEO template tags.');
      }
      for (const [route, {title, description}] of Object.entries(storefrontPages)) {
        const html = template
          .replace(titleTag, `<title>${escapeHtml(title)}</title>`)
          .replace(descriptionTag, `<meta name="description" content="${escapeHtml(description)}">`)
          .replace(/<\/head>/i, `<link rel="canonical" href="https://vtthai.com.au${route}">\n  </head>`);
        if (route === '/') {
          const home = JSON.stringify({title, description}).replace(/</g, '\\u003c');
          page.source = template.replace(/<\/head>/i, `<script>if (location.pathname === '/') { const seo = ${home}; document.title = seo.title; document.querySelector('meta[name="description"]').content = seo.description; const canonical = document.createElement('link'); canonical.rel = 'canonical'; canonical.href = 'https://vtthai.com.au/'; document.head.appendChild(canonical); }</script>\n  </head>`);
          continue;
        }
        this.emitFile({type: 'asset', fileName: `${route.slice(1)}.html`, source: html});
      }
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss(), storefrontSeo()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '~': path.resolve(__dirname, 'src/site'),
        'convex/_generated': path.resolve(__dirname, 'convex/_generated'),
      },
    },
    server: {
      proxy: {
        '/rpc': `http://localhost:${env.API_PORT || 8787}`,
        '/upload': `http://localhost:${env.API_PORT || 8787}`,
        '/storage': `http://localhost:${env.API_PORT || 8787}`,
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
