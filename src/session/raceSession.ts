import { BrakeCoach, buildRaceCorners, type BrakeEvent, type CornerResult, type RaceCorner, type Tip } from '../coach/braking';
import { clamp, lerp, type Vec2 } from '../core/math';
import type { Path } from '../core/path';
import { computeRacingLine, computeSpeedProfile, evenRoom, type Room, type SpeedProfile } from '../core/racingLine';
import { buildTrackCenter, type Track } from '../courses/track';
import { idealSteer } from '../sim/autopilot';
import { Barriers } from '../sim/barriers';
import { Car, lever, type DriverInput } from '../sim/car';
import type { CarSpec, PedalLimits } from '../sim/carSpec';
import { heightsAlong } from '../sim/relief';
import { landscape, type Landscape } from './landscape';
import { Level } from './level';
import { beforeWall, CrashWatch, HelpSpot } from './marshal';

export interface Circuit {
  track: Track;
  center: Path;
  /** Befahrbarer Platz links und rechts der Mitte */
  room: Room;
  /** Nur bei Strecken mit festen Banden */
  barriers: Barriers | null;
  /** Nur im Gelände: Höhen, Bretter, Brückengeländer */
  land: Landscape | null;
  /** Wo die Ideallinie über die Brücke führt, m */
  bridge: { from: number; to: number } | null;
  line: Path;
  profile: SpeedProfile;
  corners: RaceCorner[];
}

const EDGE_MARGIN = 0.35;

/** Mit `pedals` rücken Bremspunkte und Solltempo dorthin, wo sie bei begrenztem Gas und begrenzter Bremse liegen. */
export function buildCircuit(track: Track, spec: CarSpec, pedals?: PedalLimits): Circuit {
  const center = buildTrackCenter(track);
  const barriers = track.barriers ? new Barriers(track.barriers, track.highBarriers) : null;
  const land = track.terrain ? landscape(track.terrain, center) : null;
  // Kissen halten niemanden auf, die Ideallinie soll sie trotzdem meiden.
  const lineLimits = barriers && new Barriers([...track.barriers!, ...(track.terrain?.bumps ?? []).map((b) => ring(b.at, b.radius * 0.9))]);
  const room = lineLimits ? roomBetween(lineLimits, center, track.width / 2) : land ? land.room : evenRoom(center, track.width / 2);
  const line = computeRacingLine(center, { left: room.left.map((w) => w - EDGE_MARGIN), right: room.right.map((w) => w - EDGE_MARGIN) });
  const hills = land && heightsAlong(land.relief, line);
  const profile = computeSpeedProfile(line, { ...spec, grip: spec.grip * track.surface.grip }, pedals, hills?.heights, land?.relief.hasBanks ? line.points.map((p) => land.relief.onBank(p)) : undefined);
  return { track, center, room, barriers, land, bridge: hills?.bridge ?? null, line, profile, corners: buildRaceCorners(center, line, profile, track.cornerIds) };
}

const ring = ({ x, y }: Vec2, r: number): Vec2[] => Array.from({ length: 9 }, (_, i) => ({ x: x + r * Math.cos((i * Math.PI) / 4), y: y + r * Math.sin((i * Math.PI) / 4) }));

/** Misst den Platz bis zu den Banden; das Umfeld zählt mit, damit einzelne Enden nicht durchrutschen. */
function roomBetween(barriers: Barriers, center: Path, max: number): Room {
  const n = center.points.length;
  const reach = Math.round(0.45 / center.step);
  const measure = (side: 1 | -1) => {
    const free = center.points.map((p) => {
      const inside = Math.sign(p.curvature) === side ? 0.85 / Math.max(1e-6, Math.abs(p.curvature)) : max;
      return Math.min(inside, barriers.clearance(p, p.heading + (side * Math.PI) / 2, max));
    });
    return free.map((_, i) => {
      let least = max;
      for (let k = -reach; k <= reach; k++) least = Math.min(least, free[(i + k + n) % n]!);
      return least;
    });
  };
  return { left: measure(1), right: measure(-1) };
}

export interface Lap {
  seconds: number;
  /** Alle Räder neben der Strecke oder zurückgesetzt: zählt nicht als Bestzeit. */
  valid: boolean;
  results: CornerResult[];
}

export type RaceEvent = BrakeEvent | { type: 'start' } | { type: 'lap'; lap: Lap } | { type: 'reset' } | { type: 'finish' };

