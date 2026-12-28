/* +Juntos — markup de las tres pantallas (home, sección, nota). Datos y utilidades en shared/core.js */
(function () {
  const { esc, icon, img, noteUrl, secUrl } = MJ;
  const app = document.getElementById('app');
  const page = document.body.dataset.page;

  /* ---------- piezas ---------- */
  const header = (extra = '') => `
    <header class="top">
      <a class="top__logo" href="index.html" aria-label="+Juntos, inicio"><img src="shared/logo.png" alt="+Juntos" width="76" height="48"></a>
      ${extra}
      <button class="top__btn" data-open-search aria-label="Buscar">${icon('search')}</button>
    </header>`;

  const pill = (k, sub) => {
    const s = MJ.sec(k);
    return `<span class="pill" data-s="${k}">${icon(k)}${esc(s.name)}${sub ? `<em>· ${esc(sub)}</em>` : ''}</span>`;
  };

    const secnav = (active) => `
    <nav class="secnav" aria-label="Secciones">${MJ.sections.map(s => `
      <a data-s="${s.key}" href="${secUrl(s.key)}" class="${s.key === active ? 'is-on' : ''}">${icon(s.key)}${esc(s.name)}</a>`).join('')}
    </nav>`;

  const cardTall = n => `
    <a class="card card--tall" data-s="${n.s}" href="${noteUrl(n.id)}">
      <div class="card__img"><img src="${img(n.img, 520)}" alt="" loading="lazy"></div>
      <div class="card__body">${pill(n.s)}<h3>${esc(n.t)}</h3></div>
    </a>`;

  const cardRow = n => `
    <a class="row" data-s="${n.s}" href="${noteUrl(n.id)}">
      <div class="row__img"><img src="${img(n.img, 240)}" alt="" loading="lazy"></div>
      <div class="row__txt">${pill(n.s, n.sub)}<h3>${esc(n.t)}</h3></div>
    </a>`;

  const nav = active => `
    <nav class="dock" aria-label="Navegación">
      <a href="index.html" class="${active === 'home' ? 'is-on' : ''}">${icon('home')}<span>Inicio</span></a>
      <button data-open-sheet>${icon('grid')}<span>Secciones</span></button>
      <button data-open-search>${icon('search')}<span>Buscar</span></button>
    </nav>`;

  const footer = () => `
    <footer class="foot">
      <div class="foot__wave" aria-hidden="true"></div>
      <img src="shared/logo.png" alt="+Juntos" width="96" height="61">
      <p>Un lugar para leer lo que te pasa: amor, cuerpo, cabeza y todo lo demás.</p>
      <div class="foot__secs">${MJ.sections.map(s => `<a data-s="${s.key}" href="${secUrl(s.key)}">${esc(s.name)}</a>`).join('')}</div>
      <small>Notas nuevas todos los días · Playtown</small>
    </footer>`;

  // Cinta curva con las secciones que corre de borde a borde.
  // Se dibuja en píxeles reales (sin estirar el SVG) y se rehace al cambiar el ancho.
  const ribbon = () => `<div class="ribbon" aria-hidden="true"></div>`;
  function drawRibbon(el) {
    const NS = 'http://www.w3.org/2000/svg';
    const unit = MJ.sections.map(s => s.name).join('  ✦  ') + '  ✦  ';
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight;
      const amp = Math.min(34, H * 0.28), mid = H / 2, waves = Math.max(1.5, W / 520);
      // onda que arranca y termina fuera de la pantalla
      const x0 = -80, x1 = W + 80, steps = 48;
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const x = x0 + (x1 - x0) * i / steps;
        const y = mid + Math.sin((i / steps) * Math.PI * 2 * waves + 0.6) * amp;
        d += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <defs><linearGradient id="rbg" gradientUnits="userSpaceOnUse" x1="0" x2="${W}" y1="0" y2="0">
          <stop offset="0" stop-color="#FFC4A8"/><stop offset=".35" stop-color="#F9A3C3"/><stop offset=".7" stop-color="#E7A6E8"/><stop offset="1" stop-color="#C7A3F3"/></linearGradient></defs>
        <path id="rb" d="${d}" fill="none"/>
        <use href="#rb" class="ribbon__band"/>
        <text class="ribbon__probe" x="-9999" y="-9999">${esc(unit)}</text>
        <text><textPath href="#rb" startOffset="0"></textPath></text>
      </svg>`;
      const unitLen = el.querySelector('.ribbon__probe').getComputedTextLength() || 600;
      const pathLen = el.querySelector('#rb').getTotalLength();
      const tp = el.querySelector('textPath');
      tp.textContent = unit.repeat(Math.ceil(pathLen / unitLen) + 2);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const an = document.createElementNS(NS, 'animate');
        an.setAttribute('attributeName', 'startOffset');
        an.setAttribute('from', '0');
        an.setAttribute('to', String(-unitLen));
        an.setAttribute('dur', `${(unitLen / 38).toFixed(1)}s`);
        an.setAttribute('repeatCount', 'indefinite');
        tp.appendChild(an);
      }
    };
    draw();
    let w = el.clientWidth;
    new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; draw(); } }).observe(el);
  }

  // Slider de portada: 4 notas de secciones distintas, autoplay con barritas de progreso.
  const slider = (list) => `
    <section class="slider" aria-roledescription="carrusel" aria-label="Notas destacadas" data-s="${list[0].s}">
      <div class="slider__stage">
        ${list.map((n, i) => `
        <article class="slide ${i === 0 ? 'is-on' : ''}" data-s="${n.s}" aria-roledescription="diapositiva" aria-label="${i + 1} de ${list.length}" ${i ? 'aria-hidden="true"' : ''}>
          <div class="slide__bg"></div>
          <span class="slide__ghost" aria-hidden="true">${icon(n.s)}</span>
          <a class="slide__img" href="${noteUrl(n.id)}" tabindex="${i ? -1 : 0}">
            <img src="${img(n.img, 900)}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>
            <span class="slide__sticker">${icon(n.s)}</span>
          </a>
          <div class="slide__txt">
            ${pill(n.s, n.sub)}
            <h2><a href="${noteUrl(n.id)}" tabindex="${i ? -1 : 0}">${esc(n.t).split(' ').map((w, j) => `<span style="--d:${j}">${w}</span>`).join(' ')}</a></h2>
            <a class="slide__go" href="${noteUrl(n.id)}" tabindex="${i ? -1 : 0}">Leer nota ${icon('arrow')}</a>
          </div>
        </article>`).join('')}
      </div>
      <div class="slider__ui">
        <div class="slider__dots" role="tablist">${list.map((n, i) => `
          <button role="tab" data-s="${n.s}" class="${i === 0 ? 'is-on' : ''}" aria-label="Ver nota ${i + 1}: ${esc(MJ.sec(n.s).name)}"><i><b></b></i></button>`).join('')}
        </div>
        <div class="slider__arrows">
          <button class="slider__prev" aria-label="Anterior">${icon('back')}</button>
          <button class="slider__next" aria-label="Siguiente">${icon('arrow')}</button>
        </div>
      </div>
    </section>`;

  function initSlider(root) {
    const slides = [...root.querySelectorAll('.slide')];
    const dots = [...root.querySelectorAll('.slider__dots button')];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DUR = 6500;
    let cur = 0, timer, paused = false;
    const go = (i, dir = 1) => {
      i = (i + slides.length) % slides.length;
      if (i === cur) return;
      slides[cur].classList.remove('is-on');
      slides[cur].classList.add(dir > 0 ? 'is-out' : 'is-out-back');
      const prev = slides[cur];
      setTimeout(() => prev.classList.remove('is-out', 'is-out-back'), 700);
      slides.forEach((s, j) => {
        s.setAttribute('aria-hidden', j === i ? 'false' : 'true');
        s.querySelectorAll('a').forEach(a => a.tabIndex = j === i ? 0 : -1);
      });
      slides[i].classList.toggle('from-back', dir < 0);
      slides[i].classList.add('is-on');
      dots.forEach((d, j) => { d.classList.toggle('is-on', j === i); d.classList.toggle('is-done', j < i); });
      root.dataset.s = slides[i].dataset.s;
      cur = i;
      restart();
    };
    const restart = () => {
      clearTimeout(timer);
      // reinicia la animación de la barrita activa
      dots.forEach(d => { const bar = d.querySelector('b'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; });
      if (!reduce && !paused) timer = setTimeout(() => go(cur + 1), DUR);
    };
    const pause = (p) => { paused = p; root.classList.toggle('is-paused', p); if (p) clearTimeout(timer); else restart(); };
    root.style.setProperty('--dur', DUR + 'ms');
    dots.forEach((d, i) => d.addEventListener('click', () => go(i, i > cur ? 1 : -1)));
    root.querySelector('.slider__prev').addEventListener('click', () => go(cur - 1, -1));
    root.querySelector('.slider__next').addEventListener('click', () => go(cur + 1, 1));
    root.addEventListener('mouseenter', () => pause(true));
    root.addEventListener('mouseleave', () => pause(false));
    root.addEventListener('focusin', () => pause(true));
    root.addEventListener('focusout', () => pause(false));
    document.addEventListener('visibilitychange', () => pause(document.hidden));
    // swipe
    let x0 = null, y0 = 0, moved = false;
    root.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; moved = false; });
    root.addEventListener('pointerup', e => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { moved = true; go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }
      x0 = null;
    });
    root.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
    restart();
  }

  /* ---------- HOME ---------- */
  function home() {
    const latest = MJ.sections.map(s => MJ.inSec(s.key)[0]).filter(Boolean).sort((x, y) => y.d.localeCompare(x.d));
    const picks = latest.slice(0, 4);
    const used = new Set(picks.map(n => n.id));
    const fresh = MJ.mix(7, used);
    fresh.forEach(n => used.add(n.id));

    const blocks = MJ.sections.map((s, i) => {
      const list = MJ.inSec(s.key).filter(n => !used.has(n.id)).slice(0, 3);
      if (!list.length) return '';
      const [a, b, c] = list;
      return `
      <section class="block ${i % 2 ? 'block--flip' : ''}" data-s="${s.key}">
        <header class="block__head">
          <span class="block__ico">${icon(s.key)}</span>
          <div><h2>${esc(s.name)}</h2><p>${esc(s.desc)}</p></div>
          <a class="more" href="${secUrl(s.key)}" aria-label="Ver todo ${esc(s.name)}">${icon('arrow')}</a>
        </header>
        <div class="bento">
          <a class="bento__text" href="${noteUrl(a.id)}">
            <span class="bento__thumb"><img src="${img(a.img, 640)}" alt="" loading="lazy"></span>
            <h3>${esc(a.t)}</h3><p>${esc(a.dek)}</p>
            <span class="bento__go">Leer ${icon('arrow')}</span>
          </a>
          ${b ? `<a class="bento__photo" href="${noteUrl(b.id)}"><img src="${img(b.img, 520)}" alt="" loading="lazy"><h3>${esc(b.t)}</h3></a>` : ''}
          ${c ? `<a class="bento__photo bento__photo--wide" href="${noteUrl(c.id)}"><img src="${img(c.img, 720)}" alt="" loading="lazy"><h3>${esc(c.t)}</h3></a>` : ''}
        </div>
      </section>`;
    }).join('');

    app.innerHTML = `
      ${header()}
      <main>
        ${secnav()}
        ${slider(picks)}

        ${ribbon()}

        <section class="rail">
          <div class="rail__head"><h2>Lo nuevo</h2></div>
          <div class="rail__track">${fresh.map(cardTall).join('')}</div>
        </section>

        ${blocks}
      </main>
      ${footer()}
      ${nav('home')}`;

    initSlider(app.querySelector('.slider'));
    drawRibbon(app.querySelector('.ribbon'));
  }

  /* ---------- SECCIÓN ---------- */
  function seccion() {
    const k = MJ.sections.some(s => s.key === MJ.param('s')) ? MJ.param('s') : MJ.sections[0].key;
    const s = MJ.sec(k);
    document.title = `${s.name} · +Juntos`;
    const all = MJ.inSec(k);
    const subs = MJ.subs(k);

    app.innerHTML = `
      ${header(`<a class="top__back" href="index.html" aria-label="Volver">${icon('back')}</a>`)}
      ${secnav(k)}
      <main data-s="${k}">
        <section class="shero">
          <div class="shero__blob">${icon(k)}</div>
          <p class="shero__count"><i></i>Notas nuevas todos los días</p>
          <h1>${esc(s.name)}</h1>
          <p class="shero__desc">${esc(s.desc)}</p>
        </section>
        ${subs.length ? `<div class="chips" role="tablist">
          <button class="is-on" data-sub="">Todo</button>${subs.map(x => `<button data-sub="${esc(x)}">${esc(x)}</button>`).join('')}
        </div>` : ''}
        <section class="slist">
        </section>
        <div class="vermas"><button class="next__all" data-s="${k}">Ver más notas</button></div>
        <section class="others">
          <h2>Otras secciones</h2>
          <div class="others__grid">${MJ.sections.filter(x => x.key !== k).map(x => `
            <a data-s="${x.key}" href="${secUrl(x.key)}"><span>${icon(x.key)}</span>${esc(x.name)}</a>`).join('')}</div>
        </section>
      </main>
      ${footer()}
      ${nav()}`;

    // Destacada + lista de a tandas; los filtros rearman todo.
    const TANDA = 12;
    const cont = app.querySelector('.slist');
    const boton = app.querySelector('.vermas button');
    let lista = [], hasta = 0;
    const mas = () => {
      cont.querySelector('.rows').insertAdjacentHTML('beforeend', lista.slice(hasta, hasta + TANDA).map(cardRow).join(''));
      hasta += TANDA;
      boton.hidden = hasta >= lista.length;
    };
    const mostrar = sub => {
      const [lead, ...rest] = sub ? all.filter(n => n.sub === sub) : all;
      cont.innerHTML = `
        <a class="lead" href="${noteUrl(lead.id)}">
          <div class="lead__img"><img src="${img(lead.img, 900)}" alt=""></div>
          <div class="lead__txt">${lead.sub ? `<span class="tag">${esc(lead.sub)}</span>` : ''}<h2>${esc(lead.t)}</h2><p>${esc(lead.dek)}</p></div>
        </a>
        <div class="rows"></div>`;
      lista = rest;
      hasta = 0;
      mas();
    };
    boton.addEventListener('click', mas);
    mostrar('');
    app.querySelectorAll('.chips button').forEach(b => b.addEventListener('click', () => {
      app.querySelectorAll('.chips button').forEach(x => x.classList.toggle('is-on', x === b));
      mostrar(b.dataset.sub);
    }));
  }

  /* ---------- NOTA ---------- */
  async function nota() {
    const n = await MJ.full(MJ.param('id') || MJ.notes[0].id);
    if (!n) return aviso('Esta nota ya no está', 'Pero hay muchas más para leer.', '<a class="next__all" href="index.html">Ir al inicio</a>');
    const s = MJ.sec(n.s);
    const nx = MJ.next(n);
    document.title = `${n.t} · +Juntos`;

    app.innerHTML = `
      <div class="readbar" data-s="${n.s}"><i></i></div>
      ${header(`<a class="top__back" href="${secUrl(n.s)}" aria-label="Volver a ${esc(s.name)}">${icon('back')}</a>`)}
      <main class="note" data-s="${n.s}">
        <div class="note__cover"><img src="${img(n.img, 1200)}" alt=""></div>
        <article class="note__art">
          <header class="note__head">
            <a href="${secUrl(n.s)}">${pill(n.s, n.sub)}</a>
            <h1>${esc(n.t)}</h1>
            ${n.dek ? `<p class="note__dek">${esc(n.dek)}</p>` : ''}
            <p class="note__meta">${icon('clock')} ${n.min} min de lectura</p>
          </header>
          <div class="prose">${n.body}</div>
          <div class="note__end" aria-hidden="true">${icon(n.s)}</div>
        </article>
        <section class="next">
          <p class="next__label">Seguí leyendo en ${esc(s.name)}</p>
          <a class="next__card" href="${noteUrl(nx.id)}">
            <img src="${img(nx.img, 700)}" alt="" loading="lazy">
            <div><h2>${esc(nx.t)}</h2><span>Leer nota ${icon('arrow')}</span></div>
          </a>
          <a class="next__all" href="${secUrl(n.s)}">Ver todo ${esc(s.name)}</a>
        </section>
      </main>
      ${footer()}
      ${nav()}`;

    MJ.readingProgress(app.querySelector('.readbar'), app.querySelector('.note__art'));
  }

  /* ---------- arranque ---------- */
  function aviso(titulo, texto, accion) {
    app.innerHTML = `${header()}<main class="aviso" data-s="mujer"><h1>${titulo}</h1><p>${texto}</p>${accion}</main>`;
    // sin notas cargadas no hay dónde buscar
    if (!MJ.notes.length) app.querySelector('[data-open-search]').remove();
  }

  async function arrancar() {
    app.innerHTML = `${header()}<main class="cargando" role="status" aria-label="Cargando notas"><i></i><i></i><i></i></main>`;
    try {
      await MJ.load();
      await ({ home, seccion, nota }[page] || home)();
    } catch (e) {
      console.error(e);
      aviso('No pudimos cargar las notas', 'Fijate la conexión y probá de nuevo.', '<button class="next__all">Reintentar</button>');
      app.querySelector('.aviso button').addEventListener('click', () => location.reload());
      if (!MJ.notes.length) return;
    }
    MJ.mountSearch({ card: cardRow });
    MJ.mountSheet({
      item: s => `<a class="sheet-item" data-s="${s.key}" href="${secUrl(s.key)}"><span>${icon(s.key)}</span><b>${esc(s.name)}</b>${icon('arrow', 'sheet-item__go')}</a>`,
    });
  }
  arrancar();
})();
