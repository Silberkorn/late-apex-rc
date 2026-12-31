import { describe, expect, it } from 'vitest';
import { UnwindCoach, type CornerScore } from '../src/coach/unwind';
import { buildLesson, LESSONS } from '../src/courses/parking';
import { holdSpeed, idealSteer } from '../src/sim/autopilot';
import { CARS } from '../src/sim/carSpec';
import { carAt, FRAME } from './helpers';

/** Fährt eine Übung; `hand` verändert, was der gute Fahrer lenken würde. */
function run(id: string, hand: (ideal: number, t: number) => number): { scores: CornerScore[]; stars: number; s: number; corners: number } {
  const { path } = buildLesson(LESSONS.find((l) => l.id === id)!);
  const car = carAt(CARS.trainer, path.at(0), 1.5);
  const coach = new UnwindCoach(path, 0.3);
  let s = 0;
  for (let t = 0; t < 40 && s < path.length - 0.3; t += FRAME) {
    const steer = hand(idealSteer(car, path, s), t);
    car.update(FRAME, { steer, throttle: holdSpeed(car, 1.7) });
    s = path.project(car, s, 1.5).s;
    coach.update({ dt: FRAME, s, heading: car.heading, yawRate: car.yawRate, speed: car.speed, steer });
    if (coach.done) break;
  }
  return { scores: coach.scores, stars: coach.stars, s, corners: coach.corners.length };
}

describe('Zurücklenken', () => {
  it.each(LESSONS.map((l) => l.id))('Übung "%s": ein guter Fahrer bekommt 3 Sterne', (id) => {
    const r = run(id, (ideal) => ideal);
    expect(r.scores, JSON.stringify(r.scores)).toHaveLength(r.corners);
    expect(r.stars, JSON.stringify(r.scores)).toBe(3);
  });

  /** Lenkt gut ein, reagiert beim Zurücklenken aber erst `delay` Sekunden später. */
  const lateHand = (delay: number) => {
    let held = 0;
    let since: number | null = null;
    return (ideal: number, t: number) => {
      if (ideal > held) held = ideal;
      if (held > 0.4 && ideal < held * 0.7) {
        since ??= t;
        if (t - since < delay) return held;
      }
      return ideal;
    };
  };

  it('erkennt zu spätes Zurücklenken', () => {
    const r = run('rechts', lateHand(0.9));
    expect(r.scores[0]!.verdict).toBe('late');
    expect(r.stars).toBe(1);
  });

  it('erkennt, wenn gar nicht zurückgelenkt wird', () => {
    expect(run('rechts', lateHand(99)).scores[0]!.verdict).toBe('missed');
  });

  it('gibt für losgelassenes, zurückschnappendes Lenkrad keine 3 Sterne', () => {
    let snapped = false;
    let held = 0;
    const r = run('rechts', (ideal) => {
      held = Math.max(held, ideal);
      if (held > 0.4 && ideal < held * 0.75) snapped = true;
      return snapped ? 0 : Math.max(ideal, 0);
    });
    expect(r.scores[0]!.verdict).toBe('snapped');
    expect(r.stars).toBe(2);
  });

  /** Führt das Lenkrad ab dem richtigen Moment gleichmäßig in `seconds` von voll gehalten auf null. */
  const returnIn = (seconds: number, counter = 0) => {
    let held = 0;
    let since: number | null = null;
    return (ideal: number, t: number) => {
      held = Math.max(held, ideal);
      if (held > 0.4 && ideal < held * 0.85) since ??= t;
      if (since === null) return Math.max(ideal, 0);
      const done = (t - since) / seconds;
      return done < 1 ? held * (1 - done) : t - since < seconds + 0.1 ? -counter : 0;
    };
  };

  it.each([0.2, 0.25, 0.35])('zügig in %s s zurückgeführt zählt nicht als Zurückschnappen', (seconds) => {
    expect(run('rechts', returnIn(seconds)).scores[0]!.verdict).not.toBe('snapped');
  });

  it('eine kleine Korrektur zur Gegenseite ist erlaubt, ein Durchschwingen nicht', () => {
    expect(run('rechts', returnIn(0.25, 0.35)).scores[0]!.verdict).not.toBe('snapped');
    expect(run('rechts', returnIn(0.25, 0.6)).scores[0]!.verdict).toBe('snapped');
  });

  it.each([0.05, 0.1])('in %s s von der Feder zurückgezogen wird weiter erkannt', (seconds) => {
    expect(run('rechts', returnIn(seconds)).scores[0]!.verdict).toBe('snapped');
  });

  it('erkennt zu wenig Einlenken', () => {
    expect(run('rechts', (ideal) => Math.min(ideal, 0.18)).scores[0]!.verdict).toBe('short');
  });
});
