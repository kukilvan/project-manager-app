// Vite build configuration of the live page (src/live/, spec 14 § 6.1): base /live/, one script and one style, no PWA plugin and no web manifest.
// Run by scripts/build-nas.mjs after the app's build, into dist-nas/live/; the GitHub Pages build has no page.
// Writes sw.js beside the page with the list of its files and a name made of their content, so a new build of the app alone does not make every phone take the page again.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ROOT = fileURLToPath(new URL('./src/live/', import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
export const LIVE_BASE = '/live/';

// The page first, then its script, then the rest: the order sw.js counts on
function shellFiles(bundle) {
  const names = Object.keys(bundle).filter((n) => n !== 'index.html');
  const entry = names.find((n) => bundle[n].isEntry);
  return [LIVE_BASE, ...[entry, ...names.filter((n) => n !== entry).sort(), ...fs.readdirSync(PUBLIC).sort()].map((n) => LIVE_BASE + n)];
}
const liveWorker = () => ({
  name: 'live-worker',
  writeBundle({ dir }, bundle) {
    const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').replace(/\r\n/g, '\n'); const files = shellFiles(bundle);
    const sum = createHash('sha256').update(source);
    files.forEach((f) => sum.update(f).update(fs.readFileSync(path.join(dir, f.slice(LIVE_BASE.length) || 'index.html'))));
    fs.writeFileSync(path.join(dir, 'sw.js'), source.replace("'__LIVE_BUILD__'", JSON.stringify(sum.digest('hex').slice(0, 12))).replace("['__LIVE_FILES__']", JSON.stringify(files)));
  },
});

export default defineConfig({
  root: ROOT,
  base: LIVE_BASE,
  publicDir: PUBLIC,
  // the phones of managers are not ours to choose: older ones too
  build: { target: ['es2020', 'safari14', 'chrome87'], sourcemap: false, modulePreload: false, cssCodeSplit: false, emptyOutDir: false },
  plugins: [liveWorker()],
});
