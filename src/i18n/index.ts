import { de, type Messages } from './de';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';

/** Eine weitere Sprache ist eine neue Datei neben de.ts plus ein Eintrag hier und Aufnahmen in `src/assets/voice`. */
export const LANGUAGES = {
  de: { name: 'Deutsch', locale: 'de-DE', messages: de },
  en: { name: 'English', locale: 'en-US', messages: en },
  fr: { name: 'Français', locale: 'fr-FR', messages: fr },
  es: { name: 'Español', locale: 'es-ES', messages: es },
} satisfies Record<string, { name: string; locale: string; messages: Messages }>;

export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[];

/** Aktuelle Sprache und ihre Texte; beim Import immer der jeweils gültige Stand. */
export let language: Language = 'de';
export let t: Messages = de;

export function setLanguage(id: Language): void {
  language = id;
  t = LANGUAGES[id].messages;
}

export const locale = (): string => LANGUAGES[language].locale;

/** Erste unterstützte Sprache des Systems, sonst Englisch */
export function preferredLanguage(wanted: readonly string[]): Language {
  for (const tag of wanted) {
    const id = LANGUAGE_IDS.find((l) => tag.toLowerCase().split('-')[0] === l);
    if (id) return id;
  }
  return 'en';
}
