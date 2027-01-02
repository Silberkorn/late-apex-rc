import { approach, clamp, lerp, smoothstep } from '../core/math';
import { dragForce, GRAVITY, motorForce, type CarSpec, type Sway } from './carSpec';

/** Was der Fahrer an der Fernsteuerung macht. */
export interface DriverInput {
  /** -1 = voll links, +1 = voll rechts */
  steer: number;
  /** -1 = volle Bremse, +1 = Vollgas */
  throttle: number;
  /** Stellung des Lenkrads in der Hand, falls sie wegen Expo oder EPA von `steer` abweicht */
  wheel?: number;
  /** Stellung des Gashebels in der Hand, falls sie wegen EPA von `throttle` abweicht */
  trigger?: number;
}

/** Was die Hand am Hebel macht; EPA ändert daran nichts. */
export const lever = (input: DriverInput): number => input.trigger ?? input.throttle;

export interface Surface {
  /** Faktor auf den Grip, 1 = Fahrbahn */
  grip: number;
  /** Zusätzlicher Rollwiderstand in N je m/s */
  drag: number;
  /** Wie direkt die Reifen ansprechen; auf losem Boden braucht es mehr Schräglauf. Ohne Angabe 1 */
  bite?: number;
  /** Zusätzlicher Halt der Hinterachse, damit das Heck beim Gaswegnehmen nicht ausbricht. Ohne Angabe 1 */
  rear?: number;
}

/** Höhe des Bodens in m; fehlt auf ebenen Strecken */
export type Ground = (x: number, y: number) => number;

export const ASPHALT: Surface = { grip: 1, drag: 0 };
export const GRASS: Surface = { grip: 0.5, drag: 1.6 };
/** Rennteppich in der Halle: klebt deutlich mehr als Asphalt */
export const CARPET: Surface = { grip: 1.25, drag: 0.02 };
/** Eingefahrener Rennteppich: Die Autos kleben, auch das Heck bricht nicht aus. */
export const GLUE_CARPET: Surface = { grip: 1.6, drag: 0.02, rear: 1.3 };

/** Festgefahrener Lehm: Die Autos rutschen etwas, lassen sich dabei aber gut halten. */
export const CLAY: Surface = { grip: 1, drag: 0.03, bite: 0.62 };
export const CLAY_GRASS: Surface = { grip: 0.7, drag: 1, bite: 0.6 };

const STEP = 0.001;
/** Federung im Gelände: Eigenkreisfrequenz (1/s), Dämpfungsmaß, Federweg bis zum Anschlag (m) */
const SPRING = 22;
const DAMPING = 0.75;
const TRAVEL = 0.03;
const SAG = GRAVITY / SPRING ** 2;
/** So weit hängen die Räder in der Luft herunter */
const DROOP = 0.018;
/** Steiler als das (Steigung) ist eine Kante: Das Rad wird hinaufgeschoben, aber nicht hochgeschleudert. */
const LEDGE = 1;
/** Steiler wird kein Hang gerechnet, sonst schleudert eine Kante das Auto weg. */
const MAX_SLOPE = 0.9;
/** So stark pressen die Reifen das Auto höchstens an eine Schräge, in Gewichten */
const MAX_PRESS = 2;
/** Querneigung (Steigung), ab der die Reifen das Auto an die Schräge drücken, bis voll */
const LEANING = [0.1, 0.3] as const;
/** Drehimpuls der Räder: So viel Nicken (rad/s) je m/s, um das sie in der Luft schneller werden */
const WHEEL_REACTION = 0.28;
/** Reifenkennlinie: höchste Seitenkraft bei rund 8 Grad Schräglauf. */
const TYRE_B = 14.5;
const TYRE_C = 1.4;
/** Schräglauf in rad, ab dem Reifen hörbar radieren bis voll rutschen */
const SLIDING = [0.11, 0.32] as const;
const FLAT: Ground = () => 0;
/** Ab dieser Schräglage (rad) richtet sich ein schwankendes Auto nicht mehr auf. */
const TIPPED = 1.15;
/** Reibung von Karosserie und Reifenflanken, wenn das Auto auf der Seite rutscht */
const SCRAPE = 0.55;
/** Karosserie auf Boden: So tief drückt das Gewicht sie ein (m), und wie stark der Boden dämpft (s) */
const DENT = 0.006;
const DENT_DAMPING = 0.03;
const MAX_DENTS = 4;
/** Mehr Last als das (in Gewichten) treibt ein schwankendes Auto nicht seitwärts, sonst schießt eine fast senkrechte Wand es weg. */
const MAX_SHOVE = 2.5;
/** Schneller überschlägt sich nichts, rad/s */
const MAX_SPIN = 25;
/** Die Stützrollen federn, damit der Anschlag nicht hart zurückwirft, m */
const BAR_DENT = 0.02;
/** Rundung der Reifenschulter im Verhältnis zur halben Reifenbreite */
const SHOULDER = 0.66;

