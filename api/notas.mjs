import { listar } from './_lib/contenido.mjs';
import { esPais } from './_lib/paises.mjs';

// GET /api/notas?lang=ar|py → listado completo (sin cuerpo). La caché se renueva sola cada 10 min.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*'); // contenido público
  const pedido = new URL(req.url, 'http://x').searchParams.get('lang');
  const lang = esPais(pedido) ? pedido : 'ar';
  try {
    const notas = await listar(lang);
    if (!notas.length) throw new Error('Listado vacío');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=604800');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ lang, notas }));
  } catch (e) {
    console.error(e);
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    res.end('{"error":"contenido no disponible"}');
  }
}
