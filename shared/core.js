/* +Juntos — país, datos (vienen de /api, que lee el WordPress), utilidades, íconos,
   buscador y hoja de secciones. El markup de las pantallas está en app.js. */
(function () {
  /* País según el dominio. Default siempre Argentina.
     Paraguay: cualquier dominio con "py" como parte propia (algo.com.py, py.algo.com, masjuntos-py.algo).
     Si el dominio final no cumple eso, agregarlo en DOMINIOS_PY.
     ?lang=py / ?lang=ar fuerza el país mientras dure la pestaña (para probar). */
  const DOMINIOS_PY = [];
  const LANG = (() => {
    const q = new URLSearchParams(location.search).get('lang');
    try {
      if (q === 'ar' || q === 'py') sessionStorage.setItem('mj-lang', q);
      const g = sessionStorage.getItem('mj-lang');
      if (g) return g;
    } catch { if (q === 'ar' || q === 'py') return q; }
    const h = location.hostname;
    return DOMINIOS_PY.includes(h) || /(^|[.-])py([.-]|$)/.test(h) ? 'py' : 'ar';
  })();
  /* Las funciones (/api) y el achicado de fotos corren en Vercel. Si el sitio está en otro
     servidor (masjuntos.contenidos.vip es Apache), se le consulta a Vercel. */
  const VERCEL = /(^|\.)(vercel\.app|localhost)$|^127\.0\.0\.1$/.test(location.hostname) ? '' : 'https://masjuntos-v2.vercel.app';
  document.documentElement.lang = LANG === 'py' ? 'es-PY' : 'es-AR';

  const SECCIONES = [
    { key: 'astros', name: 'Astros', desc: 'Signos, energía y lo que dicen las estrellas sobre vos.' },
    { key: 'nutrify', name: 'Nutrify', desc: 'Comer rico, sano y sin culpa. Recetas, datos y trucos.' },
    { key: 'bienestar', name: 'Bienestar', desc: 'Cuidarte por dentro: mente, descanso y calma.' },
    { key: 'fitness', name: 'Fitness', desc: 'Moverte a tu ritmo, con ganas y sin presión.' },
    { key: 'belleza', name: 'Belleza', desc: 'Piel, pelo, maquillaje y moda con tu estilo.' },
    { key: 'pareja', name: 'Sexo & Pareja', desc: 'Amor, deseo y vínculos, sin tabúes.' },
    { key: 'viajes', name: 'Viajes', desc: 'Escapadas, destinos y planes para salir a descubrir.' },
    { key: 'mujer', name: '+Mujer', desc: 'Trabajo, casa, vínculos y todo lo que te pasa.' },
  ];
  const S = []; // secciones con notas en este país (Paraguay no tiene Viajes)
  const N = []; // notas, de más nueva a más vieja
  const byId = new Map();
  const bySec = new Map(SECCIONES.map(s => [s.key, s]));

  const usar = notas => {
    N.splice(0, N.length, ...notas);
    byId.clear();
    N.forEach(n => byId.set(n.id, n));
    S.splice(0, S.length, ...SECCIONES.filter(s => N.some(n => n.s === s.key)));
  };

  /* Cuerpo de WordPress → sólo etiquetas de lectura, sin estilos, links ni scripts. */
  const DEJAR = new Set(['P', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'BR', 'SUB', 'SUP', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH']);
  const SACAR = 'script,style,iframe,object,embed,form,input,button,svg,math,noscript,template,link,meta,hr';
  function limpiar(html, portada) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const root = doc.body;
    root.querySelectorAll(SACAR).forEach(e => e.remove());
    const nombre = u => u.split('/').pop().replace(/(-\d+x\d+)?\.\w+(\?.*)?$/, '');
    root.querySelectorAll('img').forEach(im => {
      const src = (im.getAttribute('src') || '').replace(/^http:/, 'https:');
      const sirve = src.startsWith('https://') && nombre(src) !== nombre(portada || '');
      if (sirve) {
        // la foto sale del párrafo para no cortarlo
        const fig = doc.createElement('figure'), nueva = doc.createElement('img');
        nueva.setAttribute('src', src);
        nueva.setAttribute('alt', '');
        nueva.setAttribute('loading', 'lazy');
        fig.append(nueva);
        let top = im;
        while (top.parentElement !== root) top = top.parentElement;
        top.before(fig);
      }
      im.remove();
    });
    [...root.querySelectorAll('*')].forEach(e => {
      const nuestra = e.tagName === 'FIGURE' && e.firstElementChild?.tagName === 'IMG' || e.parentElement?.tagName === 'FIGURE' && e.tagName === 'IMG';
      if (nuestra) return;
      if (/^H[1-6]$/.test(e.tagName)) {
        const h = doc.createElement('h3');
        h.textContent = e.textContent.trim();
        e.replaceWith(h);
      } else if (DEJAR.has(e.tagName)) {
        [...e.attributes].forEach(a => e.removeAttribute(a.name));
      } else if (e.tagName !== 'H3') {
        e.replaceWith(...e.childNodes);
      }
    });
    // texto suelto (de los div que se sacaron) → párrafos
    let p = null;
    [...root.childNodes].forEach(n => {
      const bloque = n.nodeType === 1 && /^(P|H3|UL|OL|BLOCKQUOTE|FIGURE|TABLE)$/.test(n.tagName);
      if (n.nodeType === 8) return n.remove();
      if (bloque) { p = null; return; }
      if (!p) { if (!n.textContent.trim()) return n.remove(); p = doc.createElement('p'); n.before(p); }
      p.append(n);
    });
    root.querySelectorAll('p,h3,li').forEach(e => { if (!e.textContent.replace(/\u00a0/g, ' ').trim()) e.remove(); });
    // párrafo corto todo en negrita = subtítulo
    root.querySelectorAll('p').forEach(e => {
      const t = e.textContent.trim();
      if (e.childElementCount === 1 && /^(STRONG|B)$/.test(e.firstElementChild.tagName)
        && e.firstElementChild.textContent.trim() === t && t.length <= 110 && !e.querySelector('br')) {
        const h = doc.createElement('h3');
        h.textContent = t;
        e.replaceWith(h);
      }
    });
    // primer párrafo entero en negrita = bajada
    let dek = '';
    const uno = root.firstElementChild;
    if (uno?.tagName === 'P' && uno.childElementCount === 1 && /^(STRONG|B)$/.test(uno.firstElementChild.tagName)
      && uno.firstElementChild.textContent.trim() === uno.textContent.trim()) {
      dek = uno.textContent.trim();
      uno.remove();
    }
    const palabras = root.textContent.split(/\s+/).filter(Boolean).length;
    return { dek, body: root.innerHTML, min: Math.max(1, Math.round(palabras / 200)) };
  }

  /* Foto que no carga: primero se prueba la original; en el cuerpo de la nota, se saca. */
  addEventListener('error', e => {
    const im = e.target;
    if (!(im instanceof HTMLImageElement)) return;
    const o = im.src.includes('/_vercel/image') && new URL(im.src).searchParams.get('url');
    if (o) im.src = o;
    else if (im.closest('.prose')) im.closest('figure')?.remove();
    else im.style.visibility = 'hidden'; // queda el color de la sección
  }, true);
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const ICONS = {
    astros: '<path d="M12 1.5c.9 6.1 3.9 9.1 10 10-6.1.9-9.1 3.9-10 10-.9-6.1-3.9-9.1-10-10 6.1-.9 9.1-3.9 10-10Z"/>',
    nutrify: '<path d="M20.5 2.5C10.6 2.6 4.2 7.7 4.2 14.8c0 1.9.5 3.5 1.3 4.7l-2.3 2.3 1.2 1.2 2.3-2.3c1.2.8 2.8 1.3 4.6 1.3 7.3 0 10.2-7.5 9.2-19.5Zm-3.4 4.2c-3.5 2.4-6.3 5.6-8.6 10.2l-1.3-.7c2.4-4.8 5.4-8.2 9-10.7l.9 1.2Z"/>',
    bienestar: '<path d="M12 1.8S4.6 10.2 4.6 15.4a7.4 7.4 0 0 0 14.8 0C19.4 10.2 12 1.8 12 1.8Zm-3.3 13.5a3.3 3.3 0 0 0 3.3 3.3V20a4.7 4.7 0 0 1-4.7-4.7h1.4Z"/>',
    fitness: '<path d="M13.6 1.5 3.8 13.6h6.9l-1.3 8.9 9.8-12.1h-6.9l1.3-8.9Z"/>',
    belleza: '<circle cx="12" cy="6.2" r="4.2"/><circle cx="17.6" cy="10.3" r="4.2"/><circle cx="15.5" cy="16.9" r="4.2"/><circle cx="8.5" cy="16.9" r="4.2"/><circle cx="6.4" cy="10.3" r="4.2"/>',
    pareja: '<path d="M12 21.4S3.2 15.9 3.2 9.6A4.9 4.9 0 0 1 12 6.7a4.9 4.9 0 0 1 8.8 2.9c0 6.3-8.8 11.8-8.8 11.8Z"/>',
    viajes: '<path d="M21.5 15.6v-2.1l-8.3-5.2V3.6a1.6 1.6 0 0 0-3.2 0v4.7l-8.3 5.2v2.1l8.3-2.6v5.1L7.9 19.6v1.7l3.7-1 3.7 1v-1.7L13.2 18v-5Z"/>',
    mujer: '<path d="M9.4 2.5h5.2v6.9h6.9v5.2h-6.9v6.9H9.4v-6.9H2.5V9.4h6.9V2.5Z" rx="2"/>',
    search: '<path d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.8 4.8-1.4 1.4-4.8-4.8A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"/>',
    home: '<path d="M12 2.8 2.5 10.5V21h7v-6h5v6h7V10.5L12 2.8Z"/>',
    grid: '<rect x="3" y="3" width="8" height="8" rx="3"/><rect x="13" y="3" width="8" height="8" rx="4"/><rect x="3" y="13" width="8" height="8" rx="4"/><rect x="13" y="13" width="8" height="8" rx="3"/>',
    close: '<path d="M6.3 4.9 12 10.6l5.7-5.7 1.4 1.4-5.7 5.7 5.7 5.7-1.4 1.4-5.7-5.7-5.7 5.7-1.4-1.4 5.7-5.7-5.7-5.7 1.4-1.4Z"/>',
    arrow: '<path d="M13.2 4.8 20.4 12l-7.2 7.2-1.4-1.4 4.8-4.8H3.6v-2h13l-4.8-4.8 1.4-1.4Z"/>',
    back: '<path d="M10.8 4.8 3.6 12l7.2 7.2 1.4-1.4L7.4 13h13v-2h-13l4.8-4.8-1.4-1.4Z"/>',
    clock: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 3v4.6l3.4 2-1 1.7-4.4-2.6V7h2Z"/>',
  };

  const MJ = {
    sections: S,
    notes: N,
    lang: LANG,
    api: `${VERCEL}/api`,
    sec: k => bySec.get(k),
    note: id => byId.get(+id),
    inSec: k => N.filter(n => n.s === k),
    param: k => new URLSearchParams(location.search).get(k),
    esc: s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),

    /* Listado de notas. Se guarda 10 min en el navegador; si la API falla se usa lo último guardado. */
    async load() {
      const clave = `mj-notas-${LANG}`;
      let g = null;
      try { g = JSON.parse(localStorage.getItem(clave)); } catch { /* sin guardado */ }
      if (g?.notas?.length && Date.now() - g.t < 6e5) return usar(g.notas);
      try {
        const r = await fetch(`${MJ.api}/notas?lang=${LANG}`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const { notas } = await r.json();
        try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), notas })); } catch { /* sin lugar */ }
        usar(notas);
      } catch (e) {
        if (!g?.notas?.length) throw e;
        usar(g.notas);
      }
    },
    /* Nota completa. null = no existe (o es anterior a 2024). */
    async full(id) {
      const r = await fetch(`${MJ.api}/nota?id=${encodeURIComponent(id)}`);
      if (r.status === 404 || r.status === 400) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { html, ...n } = await r.json();
      return { ...n, ...limpiar(html, n.img) };
    },
    /* Las fotos originales pesan hasta 2,5 MB: en Vercel se achican (tamaños en vercel.json). */
    img(url, w = 640) {
      if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || !url.startsWith('https://dsvfqnf1ocz8d.cloudfront.net/')) return MJ.esc(url);
      const ancho = [320, 640, 1080].find(x => x >= w) || 1080;
      return MJ.esc(`${VERCEL}/_vercel/image?url=${encodeURIComponent(url)}&w=${ancho}&q=72`);
    },
    date(d) {
      const [y, m, day] = d.split('-');
      return `${+day} ${MESES[+m - 1]} ${y}`;
    },
    /* Fecha relativa: "Hoy", "Ayer", "Hace 3 días"… — transmite que se actualiza seguido. */
    ago(d) {
      const t = new Date(d + 'T12:00:00');
      const days = Math.round((Date.now() - t) / 864e5);
      if (days <= 0) return 'Hoy';
      if (days === 1) return 'Ayer';
      if (days < 7) return `Hace ${days} días`;
      if (days < 14) return 'Hace una semana';
      if (days < 31) return `Hace ${Math.floor(days / 7)} semanas`;
      return MJ.date(d);
    },
    today() {
      const D = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      const n = new Date();
      const s = `${D[n.getDay()]} ${n.getDate()} de ${M[n.getMonth()]}`;
      return s[0].toUpperCase() + s.slice(1);
    },
    icon(name, cls = '') {
      return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${ICONS[name] || ''}</svg>`;
    },
    noteUrl: id => `nota.html?id=${id}`,
    secUrl: k => `seccion.html?s=${k}`,

    /* Mezcla por recencia alternando secciones, para que la home no quede monotemática. */
    mix(count, skip = new Set()) {
      const queues = S.map(s => N.filter(n => n.s === s.key && !skip.has(n.id)));
      const out = [];
      for (let i = 0; out.length < count && queues.some(q => q.length); i++) {
        const q = queues[i % queues.length];
        if (q.length) out.push(q.shift());
      }
      return out;
    },
    next(note) {
      const list = MJ.inSec(note.s);
      const i = list.findIndex(n => n.id === note.id);
      return list[(i + 1) % list.length] || N[0];
    },
    subs(k) {
      return [...new Set(MJ.inSec(k).map(n => n.sub).filter(Boolean))];
    },
    search(q) {
      const t = norm(q).trim();
      if (t.length < 2) return [];
      const words = t.split(/\s+/);
      return N.map(n => {
        const hay = norm(n.t + ' ' + n.dek + ' ' + (bySec.get(n.s)?.name || '') + ' ' + n.sub);
        const title = norm(n.t);
        let score = 0;
        for (const w of words) {
          if (!hay.includes(w)) return null;
          score += title.includes(w) ? 3 : 1;
        }
        return { n, score };
      }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 30).map(r => r.n);
    },

    /* Barra de lectura: escribe --read (0..1) en el elemento dado. */
    readingProgress(el, article) {
      const upd = () => {
        const r = article.getBoundingClientRect();
        const total = r.height - innerHeight * 0.6;
        const p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
        el.style.setProperty('--read', p.toFixed(3));
      };
      addEventListener('scroll', upd, { passive: true });
      addEventListener('resize', upd);
      upd();
    },

    /* Buscador a pantalla completa. `card(note)` lo da cada propuesta. */
    mountSearch({ card, empty = 'Probá con “sueño”, “piel”, “Escorpio”…' }) {
      const el = document.createElement('div');
      el.className = 'mj-search';
      el.hidden = true;
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'Buscar notas');
      el.innerHTML = `
        <div class="mj-search__bar">
          ${MJ.icon('search')}
          <input type="search" placeholder="¿Qué querés leer hoy?" aria-label="Buscar" autocomplete="off">
          <button class="mj-search__close" aria-label="Cerrar">${MJ.icon('close')}</button>
        </div>
        <div class="mj-search__chips">${S.map(s => `<a data-s="${s.key}" href="${MJ.secUrl(s.key)}">${MJ.icon(s.key)}${MJ.esc(s.name)}</a>`).join('')}</div>
        <p class="mj-search__hint">${empty}</p>
        <div class="mj-search__results"></div>`;
      document.body.appendChild(el);
      const input = el.querySelector('input');
      const res = el.querySelector('.mj-search__results');
      const hint = el.querySelector('.mj-search__hint');
      let t;
      input.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const r = MJ.search(input.value);
          hint.textContent = input.value.trim().length < 2 ? empty
            : r.length ? `${r.length === 30 ? 'Más de 30' : r.length} notas` : 'No encontramos nada con eso. Probá otra palabra.';
          res.innerHTML = r.map(card).join('');
        }, 120);
      });
      const open = () => { el.hidden = false; document.documentElement.classList.add('mj-lock'); setTimeout(() => input.focus(), 30); };
      const close = () => { el.hidden = true; document.documentElement.classList.remove('mj-lock'); };
      el.querySelector('.mj-search__close').addEventListener('click', close);
      addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) close(); });
      document.querySelectorAll('[data-open-search]').forEach(b => b.addEventListener('click', open));
      return { open, close };
    },

    /* Hoja con todas las secciones. `item(section)` lo da cada propuesta. */
    mountSheet({ item, title = 'Secciones' }) {
      const el = document.createElement('div');
      el.className = 'mj-sheet';
      el.hidden = true;
      el.innerHTML = `<div class="mj-sheet__scrim"></div>
        <div class="mj-sheet__panel" role="dialog" aria-label="${title}">
          <div class="mj-sheet__head"><h2>${title}</h2><button aria-label="Cerrar">${MJ.icon('close')}</button></div>
          <div class="mj-sheet__list">${S.map(item).join('')}</div>
        </div>`;
      document.body.appendChild(el);
      const open = () => { el.hidden = false; requestAnimationFrame(() => el.classList.add('is-open')); document.documentElement.classList.add('mj-lock'); };
      const close = () => { el.classList.remove('is-open'); document.documentElement.classList.remove('mj-lock'); setTimeout(() => (el.hidden = true), 250); };
      el.querySelector('.mj-sheet__scrim').addEventListener('click', close);
      el.querySelector('.mj-sheet__head button').addEventListener('click', close);
      addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) close(); });
      document.querySelectorAll('[data-open-sheet]').forEach(b => b.addEventListener('click', open));
      return { open, close };
    },

    /* "Ver más" incremental para listas largas. */
    pager(container, items, render, { step = 10, button }) {
      let shown = 0;
      const more = () => {
        container.insertAdjacentHTML('beforeend', items.slice(shown, shown + step).map(render).join(''));
        shown += step;
        if (button) button.hidden = shown >= items.length;
      };
      if (button) button.addEventListener('click', more);
      more();
    },
  };
  window.MJ = MJ;
})();
