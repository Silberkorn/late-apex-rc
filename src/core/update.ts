/** Prüft beim Start und auf Knopfdruck, ob es auf GitHub eine neuere Version gibt. Geschickt wird nur die Anfrage selbst. */
const REPO = 'Silberkorn/late-apex-rc';
/** Nicht „/latest“: Das übergeht Vorabversionen, und bisher gibt es nur solche. */
const RELEASES = `https://api.github.com/repos/${REPO}/releases?per_page=20`;
const TIMEOUT_MS = 6000;

type Version = [number, number, number];

const parse = (tag: unknown): Version | null => {
  const m = typeof tag === 'string' && /^v?(\d+)\.(\d+)\.(\d+)$/.exec(tag);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
};
const compare = (a: Version, b: Version): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Neueste Version aus der Antwort von GitHub, falls sie neuer ist als `current`. */
export function newerVersion(releases: unknown, current: string): string | null {
  let best = parse(current);
  let found = false;
  if (!best || !Array.isArray(releases)) return null;
  for (const r of releases as ({ tag_name?: unknown; draft?: unknown } | null)[]) {
    const v = r?.draft ? null : parse(r?.tag_name);
    if (v && compare(v, best) > 0) {
      best = v;
      found = true;
    }
  }
  return found ? best.join('.') : null;
}

/** Aus der geprüften Nummer gebaut statt aus der Antwort übernommen, damit nie eine fremde Adresse aufgeht. */
export const downloadPage = (version: string): string => `https://github.com/${REPO}/releases/tag/v${version}`;

/** `search`: noch nicht gefragt, `failed`: kein Internet oder eine Störung */
export type UpdateState = { state: 'search' | 'searching' | 'current' | 'failed' } | { state: 'found'; version: string };

export async function checkForUpdate(current: string, load: typeof fetch = fetch): Promise<UpdateState> {
  try {
    const answer = await load(RELEASES, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const releases: unknown = answer.ok ? await answer.json() : null;
    if (!Array.isArray(releases)) return { state: 'failed' };
    const version = newerVersion(releases, current);
    return version ? { state: 'found', version } : { state: 'current' };
  } catch {
    return { state: 'failed' };
  }
}