/** `corner` = Index der Kurve, die einzeln geübt wird; ohne Angabe ganze Runden. */
export interface RaceOptions {
  corner?: number;
}

export const LAPS_PER_STINT = 5;
export const TRIES_PER_DRILL = 8;
const DRILL_RUN_UP = 13;
/** Halbe Autobreite: erst wenn das ganze Auto daneben ist, zählt es als abgekommen. */
const HALF_CAR = 0.1;
/** m/s quer zur Bande: darunter ist es nur ein Anlehnen. */
const HARD_HIT = 0.8;

export class RaceSession {
  readonly car: Car;
  coach!: BrakeCoach;
  state: 'ready' | 'driving' | 'finished' = 'ready';
  s = 0;
  guide = 0;
  lapTime = 0;
  onTrack = true;
  /** Stärkster Stoß an eine Bande in diesem Schritt, m/s */
  impact = 0;
  readonly laps: Lap[] = [];
  readonly results: CornerResult[] = [];
  private valid = true;
  private lapResults: CornerResult[] = [];
  private travelled = 0;
  /** Wo das Auto zuletzt auf Rädern und auf der Strecke war, m auf der Ideallinie */
  private leftAt = 0;
  private stuckFor = 0;
  private readonly spot: HelpSpot;
  private readonly watch: CrashWatch;
  private pendingRestart = 0;

  constructor(readonly circuit: Circuit, spec: CarSpec, readonly options: RaceOptions = {}) {
    this.car = new Car(spec);
    this.watch = new CrashWatch(this.car);
    this.spot = new HelpSpot(circuit.line);
    this.level = circuit.land && new Level(circuit.land.relief, this.car);
    this.placeAtStart();
  }

  /** Nur im Gelände: Boden unter dem Auto, auf oder unter der Brücke */
  private readonly level: Level | null;

  /** Stellt das Auto auf die Ideallinie. */
  private place(s: number, speed = 0): void {
    const { line, bridge } = this.circuit;
    const p = line.at(s);
    this.s = s;
    this.level?.place(bridge !== null && s > bridge.from - 0.5 && s < bridge.to + 0.5);
    this.car.reset(p.x, p.y, p.heading, speed, this.level?.ground);
  }

  get isDrill(): boolean {
    return this.options.corner !== undefined;
  }

  /** Ganze Runden bzw. Versuche, die schon gewertet sind */
  get completed(): number {
    return this.isDrill ? this.results.length : this.laps.length;
  }

  private placeAtStart(): void {
    const { line, profile, corners } = this.circuit;
    let s = line.wrapS(-0.6);
    let speed = 0;
    if (this.options.corner !== undefined) {
      const c = corners[this.options.corner]!;
      const previous = corners[(this.options.corner - 1 + corners.length) % corners.length]!;
      const room = line.wrapS(c.from - previous.sApex);
      s = line.wrapS(c.from - Math.min(DRILL_RUN_UP, room));
      speed = profile.target[line.indexAt(s)]! * 0.92;
    }
    this.place(s, speed);
    this.leftAt = s;
    this.coach = new BrakeCoach(line, profile, corners, s);
    this.state = 'ready';
    this.lapTime = 0;
    this.travelled = 0;
    this.lapResults = [];
    this.valid = true;
    this.stuckFor = 0;
    this.watch.reset();
    this.pendingRestart = 0;
  }

  /** Kann das Auto nicht mehr selbst weiterfahren? Hinter einer Bande kommt es auch nicht allein zurück. */
  get crashed(): boolean {
    return this.state === 'driving' && (this.watch.crashed || (this.circuit.barriers !== null && !this.onTrack));
  }

  /** Der Streckenposten stellt das Auto dort auf die Ideallinie, wo es gerade fährt oder abgeflogen ist. */
  marshal(): RaceEvent[] {
    if (this.state !== 'driving') return [];
    // Nur wer wirklich hängt, kommt beim dritten Mal weiter vorn auf die Strecke. Sonst könnte man sich um die Runde drücken.
    const { crashed } = this;
    const spot = crashed ? this.spot.next(this.leftAt) : this.leftAt;
    const moving = crashed && this.spot.moving;
    // Beim Üben einer Kurve beginnt der Versuch von vorn, außer das Auto schafft es dort gar nicht.
    if (this.isDrill && !moving) {
      this.placeAtStart();
      return [{ type: 'reset' }];
    }
    const { line, profile, corners, land } = this.circuit;
    const to = moving ? spot : beforeWall(line, land?.relief, spot);
    this.travelled += line.delta(this.s, to);
    this.place(to);
    this.leftAt = to;
    // Wer weit abgekürzt hat, ist für den Bremscoach schon Kurven weiter. Eine unterbrochene Kurve zählt nicht.
    const coach = new BrakeCoach(line, profile, corners, this.s);
    if (!this.isDrill && (!crashed || coach.corner !== this.coach.corner)) this.coach = coach;
    this.valid = false;
    this.stuckFor = 0;
    this.watch.reset();
    return [{ type: 'reset' }];
  }

