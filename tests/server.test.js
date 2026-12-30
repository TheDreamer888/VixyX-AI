import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createServer } from '../server/server.js';

const start = (env = {}) => new Promise((r) => { const s = createServer(env).listen(0, '127.0.0.1', () => r({ s, port: s.address().port })); });
const raw = (port, text) => new Promise((resolve) => {
  const c = net.connect(port, '127.0.0.1', () => c.write(text));
  let d = ''; c.on('data', (x) => (d += x)); c.on('close', () => resolve(d.split('\r\n')[0])); c.on('error', () => resolve(''));
  setTimeout(() => c.destroy(), 500);
});
const post = (port, headers) => raw(port, 'POST /api/chat HTTP/1.1\r\nHost: 127.0.0.1:' + port + '\r\nConnection: close\r\nContent-Length: 2\r\n' + Object.entries(headers).map(([k, v]) => k + ': ' + v + '\r\n').join('') + '\r\n{}');

test('malformed or cut-off requests do not crash the server', async () => {
  const { s, port } = await start();
  assert.match(await raw(port, 'GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), / 400 /);
  await raw(port, 'POST /api/chat HTTP/1.1\r\nHost: x\r\nContent-Length: 500\r\n\r\n{"a"');
  assert.equal((await fetch('http://127.0.0.1:' + port + '/')).status, 200);
  s.close();
});

test('only the site itself and listed origins can use the API', async () => {
  const { s, port } = await start({ ALLOWED_ORIGINS: 'https://friend.example' });
  const own = 'http://127.0.0.1:' + port, J = 'application/json';
  assert.match(await post(port, { Origin: own, 'Content-Type': J }), / 501 /); // passed the checks, no key set
  assert.match(await post(port, { Origin: 'https://friend.example', 'Content-Type': J }), / 501 /);
  assert.match(await post(port, { Origin: 'https://evil.example', 'Content-Type': J }), / 403 /);
  assert.match(await post(port, { 'Content-Type': J }), / 403 /);
  assert.match(await post(port, { Origin: own, 'Content-Type': 'text/plain' }), / 415 /);
  s.close();
});

test('an oversized request gets a 413 instead of a dropped connection', async () => {
  const { s, port } = await start();
  const own = 'http://127.0.0.1:' + port;
  const r = await fetch(own + '/api/chat', { method: 'POST', headers: { Origin: own, 'Content-Type': 'application/json' }, body: 'x'.repeat(3e6) });
  assert.equal(r.status, 413);
  s.closeAllConnections(); s.close();
});
