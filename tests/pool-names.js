// The names of the starter pool (src/data/starter-pool.json) that the English screen would show in Russian: reported, never failed (KI-25).
// People add names in the app and the Monday bot commits them, so a failing test would stop every later release. Used by tests/catalog-en.test.js (not a test itself);
// run directly (`node tests/pool-names.js`, a step of .github/workflows/pages.yml) it puts one warning per name on the GitHub Actions run.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadI18n } from './i18n-loader.js';

const CYR = /[А-Яа-яЁё]/;
const json = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));

/** label → text for every Cyrillic name of a pool */
export function poolNames(pool) {
  const out = new Map(); const add = (label, v) => { if (typeof v === 'string' && CYR.test(v)) out.set(`${label}: ${v}`, v); };
  for (const p of pool.types || []) add('pool type', p.id);
  for (const p of pool.devices || []) add('pool device', p.name);
  for (const p of pool.cables || []) add('pool cable', p.id);
  for (const p of pool.catalog || []) add('pool work', p.name);
  for (const p of pool.doorcfg || []) add('pool door configuration', p.name);
  for (const p of pool.delayReasons || []) add('pool delay reason', p.id);
  for (const p of pool.culprits || []) add('pool culprit', p.id);
  for (const p of pool.problems || []) { add('pool problem', p.name); (p.descs || []).forEach((d) => add('pool problem description', d.ru)); }
  return out;
}

/** The labels of the names that stay Russian in English */
export async function untranslatedPoolNames(pool = json('../src/data/starter-pool.json').pool) {
  const { tr } = await loadI18n('en', json('../src/i18n/en.json'), json('../src/i18n/he.json'));
  return [...poolNames(pool)].filter(([, text]) => CYR.test(tr(text))).map(([label]) => label);
}

/** A GitHub Actions command: one warning annotation on the run */
export const warning = (label) => `::warning title=Pool name without English::${label.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const label of await untranslatedPoolNames()) console.log(warning(label));
}
