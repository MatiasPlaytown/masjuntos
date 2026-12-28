/* Rehace el histórico (api/_lib/base/*.json) recorriendo todo el WordPress desde enero 2024.
   No hace falta para ver notas nuevas; sí conviene cada tanto, para que se vayan las que
   se borraron en WordPress. Uso: node tools/base.mjs */
import { writeFile } from 'node:fs/promises';
import { recorrer } from '../api/_lib/contenido.mjs';

for (const lang of ['ar', 'py']) {
  const notas = await recorrer(lang);
  if (!notas.length) throw new Error(`${lang}: listado vacío`);
  await writeFile(new URL(`../api/_lib/base/${lang}.json`, import.meta.url), JSON.stringify(notas));
  console.log(lang, notas.length);
}