/** Last je Achse in N, dazu die der Karosserie, und Neigung des Bodens längs und quer */
interface Footing {
  loadF: number;
  loadR: number;
  hull?: number;
  along: number;
  across: number;
}

/**
 * Einspurmodell mit gesättigten Reifen und Reibungskreis. Koordinaten: x nach
 * rechts, y vom Fahrerstand weg, Winkel gegen den Uhrzeigersinn.
 */
export class Car {
  x = 0;
  y = 0;
  /** Fortlaufend gezählt, damit Drehungen über 180 Grad messbar bleiben. */
  heading = 0;
  /** Geschwindigkeit längs/quer zum Auto */
  vx = 0;
  vy = 0;
  yawRate = 0;
  /** Radeinschlag, positiv = links */
  steerAngle = 0;
  /** Weg, den die Räder gerollt sind (für die Darstellung) */
  wheelTravel = 0;
  /** Für Bremslicht und Nicken in der Darstellung */
  braking = false;
  /** Was der Motor gerade leistet: -1 = volle Bremse, 0 = rollt frei, 1 = volle Kraft */
  motorLoad = 0;
  /** 0 = Reifen greifen, 1 = Auto rutscht deutlich */
  slide = 0;
  /** Nur im Gelände: Höhe über null, Nicken (positiv = Nase oben) und Wanken (positiv = links höher) */
  z = 0;
  pitch = 0;
  roll = 0;
  /** Boden unter dem Auto, z. B. für den Schatten */
  groundZ = 0;
  airborne = false;
  /** Einfederung je Achse in m, positiv = Rad steht höher als in Ruhe */
  travel: [front: number, rear: number] = [0, 0];
  /** Dasselbe je Rad (vorn links, vorn rechts, hinten links, hinten rechts); nur bei Autos mit `sway` */
  readonly wheelTravels = [0, 0, 0, 0];
  /** Liegt auf der Seite oder dem Dach und kommt allein nicht mehr hoch; nur bei Autos mit `sway` */
  rolledOver = false;
  /** Drehende Räder in m/s; in der Luft anders als das Tempo über Grund */
  wheelSpeed = 0;
  /** Härteste Landung seit dem letzten Abholen mit `takeLanding`, m/s */
  private landing = 0;
  private vz = 0;
  private pitchRate = 0;
  private lastGround: [front: number, rear: number] | null = null;
  private rollRate = 0;
  /** Nur mit `sway`: Boden unter den vier Rädern im letzten Schritt und Kraft der Reifen auf das Auto */
  private readonly underWheels = [NaN, NaN, NaN, NaN];
  /** Querneigung des Bodens unter den Rädern, nur bei Autos mit `sway`: So weit darf es schräg stehen, ohne zu kippen. */
  groundRoll = 0;
  private push = { x: 0, y: 0 };
  /** Senkrechter Anteil der Reifenkräfte auf schrägem Boden, N; negativ = drückt das Auto an den Boden */
  private tyrePress = 0;
  private reverseArmed = false;
  private ax = 0;
  private rest = 0;

  constructor(readonly spec: CarSpec) {}

