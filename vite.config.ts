import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative Pfade, weil die Desktop-App die Dateien direkt von der Platte lädt.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  assetsInclude: ['**/*.hdr'],
  // Bilder und Ansagen stecken im Programm, siehe photos.ts und voice.ts.
  build: { chunkSizeWarningLimit: 14000 },
  test: { include: ['tests/**/*.test.ts'] },
});
