import { describe, expect, it } from 'vitest';
import { checkForUpdate, downloadPage, newerVersion } from '../src/core/update';

const tags = (...names: string[]) => names.map((tag_name) => ({ tag_name }));

describe('Prüfung auf neue Versionen', () => {
  it('findet die neueste Version, auch bei zweistelligen Nummern und anderer Reihenfolge', () => {
    expect(newerVersion(tags('v0.1.2', 'v0.1.10', 'v0.1.9'), '0.1.2')).toBe('0.1.10');
    expect(newerVersion(tags('v1.0.0'), '0.9.9')).toBe('1.0.0');
  });

  it('meldet nichts bei gleicher oder älterer Version, Entwürfen und Unsinn', () => {
    expect(newerVersion(tags('v0.1.2', 'v0.1.1'), '0.1.2')).toBeNull();
    expect(newerVersion([{ tag_name: 'v9.0.0', draft: true }], '0.1.2')).toBeNull();
    expect(newerVersion([null, {}, { tag_name: 'v9.0.0/../x' }, { tag_name: 7 }], '0.1.2')).toBeNull();
    for (const answer of [null, {}, 'x', { message: 'rate limit' }]) expect(newerVersion(answer, '0.1.2')).toBeNull();
  });

  it('unterscheidet aktuell, neu und fehlgeschlagen', async () => {
    const failed = { state: 'failed' };
    expect(await checkForUpdate('0.1.2', () => Promise.reject(new TypeError('offline')))).toEqual(failed);
    expect(await checkForUpdate('0.1.2', async () => new Response('{}', { status: 403 }))).toEqual(failed);
    expect(await checkForUpdate('0.1.2', async () => new Response('kein JSON'))).toEqual(failed);
    expect(await checkForUpdate('0.1.2', async () => Response.json({ message: 'rate limit' }))).toEqual(failed);
    expect(await checkForUpdate('0.1.2', async () => Response.json(tags('v0.1.2')))).toEqual({ state: 'current' });
    expect(await checkForUpdate('0.1.2', async () => Response.json(tags('v0.2.0')))).toEqual({ state: 'found', version: '0.2.0' });
  });

  it('führt nur zur eigenen Download-Seite', () => {
    expect(downloadPage('0.2.0')).toBe('https://github.com/Silberkorn/late-apex-rc/releases/tag/v0.2.0');
  });

  it('kennt die eigene Versionsnummer', () => {
    expect(__APP_VERSION__).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
