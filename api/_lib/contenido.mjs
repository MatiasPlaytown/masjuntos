/* Lee la API de contenidos de WordPress y la ordena en las secciones del sitio. */
import ar from './base/ar.json' with { type: 'json' };
import py from './base/py.json' with { type: 'json' };

const BASES = { ar, py }; // histórico ya recorrido; se regenera con tools/base.mjs
const BASE = 'https://contenidos.vip/masjuntos/wp-json/content/v2';
export const DESDE = '2024-01-01'; // no se traen notas anteriores

// Orden = prioridad cuando una nota está en varias categorías. Lo desconocido cae en "mujer".
const SECCIONES = [
  ['astros', ['astros-juntos', 'datos-curiosos-signos', 'astrologia', 'horoscopo', 'predicciones']],
  ['nutrify', ['nutrify', 'comesano', 'come-sano', 'recetas', 'ladodulce', 'lado-dulce']],
  ['bienestar', ['cuidadobienestar', 'mindfulness']],
  ['fitness', ['fitness']],
  ['belleza', ['belleza', 'maquillaje', 'moda', 'ropa']],
  ['pareja', ['sexopareja', 'amorelaciones']],
  ['viajes', ['viajes']],
];
const SUBS = {
  recetas: 'Recetas', ladodulce: 'Lado dulce', 'lado-dulce': 'Lado dulce', comesano: 'Comé sano', 'come-sano': 'Comé sano',
  sabiasque: 'Sabías qué', mindfulness: 'Mindfulness', maquillaje: 'Maquillaje', moda: 'Moda', ropa: 'Moda',
  amorelaciones: 'Amor', farandula: 'Farándula', 'datos-curiosos-signos': 'Datos curiosos',
  horoscopo: 'Horóscopo', predicciones: 'Predicciones',
};
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…' };
const texto = s => String(s ?? '')
  .replace(/<[^>]+>/g, '')
  .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (m, d, h, n) =>
    d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : ENT[n] ?? m)
  .replace(/\s+/g, ' ').trim();

const DIAS = [[/^(seg|min|hora)/, 0], [/^d[ií]a/, 1], [/^semana/, 7], [/^mes/, 30], [/^año/, 365]];

// "10 diciembre, 2026" → "2026-12-10". Las recién publicadas vienen como "hace 3 días".
export function fecha(s, hoy = Date.now()) {
  const t = String(s).trim().toLowerCase();
  const m = /^(\d{1,2}) (?:de )?([a-z]+),? (?:de )?(\d{4})$/.exec(t);
  const mes = m ? MESES.indexOf(m[2].replace('setiembre', 'septiembre')) + 1 : 0;
  if (mes) return `${m[3]}-${String(mes).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (/\d{4}/.test(t)) throw new Error(`Fecha desconocida: ${s}`);
  // relativa; si el texto no se entiende ("ayer", "recién") se toma como de hoy
  const r = /(\d+|una?) (\S+)/.exec(t);
  const dias = r ? (parseInt(r[1]) || 1) * (DIAS.find(([re]) => re.test(r[2]))?.[1] ?? 0) : 0;
  return new Date(hoy - dias * 864e5 - 3 * 36e5).toISOString().slice(0, 10); // hora argentina
}

const ubicar = cats => ({
  s: SECCIONES.find(([, claves]) => claves.some(c => cats.includes(c)))?.[0] || 'mujer',
  sub: SUBS[cats.find(c => SUBS[c])] || '',
});

function resumen(s) {
  const t = texto(s).replace(/\s*\[…\]$/, '…');
  return t.length <= 170 ? t : t.slice(0, 165).replace(/\s+\S*$/, '') + '…';
}

async function pedir(ruta, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(`${BASE}/${ruta}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} en ${ruta}`);
      return await r.json();
    } catch (e) {
      if (i >= intentos) throw e;
      await new Promise(ok => setTimeout(ok, 400 * i));
    }
  }
}

// La API devuelve de más nueva a más vieja: se pagina hasta la fecha de corte
// o hasta alcanzar una nota que ya está en la base (de ahí para atrás se conoce todo).
async function deCategoria(cat, lang, base, porPagina) {
  const out = [];
  for (let page = 1; ; page++) {
    const { results } = await pedir(`articles?category=${encodeURIComponent(cat)}&lang=${lang}&limit=${porPagina}&page=${page}`);
    const lista = (results || []).map(n => ({ ...n, d: fecha(n.date) }));
    out.push(...lista.filter(n => n.d >= DESDE));
    const conocida = lista.some(n => { const v = base.get(n.id); return v && v.d === n.d && v.cats.includes(cat); });
    if (conocida || lista.length < porPagina || lista.at(-1).d < DESDE) return out;
  }
}

// Notas con sus categorías de WordPress. Sin base recorre todo (lento, para tools/base.mjs).
export async function recorrer(lang, previas = []) {
  const { results } = await pedir(`categories?lang=${lang}`);
  const pendientes = (results || []).map(c => c.key);
  if (!pendientes.length) throw new Error('La API no devolvió categorías');
  const base = new Map(previas.map(n => [n.id, n]));
  const frescas = new Map();
  const trabajar = async () => {
    for (let cat; (cat = pendientes.shift());) {
      for (const n of await deCategoria(cat, lang, base, previas.length ? 20 : 100)) {
        const cats = frescas.get(n.id)?.cats || new Set(base.get(n.id)?.cats);
        frescas.set(n.id, { id: n.id, t: texto(n.title), d: n.d, img: n.thumbnail || '', dek: resumen(n.short_description), cats: cats.add(cat) });
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, trabajar));
  for (const [id, n] of frescas) base.set(id, { ...n, cats: [...n.cats] });
  return [...base.values()].sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id);
}

export async function listar(lang) {
  const vistos = new Set();
  return (await recorrer(lang, BASES[lang]))
    .map(({ cats, ...n }) => ({ ...n, ...ubicar(cats) }))
    // la misma nota suele estar publicada dos veces
    .filter(n => { const k = n.t.toLowerCase(); return !vistos.has(k) && vistos.add(k); });
}

export async function leer(id) {
  const { results } = await pedir(`article?id=${id}`);
  const n = results?.[0];
  if (!n || fecha(n.date) < DESDE) return null;
  return { id: n.id, t: texto(n.title), ...ubicar(n.categories || []), d: fecha(n.date), img: n.thumbnail || '', html: n.content || '' };
}