  /** Längsbeschleunigung in m/s², geglättet */
  get acceleration(): number {
    return this.ax;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  reset(x: number, y: number, heading: number, speed = 0, ground?: Ground): void {
    Object.assign(this, { x, y, heading, vx: speed, vy: 0, yawRate: 0, steerAngle: 0, braking: false, motorLoad: 0, slide: 0, reverseArmed: false, ax: 0, rest: 0 });
    Object.assign(this, { z: 0, vz: 0, pitch: 0, pitchRate: 0, roll: 0, groundZ: 0, airborne: false, wheelSpeed: speed, landing: 0, travel: [0, 0], lastGround: null });
    Object.assign(this, { rolledOver: false, rollRate: 0, push: { x: 0, y: 0 }, tyrePress: 0 });
    this.wheelTravels.fill(0);
    this.underWheels.fill(NaN);
    this.groundRoll = 0;
    if (!ground) return;
    const [front, rear] = this.underAxles(ground);
    this.pitch = Math.atan2(front - rear, this.spec.wheelbase);
    this.z = this.groundZ = ground(x, y);
    this.vz = speed * Math.tan(this.pitch);
    if (this.spec.sway) this.roll = Math.atan(this.tilt(ground));
  }

  /**
   * Nach einem Stoß auf schrägem Boden: Wer waagerecht gebremst wird, steigt auch nicht
   * weiter. Sonst schleudert das Brett am Rand einer Steilwand das Auto in die Luft.
   */
  keepToGround(vx: number, vy: number, ground: Ground): void {
    if (this.airborne) {
      this.vz = Math.min(this.vz, 0);
      return;
    }
    const [front, rear] = this.underAxles(ground);
    this.vz += ((this.vx - vx) * (front - rear)) / this.spec.wheelbase + (this.vy - vy) * this.tilt(ground);
  }

  /** Stärke der letzten harten Landung (m/s, 0 = keine) und setzt sie zurück. */
  takeLanding(): number {
    const hit = this.landing;
    this.landing = 0;
    return hit;
  }

  update(dt: number, input: DriverInput, surface: Surface = ASPHALT, ground?: Ground): void {
    this.rest += dt;
    while (this.rest >= STEP) {
      this.rest -= STEP;
      this.step(STEP, input, surface, ground);
    }
  }

  private underAxles(ground: Ground): [front: number, rear: number] {
    const { wheelbase, cgToFront } = this.spec;
    const [cos, sin] = [Math.cos(this.heading), Math.sin(this.heading)];
    const back = wheelbase - cgToFront;
    return [ground(this.x + cos * cgToFront, this.y + sin * cgToFront), ground(this.x - cos * back, this.y - sin * back)];
  }

  /** Neigung des Bodens quer zum Auto, positiv = links höher */
  private tilt(ground: Ground): number {
    const [cos, sin] = [Math.cos(this.heading), Math.sin(this.heading)];
    const side = 0.1;
    return (ground(this.x - sin * side, this.y + cos * side) - ground(this.x + sin * side, this.y - cos * side)) / (2 * side);
  }

  /** Wie weit eine Kante ein Rad in diesem Schritt anhebt; 0, solange der Boden nur schräg ist oder das Rad ihn nicht berührt */
  private ledge(rise: number, depth: number, dt: number): number {
    return clamp(rise - Math.max(0.5, this.speed) * LEDGE * dt, 0, Math.max(0, depth));
  }

  /** Das Hinaufschieben kostet so viel Tempo, wie das Auto an Höhe gewinnt. */
  private climb(height: number): void {
    if (height <= 0) return;
    this.z += height;
    const v = this.speed;
    const left = v > 0 ? Math.sqrt(Math.max(0, v * v - 2 * GRAVITY * height)) / v : 0;
    this.vx *= left;
    this.vy *= left;
  }

  /** Federn und Boden heben das Auto, aber nie schneller, als es selbst unterwegs ist: Eine Kante gibt keinen Schwung dazu. */
  private rise(push: number, dt: number): void {
    const most = Math.max(2, Math.min(this.speed, this.spec.topSpeed), this.vz);
    this.vz = Math.min(this.vz + (push + this.tyrePress / this.spec.mass - GRAVITY) * dt, most);
  }

  /** Antriebsräder: am Boden so schnell wie das Auto, sonst drehen sie frei. Rückgabe: Beschleunigung in der Luft, m/s² */
  private spinWheels(dt: number, throttle: number, grounded: boolean): number {
    if (grounded) {
      this.wheelSpeed = this.vx;
      return 0;
    }
    const before = this.wheelSpeed;
    if (throttle > 0.02) this.wheelSpeed = approach(before, throttle * this.spec.topSpeed * 1.05, 45 * throttle * dt);
    else if (throttle < -0.05) this.wheelSpeed = approach(before, 0, -90 * throttle * dt);
    else this.wheelSpeed = approach(before, 0, 3 * dt);
    return (this.wheelSpeed - before) / dt;
  }

  /**
   * Hebt, senkt und nickt das Auto auf zwei gefederten Achsen. Rückgabe: Last je Achse
   * und Neigung des Bodens längs und quer. In der Luft sind beide Lasten null.
   */
  private suspend(dt: number, throttle: number, ground: Ground): Footing {
    const c = this.spec;
    const cgToRear = c.wheelbase - c.cgToFront;
    const now = this.underAxles(ground);
    const last = this.lastGround ?? now;
    this.lastGround = now;
    this.groundZ = lerp(now[1], now[0], cgToRear / c.wheelbase);
    const weight = c.mass * GRAVITY;
    const up = [c.cgToFront, -cgToRear].map((arm, i) => this.ledge(now[i]! - last[i]!, now[i]! - this.z - this.pitch * arm, dt)) as [number, number];
    this.climb((up[0] * cgToRear + up[1] * c.cgToFront) / c.wheelbase);
    this.pitch += (up[0] - up[1]) / c.wheelbase;
    const across = this.tilt(ground);
    // Dreht sich das Auto auf einer Schräge, wird aus Querneigung Längsneigung, ohne dass die Federn es kippen müssen.
    const turning = this.airborne ? 0 : this.yawRate * clamp(across, -MAX_SLOPE, MAX_SLOPE);
    const axle = (i: 0 | 1, share: number, arm: number) => {
      const squeeze = SAG + now[i] - (this.z + this.pitch * arm);
      if (squeeze <= 0) return 0;
      const closing = clamp((now[i] - last[i] - up[i]) / dt, -8, 8) - (this.vz + (this.pitchRate + turning) * arm);
      const stop = Math.max(0, squeeze - SAG - TRAVEL) * 6;
      return Math.max(0, (weight * share * (squeeze + stop + (2 * DAMPING * closing) / SPRING)) / SAG);
    };
    const loadF = axle(0, cgToRear / c.wheelbase, c.cgToFront);
    const loadR = axle(1, c.cgToFront / c.wheelbase, -cgToRear);

    this.travel = [now[0] - this.z - this.pitch * c.cgToFront, now[1] - this.z + this.pitch * cgToRear].map((d) => clamp(d, -DROOP, TRAVEL)) as [number, number];
    const airborne = loadF + loadR === 0;
    if (this.airborne && !airborne) this.landing = Math.max(this.landing, -this.vz);
    this.airborne = airborne;
    const reaction = this.spinWheels(dt, throttle, loadR > 0) * WHEEL_REACTION;
    this.rise((loadF + loadR) / c.mass, dt);
    this.z += this.vz * dt;
    this.pitchRate += ((loadF * c.cgToFront - loadR * cgToRear) / c.yawInertia + reaction - this.pitchRate * 0.5) * dt;
    this.pitch = clamp(this.pitch + (this.pitchRate + turning) * dt, -1.2, 1.2);

    if (!airborne) this.roll = lerp(this.roll, Math.atan(across), 0.025);
    return { loadF, loadR, along: clamp((now[0] - now[1]) / c.wheelbase, -MAX_SLOPE, MAX_SLOPE), across: clamp(across, -MAX_SLOPE, MAX_SLOPE) };
  }

  /**
   * Hohes, weich gefedertes Auto: Aufbau auf vier einzeln gefederten Rädern, der um den
   * Schwerpunkt nickt und wankt. Die Reifenkräfte greifen am Boden an und drehen ihn deshalb:
   * Gas hebt die Vorderräder, Kurven heben die inneren. Dazu kommen Stützrollen und Karosseriekanten.
   */
  private balance(dt: number, throttle: number, sway: Sway, ground: Ground): Footing {
    const c = this.spec;
    const [cosH, sinH] = [Math.cos(this.heading), Math.sin(this.heading)];
    const [cosP, sinP] = [Math.cos(this.pitch), Math.sin(this.pitch)];
    const [cosR, sinR] = [Math.cos(this.roll), Math.sin(this.roll)];
    const cgToRear = c.wheelbase - c.cgToFront;
    const weight = c.mass * GRAVITY;
    const sag = GRAVITY / sway.spring ** 2;
    const middle = this.z + c.cgHeight;
    let [lift, nod, sideways, hull] = [0, 0, 0, 0];
    /** Kraft an einem Punkt am Boden; `fwd` und `lat` zeigen vom Schwerpunkt nach vorn und links. */
    const bear = (force: number, fwd: number, lat: number) => {
      lift += force;
      nod += force * fwd;
      sideways += force * lat;
    };
    const sinking = (fwd: number, lat: number) => -(this.vz + this.pitchRate * fwd + this.rollRate * lat * cosP);

    // Räder: Gekippt steht das Auto auf der runden Reifenschulter und der steifen Reifenflanke.
    const round = (sway.tyreWidth / 2) * SHOULDER;
    const edge = sway.tyreWidth / 2 - round;
    const lean = Math.hypot(sinR, 0.1);
    const drop = (c.wheelRadius - round) * Math.abs(cosR) + round + edge * (lean - 0.1);
    const shift = (c.wheelRadius - round) * sinR * Math.sign(cosR) - (edge * cosR * sinR) / lean;
    const stiff = 1 / (1 - 0.9 * sinR * sinR);
    const damping = (2 * (sway.damping.bounce + 0.6 * sinR ** 4)) / sway.spring;
    const rolling = (this.rollRate * cosP * sway.damping.roll) / sway.damping.bounce;
    const loads: [front: number, rear: number] = [0, 0];
    const floors = this.underWheels;
    const ups = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const rear = i >> 1;
      const y = (i % 2 ? -0.5 : 0.5) * sway.track;
      const hub = c.wheelRadius - c.cgHeight - sag;
      const up = y * sinR + hub * cosR;
      const x = rear ? -cgToRear : c.cgToFront;
      const fwd = x * cosP - up * sinP;
      const lat = y * cosR - hub * sinR + shift;
      const floor = ground(this.x + cosH * fwd - sinH * lat, this.y + sinH * fwd + cosH * lat);
      const rise = floor - (Number.isNaN(floors[i]!) ? floor : floors[i]!);
      floors[i] = floor;
      const depth = floor - (middle + x * sinP + up * cosP - drop);
      ups[i] = this.ledge(rise, depth - sag, dt);
      const rising = clamp((rise - ups[i]!) / dt, -8, 8);
      const squeeze = depth - ups[i]!;
      this.wheelTravels[i] = clamp(squeeze - sag, -sag, sway.travel);
      if (squeeze <= 0) continue;
      const closing = rising - this.vz - this.pitchRate * fwd - rolling * lat;
      // Am Anschlag gibt der weiche Reifen beim Ausfedern nur einen Teil zurück, sonst springt das Auto wie ein Ball.
      const stop = Math.max(0, squeeze - sag - sway.travel) * lerp(2, 6, clamp(0.5 + closing * 2.5, 0, 1));
      const share = (rear ? c.cgToFront : cgToRear) / c.wheelbase / 2;
      const force = Math.max(0, ((weight * share) / sag) * stiff * (squeeze + stop + damping * closing));
      bear(force, fwd, lat);
      loads[rear]! += force;
    }
    const front = (floors[0]! + floors[1]!) / 2;
    const rear = (floors[2]! + floors[3]!) / 2;
    this.groundZ = lerp(rear, front, cgToRear / c.wheelbase);
    this.groundRoll = Math.atan2((floors[0]! + floors[2]! - floors[1]! - floors[3]!) / 2, sway.track);
    this.travel = [(this.wheelTravels[0]! + this.wheelTravels[1]!) / 2, (this.wheelTravels[2]! + this.wheelTravels[3]!) / 2];

    const touch = (x: number, y: number, height: number, floor: number, dent = DENT) => {
      const z = height - c.cgHeight;
      const up = y * sinR + z * cosR;
      const squeeze = floor - (middle + x * sinP + up * cosP);
      if (squeeze <= 0) return;
      const [fwd, lat] = [x * cosP - up * sinP, y * cosR - z * sinR];
      // Rutscht es gegen eine Kante, steckt das Blech plötzlich tief im Boden; das darf es nicht wegschleudern.
      const force = Math.max(0, (weight / dent) * (Math.min(squeeze, MAX_DENTS * dent) + DENT_DAMPING * sinking(fwd, lat)));
      hull += force;
      bear(force, fwd, lat);
    };
    if (this.pitch > 0.05) touch(-cgToRear - sway.bar.behind, 0, sway.bar.height, rear, BAR_DENT);
    if (Math.abs(this.roll) > 0.5 || Math.abs(this.pitch) > 0.4) {
      const { roof } = sway;
      for (const y of [-roof.half, roof.half]) {
        touch(roof.front, y, roof.height, front);
        touch(-roof.rear, y, roof.height, rear);
        touch(c.cgToFront + c.wheelRadius, y, c.wheelRadius, front);
      }
    }

    const airborne = lift === 0;
    if (this.airborne && !airborne) this.landing = Math.max(this.landing, -this.vz);
    this.airborne = airborne;
    const reaction = this.spinWheels(dt, throttle, loads[1] > 0 && !this.rolledOver) * sway.wheelReaction;
    const arm = middle - this.groundZ;
    const [fl, fr, rl, rr] = ups as [number, number, number, number];
    this.climb((((fl + fr) * cgToRear + (rl + rr) * c.cgToFront) / c.wheelbase) / 2);
    this.pitch += (fl + fr - rl - rr) / 2 / c.wheelbase;
    this.roll += (fl + rl - fr - rr) / 2 / sway.track;
    this.rise(lift / c.mass, dt);
    this.z += this.vz * dt;
    this.pitchRate += ((nod + this.push.x * arm) / sway.pitchInertia + reaction - this.pitchRate * 0.5) * dt;
    this.pitchRate = clamp(this.pitchRate, -MAX_SPIN, MAX_SPIN);
    this.pitch = clamp(this.pitch + this.pitchRate * dt, -1.2, 1.2);
    // Beim Umfallen schlucken Blech und Reifenflanken den Schwung, sonst kugelt es über das Dach weiter.
    const [trip, soak] = this.rolledOver && lift > 0 ? [0.3, 12] : [1, 0.5];
    this.rollRate += ((sideways + this.push.y * arm * trip) / sway.rollInertia - this.rollRate * soak) * dt;
    this.rollRate = clamp(this.rollRate, -MAX_SPIN, MAX_SPIN);
    this.roll = clamp(this.roll + this.rollRate * dt, -Math.PI, Math.PI);
    if (Math.abs(this.roll) > TIPPED) this.rolledOver = true;
    const slope = (rise: number, run: number) => clamp(rise / run, -MAX_SLOPE, MAX_SLOPE);
    return {
      loadF: loads[0], loadR: loads[1], hull,
      along: slope(front - rear, c.wheelbase),
      across: slope(floors[0]! + floors[2]! - floors[1]! - floors[3]!, 2 * sway.track),
    };
  }

