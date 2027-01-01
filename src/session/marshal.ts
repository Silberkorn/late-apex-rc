import type { Path } from '../core/path';
import type { Relief } from '../sim/relief';
import { lever, type Car, type DriverInput, type Ground } from '../sim/car';

/** So lange muss das Auto trotz Gas stehen, bis es als festgefahren gilt, s. */
const JAMMED = 0.5;
/** Wer so lange Gas gibt und dabei nicht so weit kommt, pendelt nur noch, etwa vor einem zu steilen Hang, s und m. */
const SWINGING = { time: 7, reach: 2.5 };
/** So lange bleibt ein umgekipptes Auto liegen, damit man sieht, was passiert ist. */
const LYING = 1.5;

/**
 * Erkennt ein Auto, das nicht mehr selbst fahren kann. Dann kommt der Streckenposten auch von allein:
 * Es ist umgekippt oder kommt trotz Gas oder Rückwärtsgang nicht vom Fleck.
 */
export class CrashWatch {
  private pushing = 0;
  private swinging = 0;
  private from = { x: 0, y: 0 };

  constructor(private readonly car: Car) {}

  reset(): void {
    this.pushing = 0;
    this.swinging = 0;
  }

  update(dt: number, input: DriverInput): void {
    const { speed, x, y } = this.car;
    if (!this.swinging || Math.hypot(x - this.from.x, y - this.from.y) > SWINGING.reach) {
      this.from = { x, y };
      this.swinging = 0;
    }
    if (lever(input) > 0.25) this.swinging += dt;
    if (speed > 0.6) this.pushing = 0;
    // Wer mit der Bremse steht, parkt nur. Erst wenn der Rückwärtsgang zieht, will er weg.
    else if (speed < 0.3 && (lever(input) > 0.25 || (lever(input) < -0.25 && this.car.motorLoad > 0))) this.pushing += dt;
  }

  get crashed(): boolean {
    return this.car.rolledOver || this.pushing > JAMMED || this.swinging > SWINGING.time;
  }
}

/** So viel weiter vorn stellt der Streckenposten das Auto ab der dritten Hilfe an derselben Stelle ab, m */
const HELP_STEP = 1.5;
/** Wer vor einem Hindernis zurückrollt, hängt immer noch an derselben Stelle, m */
const ROLLED_BACK = 6.5;
/** So weit muss das Auto danach selbst kommen, damit die Stelle als geschafft gilt, m */
const PASSED = 5;

/** Sagt, wo das Auto wieder auf die Strecke kommt. Schafft es ein Hindernis nicht, rückt die Stelle Stück für Stück vor. */
export class HelpSpot {
  private at = 0;
  private count = 0;
  private direction: 1 | -1 = 1;

  constructor(private readonly line: Path) {}

  /** Hing das Auto hier schon so oft, dass es weiter vorn weitergeht? */
  get moving(): boolean {
    return this.count > 2;
  }

  reset(): void {
    this.count = 0;
  }

  /** In jedem Bild mit der Stelle auf der Ideallinie aufrufen, an der das Auto fährt */
  update(s: number): void {
    if (this.count && this.direction * this.line.delta(this.at, s) > HELP_STEP * this.count + PASSED) this.reset();
  }

  /** `direction`: 1 = in Fahrtrichtung unterwegs, -1 = rückwärts herum */
  next(leftAt: number, direction: 1 | -1 = 1): number {
    const since = direction * this.line.delta(this.at, leftAt);
    if (this.count && since > -ROLLED_BACK && since < HELP_STEP * Math.max(0, this.count - 2) + 2) this.count++;
    else {
      this.at = leftAt;
      this.direction = direction;
      this.count = 1;
    }
    // Von der ersten Stelle aus gerechnet, damit es auch nach dem Zurückrollen vorangeht.
    return this.moving ? this.line.wrapS(this.at + direction * HELP_STEP * (this.count - 2)) : leftAt;
  }
}

/** Anlauf vor einer Steilwand, m */
const RUN_UP = 2.5;

/** Mitten in der Auffahrt einer Steilwand kommt ein stehendes Auto kaum weiter: lieber mit Anlauf davor. */
export function beforeWall(line: Path, relief: Relief | undefined, s: number, direction: 1 | -1 = 1): number {
  const on = (at: number) => relief!.onBank(line.at(at));
  const high = (at: number) => relief!.height(line.at(at).x, line.at(at).y);
  if (!relief?.hasBanks || !on(s) || high(s + direction * 0.3) <= high(s)) return s;
  let at = s;
  while (on(at)) at -= direction * line.step;
  return line.wrapS(at - direction * RUN_UP);
}

/** Stellt ein umgekipptes Auto dort wieder auf die Räder, wo es liegt. */
export class Upright {
  private lying = 0;

  constructor(private readonly car: Car, private readonly ground?: Ground) {}

  update(dt: number): void {
    const { car } = this;
    this.lying = car.rolledOver ? this.lying + dt : 0;
    if (this.lying < LYING) return;
    car.reset(car.x, car.y, car.heading, 0, this.ground);
    this.lying = 0;
  }
}
