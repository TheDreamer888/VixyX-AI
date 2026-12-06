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

export function createServer(env = process.env) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const m = url.pathname.match(/^\/api\/(chat|translate)$/);
    if (m) {
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 25000) break; }
      const out = await handleApi(m[1], { method: req.method, bodyText: body, origin: req.headers.origin || '', ip: req.socket.remoteAddress }, env);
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
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createServer().listen(port, () => console.log('VixyX AI on http://localhost:' + port));
}
