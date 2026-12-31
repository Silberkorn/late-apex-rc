import { describe, expect, it } from 'vitest';
import { recordings, voiceKey } from '../src/coach/voice';
import { LANGUAGE_IDS } from '../src/i18n';
import { spokenTexts } from '../src/ui/spoken';

describe.each(LANGUAGE_IDS)('Ansagen (%s)', (language) => {
  const spoken = spokenTexts(language);
  const recorded = recordings(language);

  it('haben alle eine Aufnahme (sonst: tools/stimme/erzeugen.sh)', () => {
    expect(spoken.filter((text) => !recorded.has(voiceKey(text)))).toEqual([]);
  });

  it('haben eindeutige Dateinamen', () => {
    expect(new Set(spoken.map(voiceKey)).size).toBe(spoken.length);
  });

  it('enthalten keine verwaisten Aufnahmen', () => {
    const keys = new Set(spoken.map(voiceKey));
    expect([...recorded.keys()].filter((k) => !keys.has(k))).toEqual([]);
  });
});
