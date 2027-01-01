/** Überträgt die Texte aus src/i18n. Aufruf: node tools/texte/erzeugen.mjs */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ziel = new URL('../../godot/i18n/', import.meta.url);
function schreibe(name, inhalt) {
  const kopf = '# Erzeugt mit node tools/texte/erzeugen.mjs aus src/i18n.\nextends RefCounted\n\n';
  writeFileSync(new URL(name + '.gd', ziel), kopf + inhalt + '\n');
}

// Alle bisherigen Funktionen setzen ihre Werte der Reihe nach ein. Bei einer
// anderen Form soll die Übertragung abbrechen, statt still Text zu verlieren.
function vorlage(fn, pfad) {
  const marken = Array.from({ length: fn.length }, (_, i) => `{\u0001${i}}`);
  const teile = fn(...marken).split(/\{\u0001\d+\}/);
  const einsetzen = (werte) => teile.reduce((text, teil, i) => text + werte[i - 1] + teil);
  if (teile.length !== fn.length + 1 || einsetzen(marken) !== fn(...marken)) {
    throw new Error(`Unbekannte Vorlage: ${pfad}`);
  }
  const vorlage = { parts: teile };
  if (fn.length === 1 && fn(1) !== einsetzen([1])) vorlage.one = fn(1);
  return vorlage;
}

const server = await createServer({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom', logLevel: 'error',
});
try {
  const { LANGUAGES, LANGUAGE_IDS } = await server.ssrLoadModule('/src/i18n/index.ts');
  const { LESSONS, buildLesson } = await server.ssrLoadModule('/src/courses/parking.ts');
  const mostCones = Math.max(...LESSONS.map((l) => buildLesson(l).cones.length));
  for (const id of LANGUAGE_IDS) {
    const daten = JSON.stringify(LANGUAGES[id], (k, v) => typeof v === 'function' ? vorlage(v, id + '.' + k) : v, '\t');
    schreibe(id, 'const DATA := ' + daten);
  }
  const sprachen = LANGUAGE_IDS.map((id) => `\t"${id}": preload("${id}.gd").DATA,`).join('\n');
  schreibe('catalog', `const LANGUAGES := {\n${sprachen}\n}\nconst MOST_CONES := ${mostCones}`);
} finally {
  await server.close();
}
