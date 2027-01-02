import { dist } from '../core/math';
import { Car, type DriverInput } from '../sim/car';
import type { CarSpec } from '../sim/carSpec';
import { Level } from './level';
import { beforeWall, CrashWatch, HelpSpot, Upright } from './marshal';
import { keepInside, type Circuit } from './raceSession';

/** Halbe Autobreite: Erst wenn das ganze Auto daneben ist, gilt es als neben der Bahn. */
const HALF_CAR = 0.1;
/** In diesem Umkreis wird zwischen Banden nach einer erreichbaren Fahrbahn gesucht, m */
const LANE_REACH = 3;
/** So weit muss ein Auto falsch herum fahren, damit das als neue Fahrtrichtung gilt, m */
const TURNED = 3;

/** Fahren ohne Runden: Niemand weiß, wo auf der Strecke das Auto ist, auch rückwärts oder quer ist erlaubt. */
export class FreeDrive {
  readonly car: Car;
  onTrack = true;
  private readonly upright: Upright;
  private readonly watch: CrashWatch;
  private readonly spot: HelpSpot;
  /** Wo das Auto zuletzt auf Rädern und auf der Strecke war */
  private last = { x: 0, y: 0, onDeck: false };
  /** Fahrtrichtung auf der Strecke, und wo das Auto zuletzt so herum stand */
  private direction: 1 | -1 = 1;
  private facedAt = { x: 0, y: 0 };
  /** Nur im Gelände */
  private readonly level: Level | null;

  constructor(private readonly circuit: Circuit, spec: CarSpec) {
    this.car = new Car(spec);
    const start = circuit.line.at(0);
    this.level = circuit.land && new Level(circuit.land.relief, this.car);
    this.car.reset(start.x, start.y, start.heading, 0, this.level?.ground);
    this.upright = new Upright(this.car, this.level?.ground);
    this.watch = new CrashWatch(this.car);
    this.spot = new HelpSpot(circuit.line);
    this.remember();
  }

  private remember(): void {
    const { x, y, heading } = this.car;
    this.last = { x, y, onDeck: this.level?.onDeck ?? false };
    const { line } = this.circuit;
    const faces = Math.cos(heading - line.at(line.project(this.car).s).heading) < 0 ? -1 : 1;
    // Wer hängen bleibt oder einen Hang hinunterrutscht, dreht sich leicht um. Erst wer so herum weiterfährt, will das auch.
    if (faces !== this.direction && dist(this.car, this.facedAt) < TURNED) return;
    this.direction = faces;
    this.facedAt = { x, y };
  }

  /** Hinter einer Bande kommt das Auto nicht allein zurück. */
  get crashed(): boolean {
    return this.watch.crashed || (this.circuit.barriers !== null && !this.onTrack);
  }

  /** Der Streckenposten stellt das Auto dort auf die Strecke, wo es gerade fährt oder abgeflogen ist, in Fahrtrichtung. */
  marshal(): void {
    const { last, car } = this;
    const { line, bridge } = this.circuit;
    const onBridge = (s: number) => bridge !== null && s > bridge.from && s < bridge.to;
    // Auf und unter der Brücke liegen zwei Fahrbahnen übereinander: die nehmen, auf der das Auto war.
    const near = line.points.filter((q) => onBridge(q.s) === last.onDeck);
    const left = near.reduce((a, b) => (dist(b, last) < dist(a, last) ? b : a));
    const { direction } = this;
    const spot = this.crashed ? this.spot.next(left.s, direction) : left.s;
    const p = line.at(this.crashed && this.spot.moving ? spot : beforeWall(line, this.circuit.land?.relief, spot, direction));
    this.level?.place(onBridge(p.s));
    car.reset(p.x, p.y, p.heading + (direction < 0 ? Math.PI : 0), 0, this.level?.ground);
    this.watch.reset();
    this.onTrack = true;
  }

  update(dt: number, input: DriverInput): void {
    this.upright.update(dt);
    this.move(dt, input);
    this.watch.update(dt, input);
    if (this.onTrack && !this.crashed && !this.car.airborne) this.remember();
    this.spot.update(this.circuit.line.project(this.car).s);
  }

  private move(dt: number, input: DriverInput): void {
    const { car } = this;
    const { level } = this;
    const { track, barriers, land, center } = this.circuit;
    if (!land || !level) {
      if (barriers) {
        barriers.drive(car, dt, input, track.surface);
        this.onTrack = this.reachable();
        return;
      }
      this.onTrack = Math.abs(center.project(car).offset) < track.width / 2 + HALF_CAR;
      car.update(dt, input, this.onTrack ? track.surface : track.outside);
      return keepInside(car, center);
    }
    level.update();
    this.onTrack = level.onDeck || (barriers ? this.reachable() : land.relief.edgeAt(car) < HALF_CAR);
    const boards = level.onDeck ? land.rails : (barriers ?? land.boards);
    boards.drive(car, dt, input, this.onTrack ? track.surface : track.outside, level.ground);
    if (!barriers) keepInside(car, center);
  }

  /** Zwischen Banden: Steht zwischen dem Auto und jeder Fahrbahn in der Nähe etwas, ist es draußen. */
  private reachable(): boolean {
    const { car } = this;
    const { barriers, center } = this.circuit;
    if (barriers!.open(car, center.at(center.project(car).s))) return true;
    return center.points.some((p) => dist(p, car) < LANE_REACH && barriers!.open(car, p));
  }
}
