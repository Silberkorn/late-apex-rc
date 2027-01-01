import { lever, type Car, type DriverInput, type Ground } from '../sim/car';

/** So lange muss das Auto trotz Gas stehen, bis es als festgefahren gilt, s. */
const JAMMED = 0.5;
/** So lange bleibt ein umgekipptes Auto liegen, damit man sieht, was passiert ist. */
const LYING = 1.5;

/**
 * Der Streckenposten hilft nur einem Auto, das nicht mehr selbst fahren kann:
 * Es ist umgekippt oder kommt trotz Gas oder Rückwärtsgang nicht vom Fleck.
 */
export class CrashWatch {
  private pushing = 0;

  constructor(private readonly car: Car) {}

  reset(): void {
    this.pushing = 0;
  }

  update(dt: number, input: DriverInput): void {
    const { speed } = this.car;
    if (speed > 0.6) this.pushing = 0;
    // Wer mit der Bremse steht, parkt nur. Erst wenn der Rückwärtsgang zieht, will er weg.
    else if (speed < 0.3 && (lever(input) > 0.25 || (lever(input) < -0.25 && this.car.motorLoad > 0))) this.pushing += dt;
  }

  get crashed(): boolean {
    return this.car.rolledOver || this.pushing > JAMMED;
  }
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
