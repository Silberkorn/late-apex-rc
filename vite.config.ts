import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative Pfade, weil die Desktop-App die Dateien direkt von der Platte lädt.
  base: './',
  assetsInclude: ['**/*.hdr'],
  // Bilder und Ansagen stecken im Programm, siehe photos.ts und voice.ts.
  build: { chunkSizeWarningLimit: 14000 },
  test: { include: ['tests/**/*.test.ts'] },
});
