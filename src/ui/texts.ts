import type { CornerResult } from '../coach/braking';
import type { Verdict } from '../coach/unwind';
import { t } from '../i18n';
import type { ParkingResult } from '../session/parkingSession';
import { number } from './dom';

const SEVERITY: Verdict[] = ['missed', 'late', 'snapped', 'short', 'ok', 'clean'];

/** Genau ein Satz: für ein Kind zählt nur der wichtigste Hinweis. */
export function parkingAdvice(r: ParkingResult): string {
  const { verdicts, lost, cones, gate } = t.spoken;
  const worst = SEVERITY.find((v) => r.scores.some((s) => s.verdict === v));
  if (worst && worst !== 'clean' && worst !== 'ok') return verdicts[worst];
  if (r.lost) return lost;
  if (r.conesHit > 1) return cones(r.conesHit);
  if (!r.throughGate) return gate;
  return verdicts[worst ?? 'ok'];
}

export function tipText(r: Pick<CornerResult, 'tip' | 'brakeDelta' | 'apexMiss'>): string {
  const meters = number(r.tip === 'missedApex' ? r.apexMiss : Math.abs(r.brakeDelta ?? 0));
  return t.race.tips[r.tip](meters);
}

export const cornerName = (id: string): string => t.spoken.corners[id] ?? id;

export const lapTime = (seconds: number): string => `${number(seconds, 2)} s`;
