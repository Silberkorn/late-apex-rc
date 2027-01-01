// node tools/godot-export/erzeugen.mjs [--pruefen]
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';

const tool = import.meta.dirname;
const ziel = resolve(tool, '../../godot/welt/modelle');
const fotos = resolve(tool, '../../src/assets/photo');
const pruefen = process.argv[2] === '--pruefen';
if (pruefen && !process.env.GODOT) throw new Error('GODOT muss auf Godot 4.8 zeigen');
const temp = mkdtempSync(join(tmpdir(), 'godot-export-'));
const seite = join(temp, 'seite');

function erzeugen(name) {
  const out = join(temp, name);
  mkdirSync(out);
  mkdirSync(out + '-profil');
  // Nur das bereits installierte Programm starten, ohne den Download der Electron-CLI.
  const paket = resolve(tool, '../../node_modules/electron');
  const electron = join(paket, 'dist', readFileSync(join(paket, 'path.txt'), 'utf8').trim());
  execFileSync(electron, [join(tool, 'export.cjs'), join(seite, 'index.html'), out], { stdio: 'inherit' });
  for (const file of readdirSync(fotos)) {
    if (/^(sky[.-]|(track|lot|grass)-)/.test(file)) copyFileSync(join(fotos, file), join(out, file));
  }
  return out;
}

try {
  // Lokale Seite ohne Server und ohne Änderung am normalen App-Build.
  await build({
    root: tool, base: './', configFile: false, publicDir: false, logLevel: 'error',
    assetsInclude: ['**/*.hdr'], build: { outDir: seite, minify: false },
  });
  if (process.argv[2] !== '--nur-bauen') {
    const out = erzeugen('modelle');
    const files = readdirSync(out).sort();
    if (pruefen) {
      const zweit = erzeugen('vergleich');
      if (files.join() !== readdirSync(zweit).sort().join()) throw new Error('Abweichende Dateiliste');
      for (const file of files) {
        if (!readFileSync(join(out, file)).equals(readFileSync(join(zweit, file)))) throw new Error('Abweichung: ' + file);
      }
      console.log(files.length, 'Dateien bytegleich');
    }
    mkdirSync(ziel, { recursive: true });
    for (const file of files) copyFileSync(join(out, file), join(ziel, file));
    console.log('Fertig:', files.length, 'Dateien in godot/welt/modelle');
    if (pruefen) {
      execFileSync(resolve(tool, '../godot/pruefen.sh'), { stdio: 'inherit' });
      const home = join(temp, 'godot');
      mkdirSync(home);
      execFileSync(process.env.GODOT, ['--headless', '--path', resolve(tool, '../../godot'), '-s', 'tests/modell_export.gd'], {
        stdio: 'inherit', env: { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, APPDATA: home },
      });
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
