// Gibt alle Ansagen aller Sprachen als JSON aus: [{ language, key, text }]
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const { LANGUAGE_IDS } = await server.ssrLoadModule('/src/i18n/index.ts');
const { spokenTexts } = await server.ssrLoadModule('/src/ui/spoken.ts');
const { voiceKey } = await server.ssrLoadModule('/src/coach/voice.ts');
console.log(JSON.stringify(LANGUAGE_IDS.flatMap((language) => spokenTexts(language).map((text) => ({ language, key: voiceKey(text), text }))), null, 1));
await server.close();
