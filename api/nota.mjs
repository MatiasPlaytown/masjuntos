import { leer } from './_lib/contenido.mjs';

// GET /api/nota?id=123 → nota con cuerpo
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*'); // contenido público
  const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
  const fin = (status, cache, data) => {
    res.statusCode = status;
    res.setHeader('Cache-Control', cache);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  };
  if (!/^\d{1,10}$/.test(id)) return fin(400, 'no-store', { error: 'id inválido' });
  try {
    const nota = await leer(id);
    if (!nota) return fin(404, 'public, max-age=0, s-maxage=60', { error: 'no existe' });
    fin(200, 'public, max-age=0, s-maxage=600, stale-while-revalidate=604800', nota);
  } catch (e) {
    console.error(e);
    fin(502, 'no-store', { error: 'contenido no disponible' });
  }
}
