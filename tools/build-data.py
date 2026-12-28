#!/usr/bin/env python3
"""Genera shared/data.js a partir del export WXR de WordPress.

Uso:  python3 -I tools/build-data.py msjuntos.WordPress.YYYY-MM-DD.xml [notas_por_seccion]

- Agrupa las ~25 categorías de WP en 7 secciones (cada una con su color).
- Deduplica AR/PY por título (prefiere AR).
- Limpia el HTML del cuerpo (sin estilos inline, bajada <h4> → dek, negritas-título → <h3>).
- Fotos: usa las de Unsplash que ya están en la nota; si no tiene, toma una del
  banco de la sección (fotos de Unsplash usadas en otras notas de esa sección).
"""
import html as H
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

NS = {'content': 'http://purl.org/rss/1.0/modules/content/', 'wp': 'http://wordpress.org/export/1.2/'}
ROOT = Path(__file__).resolve().parent.parent

# Orden = prioridad cuando una nota tiene varias categorías.
SECTIONS = [
    ('astros', 'Astros', 'Signos, energía y lo que dicen las estrellas sobre vos.',
     {'astros-juntos', 'datos-curiosos-signos', 'astrologia'}),
    ('nutrify', 'Nutrify', 'Comer rico, sano y sin culpa. Recetas, datos y trucos.',
     {'nutrify', 'comesano', 'come-sano', 'recetas', 'ladodulce'}),
    ('bienestar', 'Bienestar', 'Cuidarte por dentro: mente, descanso y calma.',
     {'cuidadobienestar', 'mindfulness'}),
    ('fitness', 'Fitness', 'Moverte a tu ritmo, con ganas y sin presión.',
     {'fitness'}),
    ('belleza', 'Belleza', 'Piel, pelo, maquillaje y moda con tu estilo.',
     {'belleza', 'maquillaje', 'moda', 'ropa'}),
    ('pareja', 'Sexo & Pareja', 'Amor, deseo y vínculos, sin tabúes.',
     {'sexopareja', 'amorelaciones'}),
    ('viajes', 'Viajes', 'Escapadas, destinos y planes para salir a descubrir.',
     {'viajes'}),
    ('mujer', '+Mujer', 'Trabajo, casa, vínculos y todo lo que te pasa.',
     {'mujer', 'juntos', 'juntos-especial', 'farandula', 'sabiasque', 'sin-categoria', 'uncategorized-py'}),
]
SUB_LABELS = {
    'recetas': 'Recetas', 'ladodulce': 'Lado dulce', 'comesano': 'Comé sano', 'come-sano': 'Comé sano',
    'sabiasque': 'Sabías qué', 'mindfulness': 'Mindfulness', 'maquillaje': 'Maquillaje', 'moda': 'Moda',
    'ropa': 'Moda', 'amorelaciones': 'Amor', 'farandula': 'Farándula',
    'datos-curiosos-signos': 'Datos curiosos',
}
UNSPLASH = re.compile(r'photo-(\d{10,13}-[0-9a-f]{12})')


def section_of(cats):
    for key, *_rest, members in SECTIONS:
        if cats & members:
            return key
    return 'mujer'


def clean_body(raw):
    s = raw.replace('\r', '')
    dek = ''
    m = re.match(r'\s*(?:<hr\s*/?>\s*)?<h[2-6][^>]*>(.*?)</h[2-6]>\s*(?:<hr\s*/?>)?', s, re.S)
    if m:
        dek = re.sub('<[^>]+>', '', m.group(1)).strip()
        s = s[m.end():]
    s = re.sub(r'<hr\s*/?>', '', s)
    s = re.sub(r'\s(style|class|width|height|id|align)="[^"]*"', '', s)
    s = re.sub(r'</?(span|div|font|section)[^>]*>', '', s)
    s = re.sub(r'\[/?caption[^\]]*\]', '', s)
    s = re.sub(r'<a [^>]*>(.*?)</a>', r'\1', s, flags=re.S)  # links externos fuera

    # imágenes: sólo Unsplash, reescritas al CDN
    def img(m_):
        u = UNSPLASH.search(m_.group(0))
        return f'\n<figure><img src="@U:{u.group(1)}" alt="" loading="lazy"></figure>\n' if u else ''
    s = re.sub(r'<img[^>]*>', img, s)

    # Bloques: WP guarda párrafos separados por línea en blanco (wpautop) y a veces <p>.
    s = re.sub(r'</?p[^>]*>', '\n\n', s)
    blocks = [b.strip() for b in re.split(r'\n\s*\n', s) if b.strip()]
    # encabezados pegados al texto siguiente → bloques separados; todos como <h3>
    split = []
    for b in blocks:
        m3 = re.match(r'^<h\d[^>]*>(.*?)</h\d>\s*(.*)$', b, re.S)
        if m3:
            split.append(f'<h3>{re.sub("<[^>]+>", "", m3.group(1)).strip()}</h3>')
            if m3.group(2).strip():
                split.append(m3.group(2).strip())
        else:
            split.append(b)
    blocks = split
    out = []
    for b in blocks:
        if b.startswith('<figure') or re.match(r'<(h\d|ul|ol|blockquote|table)', b):
            out.append(b)
            continue
        # "<strong>Título</strong>\ntexto"  → <h3> + <p>
        m2 = re.match(r'^<(strong|b)>(.{3,110}?)</\1>\s*(?:<br\s*/?>)?\s*\n?(.*)$', b, re.S)
        if m2 and not re.sub('<[^>]+>', '', m2.group(2)).strip().endswith(('.', ',')) or (m2 and not m2.group(3).strip()):
            title = re.sub('<[^>]+>', '', m2.group(2)).strip().rstrip(':')
            rest = m2.group(3).strip()
            if title and (rest or len(title) < 90):
                out.append(f'<h3>{title}</h3>')
                if rest:
                    out.append('<p>' + rest.replace('\n', '<br>') + '</p>')
                continue
        out.append('<p>' + b.replace('\n', ' ') + '</p>')
    body = '\n'.join(out)
    body = re.sub(r'<p>\s*(&nbsp;|<br\s*/?>)?\s*</p>', '', body)
    body = re.sub(r'<h3>\s*</h3>', '', body)
    # si el primer párrafo es una bajada en itálica, pasa a ser el dek
    m4 = re.match(r'\s*<p><em>(.{20,260}?)</em></p>\s*', body, re.S)
    if m4:
        if not dek:
            dek = re.sub('<[^>]+>', '', m4.group(1)).strip()
        body = body[m4.end():]
    return dek, body


