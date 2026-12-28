import { consultarSuscripcion } from './_lib/suscripcion.mjs';
import { PAISES, esPais } from './_lib/paises.mjs';

// POST /api/suscripcion {ani, lang, integrador?, servicio?} → {activa, mensaje}. Por POST para que el número no quede en URLs ni logs.
// Sólo dice si está activa: el resto de los datos de la línea no sale del servidor.
// Sitios que pueden consultar desde el navegador, además del propio dominio de Vercel.
const ORIGENES = ['https://masjuntos.contenidos.vip'];

export default async function handler(req, res) {
  const fin = (status, data) => {
    res.statusCode = status;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  };
  res.setHeader('Vary', 'Origin');
  if (ORIGENES.includes(req.headers.origin)) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') return fin(200, {});
  if (req.method !== 'POST') return fin(405, { error: 'sólo POST' });
  let pedido;
  try {
    let crudo = '';
    for await (const c of req) if ((crudo += c).length > 500) return fin(413, { error: 'muy largo' });
    pedido = JSON.parse(crudo);
  } catch { return fin(400, { error: 'pedido inválido' }); }
  const lang = esPais(pedido?.lang) ? pedido.lang : 'ar';
  const ani = String(pedido?.ani ?? '');
  if (!PAISES[lang].ani.test(ani)) return fin(400, { error: 'número inválido' });
  // van dentro de una URL: sólo identificadores simples
  const simple = v => (/^[\w-]{1,40}$/.test(String(v ?? '')) ? String(v) : undefined);
  try {
    fin(200, await consultarSuscripcion(ani, lang, { integrador: simple(pedido.integrador), servicio: simple(pedido.servicio) }));
  } catch (e) {
    console.error(e.message);
    fin(502, { error: 'no se pudo verificar' });
  }
}
