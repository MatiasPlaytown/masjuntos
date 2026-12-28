/* Validación de suscripción contra Playtown (mismo servicio y token que los otros clubes).
   El token vive en PLAYTOWN_TOKEN y nunca llega al navegador. */
import { PAISES } from './paises.mjs';

const BASE = 'https://restito.playtown.com.ar:3000/club/checkClubSubscription';
const SERVICIO = 35;

/* Suscripta = `status: true` (con los datos de la línea en `result`), igual que el sitio de WordPress.
   Ojo: BAJA_CLUB NO dice si está dada de baja, sino cómo se le ofrece la baja ("F" = por SMS).
   Si no está suscripta, `messsage_access` (sic) trae el mensaje. Tarda hasta ~13 s. */
export function interpretar({ status, result: r, messsage_access, message_access }) {
  return {
    activa: status === true && !!r?.ANI,
    mensaje: messsage_access || message_access || '',
  };
}

export async function consultarSuscripcion(ani, lang, { integrador, servicio } = {}) {
  const token = process.env.PLAYTOWN_TOKEN;
  if (!token) throw new Error('Falta configurar PLAYTOWN_TOKEN');
  // el alta por link puede venir de otro integrador o de una tienda (storeFlag), como en el sitio de WordPress
  const tienda = servicio ? `?storeFlag=${encodeURIComponent(servicio)}` : '';
  const url = `${BASE}/${integrador || PAISES[lang].club}/${ani}/${SERVICIO}${tienda}`;
  // el servicio devuelve algún 500 aislado cuando recibe varias consultas juntas: se reintenta
  let r;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise(ok => setTimeout(ok, 700 * i));
    r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(25000) });
    if (r.status < 500) break;
  }
  if (!r.ok) throw new Error(`Suscripción: HTTP ${r.status}`);
  return interpretar(await r.json());
}
