/* Servidor local: archivos estáticos + las funciones de /api, como en Vercel.
   Uso: node --env-file-if-exists=.env.local tools/dev.mjs [puerto] */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import notas from '../api/notas.mjs';
import nota from '../api/nota.mjs';
import suscripcion from '../api/suscripcion.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = { '/api/notas': notas, '/api/nota': nota };
const cache = new Map(); // imita la caché de Vercel: la primera carga tarda, después 10 min al instante

async function api(p, req, res) {
  let e = cache.get(req.url);
  if (!e || Date.now() - e.t > 6e5) {
    const g = { status: 200, headers: {} };
    e = { t: Date.now(), g: API[p](req, { set statusCode(s) { g.status = s; }, setHeader(k, v) { g.headers[k] = v; }, end(b) { g.body = b; } }).then(() => g) };
    cache.set(req.url, e);
  }
  const g = await e.g;
  if (g.status !== 200) cache.delete(req.url);
  res.writeHead(g.status, g.headers).end(g.body);
}
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', json: 'application/json' };

http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/api/suscripcion') return suscripcion(req, res);
  if (API[p]) return api(p, req, res);
  const f = path.join(RAIZ, p.endsWith('/') ? p + 'index.html' : p);
  if (!f.startsWith(RAIZ + path.sep) || path.relative(RAIZ, f).startsWith('.')) return res.writeHead(403).end();
  try {
    const data = await readFile(f);
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
  } catch { res.writeHead(404).end('No existe'); }
}).listen(+process.argv[2] || 4330, '127.0.0.1');