  update(dt: number, input: DriverInput): RaceEvent[] {
    const { car, coach } = this;
    const { line, barriers } = this.circuit;
    if (this.state === 'finished') return [];
    if (this.state === 'ready') {
      if (lever(input) < 0.3) return [];
      this.state = 'driving';
      return [{ type: 'start' }];
    }
    if (this.pendingRestart > 0) {
      this.pendingRestart -= dt;
      if (this.pendingRestart <= 0) this.placeAtStart();
      else this.move(dt, input);
      return [];
    }

    this.move(dt, input);
    this.watch.update(dt, input);
    const near = line.project(car, this.s);
    // Weit weg von der bisherigen Stelle: Auto ist quer über das Gelände gefahren.
    const p = Math.abs(near.offset) > 4 ? line.project(car) : near;
    const moved = line.delta(this.s, p.s);
    this.travelled += moved;
    this.s = p.s;
    // Zwischen Banden zählt, ob eine zwischen Auto und Ideallinie steht: Dann ist es in der falschen Gasse.
    // Auf der Brücke zählt nur ihr Geländer, darunter stehen die Böcke.
    this.onTrack = barriers ? this.level?.onDeck || barriers.open(car, line.at(p.s)) : this.beside() < HALF_CAR;
    if (!this.onTrack) this.valid = false;
    else if (!this.watch.crashed) this.leftAt = this.s;
    if (!this.isDrill) this.spot.update(this.s);
    this.lapTime += dt;
    this.guide = lerp(this.guide, idealSteer(car, line, this.s, 0.35 + car.speed * 0.09), 1 - Math.exp(-14 * dt));

    const target = this.options.corner === undefined ? null : this.circuit.corners[this.options.corner];
    // In der Luft senkt die Bremse nur die Nase, das ist kein Bremspunkt.
    // Beim Üben einer Kurve führt der Anlauf durch die Kurve davor; die zählt nicht.
    const events: RaceEvent[] = coach
      .update({ dt, s: p.s, offset: p.offset, speed: car.speed, throttle: car.airborne ? 0 : lever(input), onTrack: this.onTrack, hit: this.impact > HARD_HIT })
      .filter((e) => !target || e.type !== 'corner' || e.result.corner === target);
    for (const e of events) if (e.type === 'corner') this.lapResults.push(e.result);

    if (this.isDrill) {
      const done = events.find((e) => e.type === 'corner');
      if (done?.type === 'corner') {
        this.results.push(done.result);
        this.spot.reset();
        if (this.results.length >= TRIES_PER_DRILL) events.push(this.finish());
        else this.pendingRestart = 1.6;
      }
    } else if (this.travelled > line.length * 0.8 && p.s < line.length * 0.2) {
      const lap: Lap = { seconds: this.lapTime, valid: this.valid, results: this.lapResults };
      this.laps.push(lap);
      this.results.push(...this.lapResults);
      events.push({ type: 'lap', lap });
      this.lapTime = 0;
      this.travelled = 0;
      this.lapResults = [];
      this.valid = this.onTrack;
      if (this.laps.length >= LAPS_PER_STINT) events.push(this.finish());
    }

    this.stuckFor = this.crashed ? this.stuckFor + dt : 0;
    if (this.stuckFor > 2) events.push(...this.marshal());
    return events;
  }

  private finish(): RaceEvent {
    this.state = 'finished';
    return { type: 'finish' };
  }

  /** Wie weit das Auto neben der Fahrbahn ist, m; negativ = darauf */
  private beside(): number {
    const { center, room, land } = this.circuit;
    const { s, offset } = center.project(this.car);
    const i = center.indexAt(s);
    if (land?.relief.onBank(this.car)) return 0;
    return offset > 0 ? offset - room.left[i]! : -offset - room.right[i]!;
  }

