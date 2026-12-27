// Local / any-Node-host server: serves the static site and mounts the same API as the
// Cloudflare function. Usage:  LLM_API_KEY=... node server/server.js   (PORT defaults to 8080)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from '../lib/core.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = new Set(['index.html', '404.html', 'privacidade.html', 'styles.css', 'script.js', 'i18n.js', 'config.js',
  'robots.txt', 'sitemap.xml', 'og-image.png', 'og-image.svg']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.txt': 'text/plain',
  '.xml': 'application/xml', '.png': 'image/png', '.svg': 'image/svg+xml' };

// Client IP for rate limiting. Forwarding headers are spoofable, so they are only used when
// TRUST_PROXY says a proxy you control sets them: 'cloudflare' (CF-Connecting-IP) or a number N
// of trusted proxy hops (the Nth entry from the right of X-Forwarded-For). Default: socket address.
export function clientIp(req, env) {
  const mode = String(env.TRUST_PROXY || '').trim().toLowerCase();
  if (mode === 'cloudflare') return String(req.headers['cf-connecting-ip'] || '').trim();
  const hops = Number(mode);
  if (Number.isInteger(hops) && hops > 0) {
    const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    return parts[parts.length - hops] || '';
  }
  return req.socket.remoteAddress || '';
}

export function createServer(env = process.env) {
  const handle = async (req, res) => {
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end(); }
    const m = url.pathname.match(/^\/api\/(chat|translate)$/);
    if (m) {
      let body = '';
      // Read to the end but keep at most 25k chars: leaving the loop early would destroy the socket.
      for await (const chunk of req) { if (body.length <= 25000) body += chunk; }
      const out = await handleApi(m[1], { method: req.method, bodyText: body, origin: req.headers.origin || '', ip: clientIp(req, env) }, env);
      res.writeHead(out.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...out.headers });
      return res.end(out.json === null ? undefined : JSON.stringify(out.json));
    }
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!PUBLIC.has(name)) {
      res.writeHead(404, { 'Content-Type': TYPES['.html'] });
      return res.end(fs.readFileSync(path.join(root, '404.html')));
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] || 'application/octet-stream' });
    res.end(fs.readFileSync(path.join(root, name)));
  };
  // One failing request (e.g. client disconnects) must never take the process down.
  return http.createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent && !res.destroyed) res.writeHead(500);
      res.end();
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createServer().listen(port, () => console.log('VixyX AI on http://localhost:' + port));
}