  /** Auf der Seite: Niemand lenkt oder treibt an, das Auto rutscht auf Blech und Reifenflanken aus. */
  private scrape(dt: number, { loadF, loadR, hull = 0, along, across }: Footing, surface: Surface): void {
    const { mass, yawInertia } = this.spec;
    const load = Math.min(loadF + loadR + hull, MAX_SHOVE * mass * GRAVITY);
    const rub = (SCRAPE * load * Math.max(1, surface.drag)) / Math.max(0.15, this.speed);
    this.push.x = -rub * this.vx - load * along;
    this.push.y = -rub * this.vy - load * across;
    const { vx, vy, yawRate } = this;
    this.vx += (this.push.x / mass + vy * yawRate) * dt;
    this.vy += (this.push.y / mass - vx * yawRate) * dt;
    this.yawRate -= ((SCRAPE * load * 0.1 * yawRate) / Math.max(0.5, Math.abs(yawRate)) / yawInertia) * dt;
    this.ax = lerp(this.ax, this.push.x / mass, 0.02);
    this.slide = 0;
    this.move(dt);
  }

  private step(dt: number, input: DriverInput, surface: Surface, ground?: Ground): void {
    const c = this.spec;
    const steer = clamp(input.steer, -1, 1);
    this.steerAngle = approach(this.steerAngle, -steer * c.maxSteer, c.steerRate * dt);

    const { drive, brake } = this.motor(clamp(input.throttle, -1, 1));
    this.motorLoad = brake > 0 ? -brake / c.brakeForce : Math.abs(drive) / c.driveForce;
    this.braking = brake > 0 && Math.abs(this.vx) > 0.1;
    const cgToRear = c.wheelbase - c.cgToFront;
    // Ein schwankendes Auto verlagert sein Gewicht schon über die Federn.
    const transfer = c.sway ? 0 : (c.mass * this.ax * c.cgHeight) / c.wheelbase;
    const weight = c.mass * GRAVITY;
    const terrain = c.sway ? this.balance(dt, clamp(input.throttle, -1, 1), c.sway, ground ?? FLAT) : ground && this.suspend(dt, clamp(input.throttle, -1, 1), ground);
    if (terrain && this.rolledOver) return this.scrape(dt, terrain, surface);
    // Ohne Bodenkontakt greift nichts; der kleine Rest vermeidet nur eine Teilung durch null.
    const loadF = terrain ? (terrain.loadF ? Math.max(0.001, terrain.loadF - transfer) : 0.001) : Math.max(0.5, (weight * cgToRear) / c.wheelbase - transfer);
    const loadR = terrain ? (terrain.loadR ? Math.max(0.001, terrain.loadR + transfer) : 0.001) : Math.max(0.5, (weight * c.cgToFront) / c.wheelbase + transfer);
    if (!terrain) this.wheelSpeed = this.vx;
    // Je weiter ein hohes Auto kippt, desto weniger Lauffläche liegt noch auf; Laststöße nutzen weichen Reifen nichts.
    const tread = c.sway ? Math.max(0.1, Math.cos(this.roll) ** 4) * Math.min(1, weight / (loadF + loadR)) : 1;
    const limitF = loadF * c.grip * surface.grip * tread;
    const limitR = loadR * c.grip * c.rearGripFactor * surface.grip * (surface.rear ?? 1) * tread;

    // Unter Schrittgeschwindigkeit sanft auslaufen lassen, sonst zittert das Auto im Stand.
    const rolling = Math.tanh(this.vx * 8);
    const longF = clamp(drive * c.driveFront - brake * c.brakeFront * rolling, -limitF, limitF);
    const longR = clamp(drive * (1 - c.driveFront) - brake * (1 - c.brakeFront) * rolling, -limitR, limitR);
    const rolls = terrain && this.airborne ? 0.15 : 1;
    const drag = (dragForce(this.vx) + surface.drag * this.vx) * rolls;
    const push = terrain ? Math.min(terrain.loadF + terrain.loadR, c.sway ? MAX_SHOVE * weight : Infinity) : 0;

    const along = Math.max(0.05, Math.abs(this.vx));
    const bite = (surface.bite ?? 1) * (c.sway?.bite ?? 1);
    const slipF = Math.atan2(this.vy + c.cgToFront * this.yawRate, along) - this.steerAngle * Math.sign(this.vx || 1);
    const slipR = Math.atan2(this.vy - cgToRear * this.yawRate, along);
    this.slide = (this.airborne ? 0 : 1) * smoothstep(...SLIDING, Math.max(Math.abs(slipF), Math.abs(slipR)) * bite) * smoothstep(0.5, 1.5, Math.abs(this.vx));
    const latF = tyre(slipF * bite, limitF, longF);
    const latR = tyre(slipR * bite, limitR, longR);

    const cos = Math.cos(this.steerAngle);
    const sin = Math.sin(this.steerAngle);
    const [uphill, across] = [terrain?.along ?? 0, terrain?.across ?? 0];
    const gripX = longF * cos - latF * sin + longR;
    const gripY = latF * cos + longF * sin + latR;
    // Die Reifen ziehen entlang der Schräge: In einer Steilwandkurve drücken sie das Auto an die Wand.
    // Der hohe Van stützt sich über seine vier Federn ab und bleibt, wie er ist.
    // Nur nach unten, damit nie etwas hochfliegt. Kleine Kanten und Stöße beim Landen zählen nicht, deshalb erst ab etwas Neigung und geglättet.
    const press = gripY * across * smoothstep(...LEANING, Math.abs(across));
    if (!c.sway) this.tyrePress = lerp(this.tyrePress, clamp(press, -MAX_PRESS * weight, 0), 0.02);
    const forceX = gripX - drag - push * uphill;
    const forceY = gripY - push * across;
    this.ax = lerp(this.ax, forceX / c.mass, 0.02);
    const vx = this.vx + (forceX / c.mass + this.vy * this.yawRate) * dt;
    const vy = this.vy + (forceY / c.mass - this.vx * this.yawRate) * dt;
    const yawRate = this.yawRate + ((c.cgToFront * (latF * cos + longF * sin) - cgToRear * latR) / c.yawInertia) * dt;

    // Schräglaufwinkel sind im Stand nicht definiert: dort rollt das Auto rein geometrisch.
    const dynamic = smoothstep(0.3, 1.0, Math.hypot(vx, vy));
    const rolled = (vx * Math.tan(this.steerAngle)) / c.wheelbase;
    // Mit den Vorderrädern in der Luft lenkt auch im Schritttempo nichts.
    const rollYaw = c.sway ? lerp(this.yawRate, rolled, smoothstep(0, 0.1 * weight, loadF)) : rolled;
    this.vx = vx;
    this.vy = lerp(rollYaw * cgToRear, vy, dynamic);
    this.yawRate = lerp(rollYaw, yawRate, dynamic);
    if (c.sway) {
      this.push.x = forceX + drag;
      this.push.y = forceY * dynamic;
    }
    this.move(dt);
  }