  private move(dt: number, input: DriverInput): void {
    const { level } = this;
    const { track, barriers, land } = this.circuit;
    const surface = this.onTrack ? track.surface : track.outside;
    this.impact = 0;
    if (land && level) {
      level.update();
      const boards = level.onDeck ? land.rails : (barriers ?? land.boards);
      this.impact = boards.drive(this.car, dt, input, surface, level.ground);
      if (!barriers) keepInside(this.car, this.circuit.center);
      return;
    }
    if (!barriers) {
      this.car.update(dt, input, surface);
      keepInside(this.car, this.circuit.center);
      return;
    }
    this.impact = barriers.drive(this.car, dt, input, surface);
  }
}

/** Bande rund um das Gelände */
export function keepInside(car: Car, center: Path): void {
  const b = trackBounds(center);
  const x = clamp(car.x, b.minX, b.maxX);
  const y = clamp(car.y, b.minY, b.maxY);
  if (x !== car.x || y !== car.y) Object.assign(car, { x, y, vx: car.vx * 0.6, vy: car.vy * 0.6 });
}

const BORDER = 4;
const boundsCache = new WeakMap<Path, { minX: number; maxX: number; minY: number; maxY: number }>();

export function trackBounds(center: Path) {
  let b = boundsCache.get(center);
  if (!b) {
    const xs = center.points.map((p) => p.x);
    const ys = center.points.map((p) => p.y);
    b = { minX: Math.min(...xs) - BORDER, maxX: Math.max(...xs) + BORDER, minY: Math.min(...ys) - BORDER + 0.5, maxY: Math.max(...ys) + BORDER };
    boundsCache.set(center, b);
  }
  return b;
}

export interface CornerSummary {
  corner: RaceCorner;
  tries: number;
  meanLoss: number;
  meanBrakeDelta: number | null;
  /** m, nur aus den Durchfahrten mit verfehltem Scheitelpunkt; sonst 0 */
  meanApexMiss: number;
  minSpeed: number;
  /** Häufigster Hinweis; 'clean' nur, wenn die Mehrheit sauber war */
  tip: Tip;
}

/** Ab diesem Zeitverlust lohnt es sich, eine Kurve zu üben, s */
export const WORTH_IT = 0.12;

/** Die Kurve, die am meisten Zeit kostet und zu der es einen Tipp gibt. `null`, wenn nirgends nennenswert Zeit liegen bleibt. */
export function recommend(summary: CornerSummary[]): CornerSummary | null {
  return summary.find((s) => s.meanLoss >= WORTH_IT && s.tip !== 'clean') ?? null;
}

/** Fasst viele Durchfahrten je Kurve zusammen, größter Zeitverlust zuerst. */
export function summarize(results: CornerResult[]): CornerSummary[] {
  const groups = new Map<RaceCorner, CornerResult[]>();
  for (const r of results) groups.set(r.corner, [...(groups.get(r.corner) ?? []), r]);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return [...groups].map(([corner, list]): CornerSummary => {
    const counts = new Map<Tip, number>();
    for (const r of list) counts.set(r.tip, (counts.get(r.tip) ?? 0) + 1);
    const clean = counts.get('clean') ?? 0;
    counts.delete('clean');
    const worst = [...counts].sort((a, b) => b[1] - a[1])[0];
    const misses = list.filter((r) => r.tip === 'missedApex').map((r) => r.apexMiss);
    const minSpeed = mean(list.map((r) => r.minSpeed));
    const meanLoss = mean(list.map((r) => r.loss));
    const tip = !worst || clean > list.length / 2 ? 'clean' : worst[0];
    const deltas = list.map((r) => r.brakeDelta).filter((d): d is number => d !== undefined);
    return {
      corner,
      tries: list.length,
      meanLoss,
      meanBrakeDelta: deltas.length ? mean(deltas) : null,
      meanApexMiss: misses.length ? mean(misses) : 0,
      minSpeed,
      // Jede Durchfahrt für sich war in Ordnung, zusammen fehlt trotzdem Tempo.
      tip: tip === 'clean' && meanLoss >= WORTH_IT && minSpeed < corner.idealMinimum * 0.95 ? 'tooSlow' : tip,
    };
  }).sort((a, b) => b.meanLoss - a.meanLoss);
}
