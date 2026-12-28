# +JUNTOS v2 — Contexto del proyecto

## Qué es
Rediseño de **Más Juntos** (+Juntos), revista online para mujeres de Playtown (club con acceso por ANI). Sitio actual en WordPress multisite: `contenidos.vip/masjuntos` (AR y PY). Idioma: **voseo** por ahora.

Brief: formas irregulares, tonos pastel, **cada sección con su color** (el sitio es puro contenido, el color dice a qué pertenece cada nota), nota súper legible mezclando títulos con carácter + texto suave. Logo actual se mantiene (`logo-masjuntos.png`). Mobile-first, tipo app. Sin reacciones, compartir, relacionados ni publicidad. El banner "Metete al chat" no va.

## Estado (2026-11-20)
Se probaron 3 direcciones y quedó **una sola** (ex "A · Jugosa"): degradés pastel, olas, formas orgánicas, cinta curva con texto. Las otras se borraron a pedido del usuario.
Títulos: **Bricolage Grotesque** · Texto: **Nunito**.

Archivos en la raíz: `index.html` (home), `seccion.html?s=<key>`, `nota.html?id=<wp id>`, `styles.css`, `app.js` (sólo markup + slider + cinta).

Decisiones del usuario:
- Arriba: barra fina (logo + buscar), chips de secciones y un **slider de 4 notas de secciones distintas** (autoplay con barritas, swipe, flechas en desktop, animaciones de entrada).
- La **cinta de secciones** va de borde a borde (se dibuja con JS al ancho real, `drawRibbon`).
- **Nada de cantidades de notas ni fechas** (ni relativas ni absolutas) en ningún lado. Sólo minutos de lectura.

## Compartido (`shared/`)
- `core.js` — `window.MJ`: país, carga de datos (`MJ.load()`, `MJ.full(id)`), limpieza del HTML de WordPress, `img()`, íconos y textos de sección (`SECCIONES`), buscador, hoja de secciones, barra de lectura.
- `sections.css` — colores por sección (`[data-s=key]` → `--s`, `--s-soft`, `--s-2`, `--s-ink`).
- `data.js` — datos de prueba viejos (export XML + `tools/build-data.py`). Ya no se usa ni se publica.

## Datos (API en vivo)
Fuente: `https://contenidos.vip/masjuntos/wp-json/content/v2` (`categories`, `articles`, `article`), con `lang=ar|py`. Sólo notas desde el 1/1/2024.
- El sitio no le pega directo (es lenta): usa `/api/notas?lang=` y `/api/nota?id=`, con caché de 10 min que se renueva sola. Las notas nuevas aparecen sin tocar nada.
- `api/_lib/contenido.mjs` — mapeo categorías WP → 8 secciones (lo desconocido cae en `mujer`), fecha de corte (`DESDE`), dedupe por título.
- `api/_lib/base/*.json` — histórico ya recorrido; en cada renovación se pide sólo lo nuevo. `node tools/base.mjs` lo rehace (necesario para que se vayan notas borradas en WP).
- La API manda la fecha de las notas recientes como "hace 3 días".
- Los minutos de lectura se calculan con el cuerpo: sólo se muestran dentro de la nota.
- Fotos: destacadas de WordPress (hasta 2,5 MB), achicadas con Vercel Image Optimization (`images` en `vercel.json`); si falla, carga la original.

## Países
Por dominio, en `shared/core.js`: Paraguay si el dominio tiene "py" como parte propia (`.com.py`, `py.`, `-py.`) o está en `DOMINIOS_PY`; si no, **siempre Argentina**. `?lang=py` / `?lang=ar` fuerza el país en esa pestaña. Paraguay no tiene Viajes; las secciones sin notas se ocultan.

## Suscripción (ANI)
Mismo sistema que PlayConcert, Retofit y Mindmusic: sin login, sólo se valida que la línea esté suscripta.
- `shared/acceso.js` — pantalla bloqueante. Si el número llega en el link (`?dt=` base64 del alta de Playtown, `?msisdn=` o `?ani=`) lo verifica solo y lo saca de la URL; si no, lo pide (+54 / +595). Siempre se consulta: un número inventado no entra. Vale por mes calendario (`localStorage` `mj-ani-ar` / `mj-ani-py`). Apagarlo: `ACTIVO = false`. El botón "Suscribirme" lleva al alta de cada país (`PAIS.alta`).
- `POST /api/suscripcion {ani, lang, integrador?, servicio?}` → `{activa, mensaje}`; consulta `restito.playtown.com.ar:3000/club/checkClubSubscription/{playar|playpy}/{ani}/35` con `Authorization: Bearer`. Tarda hasta ~13 s. Sin el bearer la API devuelve 500.
- Suscripta = `status: true` con `ANI` en `result` (criterio del plugin `modulo_suscripcion` del WordPress actual, que usa el mismo club 35 en AR y PY). `BAJA_CLUB` no indica una baja: define cómo se ofrece darse de baja.
- El token (el mismo de los otros clubes) va en `PLAYTOWN_TOKEN`: variable de entorno en Vercel y `.env.local` en local. Nunca en el JS del navegador.
- Prueba: `11 5658 7250` está suscripta en AR (entra). Para entrar: `?ani=541156587250`.

## Local
`node --env-file-if-exists=.env.local tools/dev.mjs 4330` (o `.claude/launch.json`): estáticos + `/api`. Paraguay: http://py.localhost:4330

## Deploy
**URL final: https://masjuntos.contenidos.vip** — está en un Apache aparte (sólo archivos). Ahí se suben a mano `*.html`, `app.js`, `styles.css` y `shared/`; no van `api/` ni `vercel.json`. Las notas, la suscripción y las fotos se las pide a Vercel (`VERCEL` en `shared/core.js`, `ORIGENES` en `api/suscripcion.mjs`), así que Vercel tiene que seguir publicado y cada cambio va a los dos lados.

Vercel, proyecto `masjuntos-v2` (cuenta techled) → https://masjuntos-v2.vercel.app. Publicar: `vercel --prod` desde la carpeta.
`.vercelignore` deja afuera el XML (tiene mails internos), las capturas, `tools/`, `landings/`, `shared/data.js`, `CLAUDE.md` y `.claude/`. Si se agrega material de trabajo nuevo, sumarlo ahí.