  private move(dt: number): void {
    this.heading += this.yawRate * dt;
    this.x += (this.vx * Math.cos(this.heading) - this.vy * Math.sin(this.heading)) * dt;
    this.y += (this.vx * Math.sin(this.heading) + this.vy * Math.cos(this.heading)) * dt;
    this.wheelTravel += this.wheelSpeed * dt;
  }

  /** Regler wie im RC-Auto: erst bremsen, rückwärts erst nach Hebel in Neutralstellung. */
  private motor(throttle: number): { drive: number; brake: number } {
    const c = this.spec;
    if (throttle > 0.02) {
      this.reverseArmed = false;
      return { drive: motorForce(c, this.vx, throttle), brake: 0 };
    }
    if (throttle < -0.05) {
      if (this.reverseArmed) {
        const limit = Math.min(1.5, c.topSpeed * 0.3);
        return { drive: -c.driveForce * 0.5 * clamp(1 + this.vx / limit, 0, 1) * -throttle, brake: 0 };
      }
      return { drive: 0, brake: c.brakeForce * -throttle };
    }
    if (Math.abs(this.vx) < 0.15) this.reverseArmed = true;
    return { drive: 0, brake: 0 };
  }
}

/** Seitenkraft; wer gleichzeitig bremst oder beschleunigt, hat weniger davon. */
function tyre(slip: number, limit: number, longitudinal: number): number {
  const share = Math.sqrt(Math.max(0.08, 1 - (longitudinal / limit) ** 2));
  return -limit * share * Math.sin(TYRE_C * Math.atan(TYRE_B * slip));
}
