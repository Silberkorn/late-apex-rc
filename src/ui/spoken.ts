import { buildLesson, LESSONS } from '../courses/parking';
import { LANGUAGES, type Language } from '../i18n';

const mostCones = Math.max(...LESSONS.map((l) => buildLesson(l).cones.length));

/**
 * Alles, was die App in einer Sprache sagen kann. Zu jedem Text gehört eine Aufnahme in
 * `src/assets/voice/<sprache>`; `tools/stimme/erzeugen.sh` spricht fehlende ein, ein Test meldet Lücken.
 */
export function spokenTexts(language: Language): string[] {
  const s = LANGUAGES[language].messages.spoken;
  return [
    ...new Set([
      s.left, s.right, s.unwind,
      ...Object.values(s.intros),
      ...Object.values(s.verdicts),
      ...Object.values(s.brakeLane),
      s.lost,
      s.gate,
      ...Array.from({ length: mostCones - 1 }, (_, i) => s.cones(i + 2)),
      ...Object.values(s.corners),
      ...Object.values(s.tips),
    ]),
  ];
}
