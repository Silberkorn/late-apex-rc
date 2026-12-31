/// <reference types="vite/client" />

import type { Language } from '../i18n';

/** Dateiname einer Aufnahme: ergibt sich allein aus dem gesprochenen Text. */
export function voiceKey(text: string): string {
  const plain: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
  return text
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => plain[c]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/**
 * Aufnahmen direkt im Programm statt als einzelne Dateien: Die Desktop-App läuft von der
 * Platte (file://), und von dort darf Chromium keine Dateien für WebAudio nachladen.
 */
const files = import.meta.glob<string>('../assets/voice/*/*.mp3', { eager: true, query: '?inline', import: 'default' });

/** Aufnahmen einer Sprache, Schlüssel siehe `voiceKey` */
export function recordings(language: Language): Map<string, string> {
  const found = new Map<string, string>();
  for (const [path, data] of Object.entries(files)) {
    const [, folder, key] = /([a-z]+)\/([^/]+)\.mp3$/.exec(path)!;
    if (folder === language) found.set(key!, data);
  }
  return found;
}
