import { describe, expect, it } from 'vitest';
import { BrakeCoach, brakePointFor, buildRaceCorners, type CornerResult } from '../src/coach/braking';
import { computeRacingLine, computeSpeedProfile, evenRoom } from '../src/core/racingLine';
import { CLUB_TRACK } from '../src/courses/clubTrack';
import { buildTrackCenter } from '../src/courses/track';
import { raceDriver } from '../src/sim/autopilot';
import type { DriverInput } from '../src/sim/car';
import { CARS, type CarSpec } from '../src/sim/carSpec';
import { carAt, FRAME } from './helpers';

const center = buildTrackCenter(CLUB_TRACK);
const line = computeRacingLine(center, evenRoom(center, CLUB_TRACK.width / 2 - 0.35));

function lap(spec: CarSpec, change: (i: DriverInput, s: number, v: number) => DriverInput = (i) => i) {
  const profile = computeSpeedProfile(line, spec);
  const corners = buildRaceCorners(center, line, profile, CLUB_TRACK.cornerIds);
  const car = carAt(spec, line.at(0), profile.target[0]! * 0.9);
  const coach = new BrakeCoach(line, profile, corners, 0);
  const results: CornerResult[] = [];
  let s = 0;
  let time = 0;
  let maxOff = 0;
  let travelled = 0;
  while (travelled < line.length * 2 && time < 90) {
    const input = change(raceDriver(car, line, profile, s), s, car.speed);
    car.update(FRAME, input);
    const p = line.project(car, s);
    travelled += line.delta(s, p.s);
    s = p.s;
    const off = Math.abs(center.project(car).offset);
    maxOff = Math.max(maxOff, off);
    time += FRAME;
    for (const e of coach.update({ dt: FRAME, s, offset: p.offset, speed: car.speed, throttle: input.throttle, onTrack: off < CLUB_TRACK.width / 2 }))
      if (e.type === 'corner') results.push(e.result);
  }
  return { profile, corners, results, time: time / 2, maxOff };
}

describe('Clubstrecke', () => {
  it('ist geschlossen, hat plausible Länge und für jede Kurve einen Namen', () => {
    expect(center.length).toBeGreaterThan(100);
    expect(center.length).toBeLessThan(170);
    expect(center.corners()).toHaveLength(CLUB_TRACK.cornerIds.length);
  });

  it('Ideallinie bleibt auf der Fahrbahn', () => {
    for (const p of line.points) expect(Math.abs(center.project(p).offset)).toBeLessThan(CLUB_TRACK.width / 2 - 0.2);
  });

  it.each([CARS.stock, CARS.club])('$id: Vorführfahrer schafft die Ideallinie auf der Strecke', (spec) => {
    const r = lap(spec);
    expect(r.maxOff).toBeLessThan(CLUB_TRACK.width / 2);
    expect(r.time).toBeLessThan(r.profile.lapTime * 1.1);
    for (const c of r.results) expect(c.tip, c.corner.id).toBe('clean');
  });
});

describe('Rückmeldung', () => {
  const hairpin = 'hairpin';
  const tipsFor = (results: CornerResult[], id: string) => results.filter((r) => r.corner.id === id).map((r) => r.tip);

  it('meldet zu frühes Bremsen', () => {
    const r = lap(CARS.club, (i, s) => (s > 2.5 && s < 7 ? { ...i, throttle: -0.3 } : i));
    expect(tipsFor(r.results, hairpin)).toContain('brakeEarly');
  });

  it('meldet zu spätes Bremsen', () => {
    const r = lap(CARS.club, (i, s) => (s > 3 && s < 9.5 ? { ...i, throttle: 1 } : i));
    expect(tipsFor(r.results, hairpin)).toContain('brakeLate');
  });
});

describe('Bremspunkt', () => {
  it('liegt umso früher, je schneller man ankommt', () => {
    const profile = computeSpeedProfile(line, CARS.club);
    const hairpin = buildRaceCorners(center, line, profile, CLUB_TRACK.cornerIds)[0]!;
    const fast = brakePointFor(line, profile, hairpin, 11)!;
    const slow = brakePointFor(line, profile, hairpin, 8)!;
    expect(line.delta(fast, slow)).toBeGreaterThan(1);
    expect(brakePointFor(line, profile, hairpin, hairpin.idealSpeed)).toBeNull();
  });
});
