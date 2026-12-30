import { handleApi } from '../../lib/core.js';

// Cloudflare Pages Functions adapter: /api/chat and /api/translate.
export async function onRequest({ request, env, params }) {
  const route = Array.isArray(params.route) ? params.route[0] : params.route;
  const big = Number(request.headers.get('Content-Length') || 0) > 25000;
  const bodyText = big ? 'x'.repeat(25000) : request.method === 'POST' ? await request.text() : '';
  const out = await handleApi(route, {
    method: request.method,
    bodyText,
    origin: request.headers.get('Origin') || '',
    host: new URL(request.url).host,
    type: request.headers.get('Content-Type') || '',
    ip: request.headers.get('CF-Connecting-IP') || ''
  }, env);
  return new Response(out.json === null ? null : JSON.stringify(out.json), {
    status: out.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...out.headers }
  });
}
