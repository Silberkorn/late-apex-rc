// Legt Schriften, Ansagen und Logo für die Godot-Fassung bereit: node tools/godot/zutaten.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const target = join(root, 'godot/assets');
const fonts = { barlow: ['500-normal'], 'barlow-semi-condensed': ['500-normal', '600-normal', '700-normal', '500-italic', '700-italic'] };

rmSync(join(target, 'stimme'), { recursive: true, force: true });
mkdirSync(join(target, 'schrift'), { recursive: true });
for (const [family, styles] of Object.entries(fonts))
  for (const style of styles) cpSync(join(root, `node_modules/@fontsource/${family}/files/${family}-latin-${style}.woff2`), join(target, `schrift/${family}-${style}.woff2`));
cpSync(join(root, 'src/assets/voice'), join(target, 'stimme'), { recursive: true });
cpSync(join(root, 'src/assets/icon.png'), join(target, 'icon.png'));
writeFileSync(join(target, '.gitignore'), '# Alles hier entsteht mit node tools/godot/zutaten.mjs.\n*\n!.gitignore\n');
