/* +Juntos — acceso por línea suscripta. Sin registro: sólo se valida el ANI (número de la línea).
   1. El número llega en el link (?dt=, ?msisdn= o ?ani=): se verifica solo, sin que lo escriba.
   2. Si no, una pantalla lo pide y no deja leer hasta confirmarlo.
   Una vez verificado vale por el mes calendario.
   Mismo sistema que PlayConcert, Retofit y Mindmusic. */
(function () {
  const ACTIVO = true; // en false el sitio entra directo

  const PAIS = {
    ar: { alta: 'http://wap.playtown.com.ar/?id=3160', prefijo: '54', largo: /^\d{10}$/, ejemplo: '11 2345 6789', ayuda: 'Ingresá característica y número, sin el 0 ni el 15 (ej. 11 2345 6789).' },
    py: { alta: 'http://wap.playtown.com.py/?id=2830', prefijo: '595', largo: /^\d{8,9}$/, ejemplo: '981 123 456', ayuda: 'Ingresá el número sin el 0 (ej. 981 123 456).' },
  }[MJ.lang];
  const CLAVE = `mj-ani-${MJ.lang}`;

  // localStorage puede fallar (modo privado): ahí se vuelve a pedir en cada página.
  const guardar = ani => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ ani, el: new Date().toISOString() })); } catch { /* sin storage */ }
  };
  const vigente = () => {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE));
      const a = new Date(g.el), h = new Date();
      return !!g.ani && a.getFullYear() === h.getFullYear() && a.getMonth() === h.getMonth();
    } catch { return false; }
  };

  // Número que llega en el link. Se saca de la URL enseguida; nunca se da por bueno sin consultarlo.
  function delLink() {
    const url = new URL(location.href), q = url.searchParams;
    let r = null;
    if (q.has('dt')) {
      try { // base64 de {a|ani, i|integrador, service, …}, como lo manda el alta de Playtown
        const d = JSON.parse(atob(q.get('dt').replace(/[ -]/g, '+').replace(/_/g, '/')));
        const ani = d.a || d.ani;
        if (ani) r = { ani: String(ani), integrador: d.i || d.integrador || undefined, servicio: (d.store && d.service) || undefined };
      } catch { /* dt ilegible: se pide el número */ }
    }
    if (!r && (q.get('msisdn') || q.get('ani'))) r = { ani: q.get('msisdn') || q.get('ani') };
    if (['dt', 'msisdn', 'ani'].some(k => q.has(k))) {
      ['dt', 'msisdn', 'ani'].forEach(k => q.delete(k));
      history.replaceState(history.state, '', url);
    }
    return r;
  }
  const link = delLink();
  if (!ACTIVO || vigente()) return;

  // Saca lo que se escribe de más: 0 inicial, prefijo del país y el 9 de celular internacional.
  const normalizar = v => {
    let d = v.replace(/\D/g, '').replace(/^0+/, '');
    if (d.startsWith(PAIS.prefijo) && !PAIS.largo.test(d)) d = d.slice(PAIS.prefijo.length).replace(/^0+/, '');
    if (MJ.lang === 'ar' && d.length === 11 && d[0] === '9') d = d.slice(1);
    return d;
  };

  const app = document.getElementById('app');
  const el = document.createElement('div');
  el.className = 'acceso';
  el.innerHTML = `
    <form class="acceso__card" role="dialog" aria-modal="true" aria-labelledby="acceso-t" novalidate>
      <img src="shared/logo.png" alt="+Juntos" width="96" height="61">
      <h2 id="acceso-t">Verificá tu suscripción</h2>
      <p>Para leer las notas necesitás el servicio activo. Ingresá el número de tu línea.</p>
      <label for="acceso-n">Número de celular</label>
      <div class="acceso__campo"><span>+${PAIS.prefijo}</span>
        <input id="acceso-n" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="20" placeholder="${PAIS.ejemplo}" aria-describedby="acceso-e"></div>
      <p class="acceso__error" id="acceso-e" role="alert"></p>
      <button type="submit">Verificar</button>
      <p class="acceso__alta">¿Todavía no tenés el servicio?</p>
      <a href="${PAIS.alta}">Suscribirme</a>
      <small>Sin registro ni contraseña: sólo chequeamos que tu línea tenga el servicio.</small>
    </form>`;
  document.body.append(el);
  app.inert = true; // lo de atrás no se toca ni se lee
  document.documentElement.classList.add('mj-lock');

  const input = el.querySelector('input'), error = el.querySelector('.acceso__error'), boton = el.querySelector('button');
  setTimeout(() => input.focus(), 100);
  const verificar = async extra => {
    if (boton.disabled) return;
    error.textContent = '';
    const n = normalizar(input.value);
    if (!PAIS.largo.test(n)) { error.textContent = PAIS.ayuda; return; }
    boton.disabled = true;
    boton.textContent = 'Verificando…';
    try {
      const r = await fetch(`${MJ.api}/suscripcion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ani: PAIS.prefijo + n, lang: MJ.lang, ...extra }),
        signal: AbortSignal.timeout(40000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { activa, mensaje } = await r.json();
      if (activa) {
        guardar(PAIS.prefijo + n);
        el.remove();
        app.inert = false;
        document.documentElement.classList.remove('mj-lock');
      } else error.textContent = mensaje || 'Tu línea no está suscripta. Consultá con tu operadora.';
    } catch {
      error.textContent = 'No pudimos verificar. Revisá tu conexión y probá de nuevo.';
    } finally {
      boton.disabled = false;
      boton.textContent = 'Verificar';
    }
  };
  el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); verificar(); });
  if (link) {
    input.value = normalizar(link.ani);
    verificar({ integrador: link.integrador, servicio: link.servicio });
  }
})();
