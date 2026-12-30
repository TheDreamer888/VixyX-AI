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

const HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

export function createServer(env = process.env) {
  // Um pedido mal formado ou cortado a meio nunca pode deitar o servidor abaixo.
  return http.createServer((req, res) => {
    for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
    serve(req, res, env).catch(() => {
      if (res.headersSent) return res.destroy();
      res.writeHead(400, { 'Content-Type': 'application/json', Connection: 'close' });
      res.end('{"error":"bad_request"}');
    });
  });
}

async function serve(req, res, env) {
  const url = new URL(req.url, 'http://localhost');
  const m = url.pathname.match(/^\/api\/(chat|translate)$/);
  if (m) {
    const chunks = [];
    let size = 0;
    // Lê até ao fim sem guardar o excesso: sair do ciclo a meio cortava a ligação e o cliente nunca via o 413.
    for await (const chunk of req) { size += chunk.length; if (size <= 25000) chunks.push(chunk); }
    const body = size > 25000 ? 'x'.repeat(25000) : Buffer.concat(chunks).toString('utf8');
    const out = await handleApi(m[1], { method: req.method, bodyText: body, origin: req.headers.origin || '', host: req.headers.host || '', type: req.headers['content-type'] || '', ip: clientIp(req, env) }, env);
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
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createServer().listen(port, () => console.log('VixyX AI on http://localhost:' + port));
}