def main():
    src = Path(sys.argv[1])
    per_section = int(sys.argv[2]) if len(sys.argv) > 2 else 5
    root = ET.parse(src).getroot()

    posts, seen = [], {}
    pool = defaultdict(list)
    for it in root.findall('./channel/item'):
        if it.find('wp:status', NS).text != 'publish':
            continue
        title = H.unescape(it.find('title').text or '').strip()
        if not title:
            continue
        lang = [c.get('nicename') for c in it.findall('category') if c.get('domain') == 'language']
        cats = {c.get('nicename') for c in it.findall('category') if c.get('domain') == 'category'}
        raw = it.find('content:encoded', NS).text or ''
        meta = ''.join((m.text or '') for m in it.iter('{http://wordpress.org/export/1.2/}meta_value'))
        photos = list(dict.fromkeys(UNSPLASH.findall(raw + meta)))
        sec = section_of(cats)
        for p in photos:
            if p not in pool[sec]:
                pool[sec].append(p)
        key = title.lower()
        rec = dict(
            id=int(it.find('wp:post_id', NS).text), title=title, sec=sec,
            sub=next((SUB_LABELS[c] for c in cats if c in SUB_LABELS), ''),
            date=it.find('wp:post_date', NS).text[:10], lang=lang[0] if lang else 'ar',
            raw=raw, photos=photos,
        )
        if key in seen:
            if seen[key]['lang'] == 'ar':
                continue
            posts.remove(seen[key])
        seen[key] = rec
        posts.append(rec)

    dead = set((ROOT / 'tools/unsplash-404.txt').read_text().split()) if (ROOT / 'tools/unsplash-404.txt').exists() else set()
    for k in pool:
        pool[k] = [p for p in pool[k] if p not in dead]

    # +Mujer casi no tiene fotos propias: le prestamos de belleza/bienestar/pareja.
    global MUJER_FALLBACK
    MUJER_FALLBACK = [p for k in ('belleza', 'bienestar', 'pareja') for p in pool[k][::3]]
    if len(pool['mujer']) < 6:
        pool['mujer'] = pool['mujer'] + MUJER_FALLBACK

    posts.sort(key=lambda r: r['date'], reverse=True)
    counts = defaultdict(int)
    for r in posts:
        counts[r['sec']] += 1

    CURATED = json.loads((ROOT / 'tools/fotos-curadas.json').read_text())
    out, used = [], defaultdict(int)
    for key, *_ in SECTIONS:
        chosen = [r for r in posts if r['sec'] == key][:per_section]
        for r in chosen:
            dek, body = clean_body(r['raw'])
            for d in dead:
                body = body.replace(f'<figure><img src="@U:{d}" alt="" loading="lazy"></figure>', '')
            text = re.sub('<[^>]+>', ' ', body)
            words = len(text.split())
            if words < 60:
                continue
            # Portada: siempre del banco curado de la sección (fotos claras, aptas para portada).
            # Si la foto propia de la nota está en el banco, se usa esa.
            cur = CURATED.get(key) or pool[key]
            own = [p for p in r['photos'] if p in cur]
            img = own[0] if own else cur[(r['id'] + used[key]) % len(cur)]
            used[key] += 1
            lead = bool(dek)
            if not dek:
                first = re.sub(r'\s+', ' ', H.unescape(re.sub('<[^>]+>', ' ', body.split('</p>')[0]))).strip()
                dek = (first[:150].rsplit(' ', 1)[0] + '…') if len(first) > 150 else first
            out.append(dict(id=r['id'], t=r['title'], s=key, sub=r['sub'], d=r['date'],
                            img=img, dek=H.unescape(dek), lead=int(lead), min=max(2, round(words / 200)), body=body))

    sections = [dict(key=k, name=n, desc=d, total=counts[k], pool=CURATED.get(k, pool[k][:12])) for k, n, d, _ in SECTIONS]
    js = ('// Generado por tools/build-data.py desde el export de WordPress. No editar a mano.\n'
          f'window.MJ_SECTIONS = {json.dumps(sections, ensure_ascii=False)};\n'
          f'window.MJ_TOTAL = {len(posts)};\n'
          f'window.MJ_NOTES = {json.dumps(out, ensure_ascii=False)};\n')
    dest = ROOT / 'shared/data.js'
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(js)
    print(f'{len(posts)} notas únicas · {len(out)} en el prototipo · {dest.stat().st_size // 1024} KB')
    for s in sections:
        print(f"  {s['key']:10} {s['total']:4} notas · {len(s['pool'])} fotos en banco")


if __name__ == '__main__':
    main()
