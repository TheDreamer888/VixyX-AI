import { handleApi } from '../../lib/core.js';

// Cloudflare Pages Functions adapter: /api/chat and /api/translate.
export async function onRequest({ request, env, params }) {
  const route = Array.isArray(params.route) ? params.route[0] : params.route;
  const bodyText = request.method === 'POST' ? await request.text() : '';
  const out = await handleApi(route, {
    method: request.method,
    bodyText,
    origin: request.headers.get('Origin') || '',
    ip: request.headers.get('CF-Connecting-IP') || ''
  }, env);
  return new Response(out.json === null ? null : JSON.stringify(out.json), {
    status: out.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...out.headers }
  });
}
