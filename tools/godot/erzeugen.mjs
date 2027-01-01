/**
 * Lässt das Original rechnen und legt die Ergebnisse in godot/tests/daten ab. An ihnen wird die
 * Godot-Fassung gemessen. Aufruf: node tools/godot/erzeugen.mjs
 * Neu erzeugen nur, wenn sich die Rechenlogik in src/ absichtlich geändert hat.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ziel = fileURLToPath(new URL('../../godot/tests/daten/', import.meta.url));
const server = await createServer({ root: fileURLToPath(new URL('../../', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
try {
  const { daten } = await server.ssrLoadModule('/tools/godot/daten.ts');
  mkdirSync(ziel, { recursive: true });
  for (const f of readdirSync(ziel)) if (f.endsWith('.json')) rmSync(ziel + f);
  let summe = 0;
  for (const [name, machen] of Object.entries(daten())) {
    const text = JSON.stringify(machen());
    writeFileSync(`${ziel}${name}.json`, `${text}\n`);
    summe += text.length;
    console.log(name.padEnd(24), `${Math.round(text.length / 1024)} KB`);
  }
  console.log('zusammen'.padEnd(24), `${(summe / 1024 / 1024).toFixed(1)} MB`);
} finally {
  await server.close();
}
