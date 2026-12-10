import { handleRequest } from './server/http';
import { call, setDriver } from './server/runtime';
import { formatAUD, isCustomerFacing, productPrice } from './src/storefront/types';
import { isComboOnlyPlaceholder } from './src/storefront/lunchCombo';

setDriver('rest');

const API_PATHS = ['/rpc', '/upload', '/storage/', '/health'];

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));

export function renderTakeawayMenu(products) {
  const groups = new Map();
  for (const product of products) {
    if (!isCustomerFacing(product) || isComboOnlyPlaceholder(product)) continue;
    const price = productPrice(product, 'takeaway');
    if (!Number.isFinite(price) || price <= 0 || !product.name?.trim()) continue;
    const category = product.is_lunch_special ? 'Lunch specials' : product.category || 'Other';
    if (!groups.has(category)) groups.set(category, []);
    const options = Array.isArray(product.customizations) && product.customizations.some(group => group?.options?.length);
    groups.get(category).push(`<li>${escapeHtml(product.name)} — ${options ? 'from ' : ''}${formatAUD(price)}</li>`);
  }
  if (groups.size === 0) return '';
  const sections = [...groups].map(([name, items]) => `<section><h3>${escapeHtml(name)}</h3><ul>${items.join('')}</ul></section>`);
  return `<aside style="max-width:70rem;margin:auto;padding:1rem" aria-label="Takeaway menu reference"><details><summary>Vermont Thai takeaway menu and prices</summary><h2>Takeaway menu at Vermont Thai</h2><p>Pickup at 503A Burwood Highway, Vermont South. Prices in AUD. Check the ordering menu for options and current availability.</p>${sections.join('')}</details></aside>`;
}

let menuCache = null;
async function loadMenu() {
  if (menuCache && Date.now() < menuCache.expires) return menuCache.html;
  try {
    const products = await call('posCatalog:listProducts', {activeOnly: true}, {external: true});
    const html = renderTakeawayMenu(products);
    menuCache = {html, expires: Date.now() + 60_000};
    return html;
  } catch {
    return '';
  }
}

async function withTakeawayMenu(response) {
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return response;
  let timer;
  try {
    const html = await Promise.race([
      loadMenu(),
      new Promise(resolve => { timer = setTimeout(() => resolve(''), 900); }),
    ]);
    if (!html) return response;
    const transformed = new HTMLRewriter().on('body', {element(body) { body.append(html, {html: true}); }}).transform(response);
    const headers = new Headers(transformed.headers);
    for (const name of ['etag', 'content-length', 'last-modified']) headers.delete(name);
    headers.set('cache-control', 'no-store');
    return new Response(transformed.body, {status: transformed.status, headers});
  } finally {
    clearTimeout(timer);
  }
}

export default {
  async fetch(request, env) {
    for (const [k, v] of Object.entries(env)) {
      if (typeof v === 'string') process.env[k] = v;
    }
    const url = new URL(request.url);
    if (url.pathname === '/__env.js') {
      const payload = {
        GEMINI_API_KEY: env.GEMINI_API_KEY || '',
      };
      return new Response(`window.__ENV__=${JSON.stringify(payload)};`, {
        headers: {
          'content-type': 'application/javascript',
          'cache-control': 'no-store',
        },
      });
    }
    if (API_PATHS.some((p) => url.pathname === p || (p.endsWith('/') && url.pathname.startsWith(p)))) {
      return handleRequest(request);
    }
    const asset = await env.ASSETS.fetch(request);
    if (request.method === 'GET' && url.pathname === '/order' && !url.searchParams.has('t')) {
      return withTakeawayMenu(asset);
    }
    return asset;
  },
};
