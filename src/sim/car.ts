import { approach, clamp, lerp, smoothstep } from '../core/math';
import { dragForce, GRAVITY, motorForce, type CarSpec } from './carSpec';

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
}

export const ASPHALT: Surface = { grip: 1, drag: 0 };
export const GRASS: Surface = { grip: 0.5, drag: 1.6 };
/** Rennteppich in der Halle: klebt deutlich mehr als Asphalt */
export const CARPET: Surface = { grip: 1.25, drag: 0.02 };

const STEP = 0.001;
/** Reifenkennlinie: höchste Seitenkraft bei rund 8 Grad Schräglauf. */
const TYRE_B = 14.5;
const TYRE_C = 1.4;
/** Schräglauf in rad, ab dem Reifen hörbar radieren bis voll rutschen */
const SLIDING = [0.11, 0.32] as const;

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

  reset(x: number, y: number, heading: number, speed = 0): void {
    Object.assign(this, { x, y, heading, vx: speed, vy: 0, yawRate: 0, steerAngle: 0, braking: false, motorLoad: 0, slide: 0, reverseArmed: false, ax: 0, rest: 0 });
  }

  update(dt: number, input: DriverInput, surface: Surface = ASPHALT): void {
    this.rest += dt;
    while (this.rest >= STEP) {
      this.rest -= STEP;
      this.step(STEP, input, surface);
    }
  }

  private step(dt: number, input: DriverInput, surface: Surface): void {
    const c = this.spec;
    const steer = clamp(input.steer, -1, 1);
    this.steerAngle = approach(this.steerAngle, -steer * c.maxSteer, c.steerRate * dt);

    const { drive, brake } = this.motor(clamp(input.throttle, -1, 1));
    this.motorLoad = brake > 0 ? -brake / c.brakeForce : Math.abs(drive) / c.driveForce;
    this.braking = brake > 0 && Math.abs(this.vx) > 0.1;
    const cgToRear = c.wheelbase - c.cgToFront;
    const transfer = (c.mass * this.ax * c.cgHeight) / c.wheelbase;
    const weight = c.mass * GRAVITY;
    const loadF = Math.max(0.5, (weight * cgToRear) / c.wheelbase - transfer);
    const loadR = Math.max(0.5, (weight * c.cgToFront) / c.wheelbase + transfer);
    const limitF = loadF * c.grip * surface.grip;
    const limitR = loadR * c.grip * c.rearGripFactor * surface.grip;

    // Unter Schrittgeschwindigkeit sanft auslaufen lassen, sonst zittert das Auto im Stand.
    const rolling = Math.tanh(this.vx * 8);
    const longF = clamp(drive * c.driveFront - brake * c.brakeFront * rolling, -limitF, limitF);
    const longR = clamp(drive * (1 - c.driveFront) - brake * (1 - c.brakeFront) * rolling, -limitR, limitR);
    const drag = dragForce(this.vx) + surface.drag * this.vx;

    const along = Math.max(0.05, Math.abs(this.vx));
    const slipF = Math.atan2(this.vy + c.cgToFront * this.yawRate, along) - this.steerAngle * Math.sign(this.vx || 1);
    const slipR = Math.atan2(this.vy - cgToRear * this.yawRate, along);
    this.slide = smoothstep(...SLIDING, Math.max(Math.abs(slipF), Math.abs(slipR))) * smoothstep(0.5, 1.5, Math.abs(this.vx));
    const latF = tyre(slipF, limitF, longF);
    const latR = tyre(slipR, limitR, longR);

    const cos = Math.cos(this.steerAngle);
    const sin = Math.sin(this.steerAngle);
    const forceX = longF * cos - latF * sin + longR - drag;
    const forceY = latF * cos + longF * sin + latR;
    this.ax = lerp(this.ax, forceX / c.mass, 0.02);
    const vx = this.vx + (forceX / c.mass + this.vy * this.yawRate) * dt;
    const vy = this.vy + (forceY / c.mass - this.vx * this.yawRate) * dt;
    const yawRate = this.yawRate + ((c.cgToFront * (latF * cos + longF * sin) - cgToRear * latR) / c.yawInertia) * dt;

    // Schräglaufwinkel sind im Stand nicht definiert: dort rollt das Auto rein geometrisch.
    const dynamic = smoothstep(0.3, 1.0, Math.hypot(vx, vy));
    const rollYaw = (vx * Math.tan(this.steerAngle)) / c.wheelbase;
    this.vx = vx;
    this.vy = lerp(rollYaw * cgToRear, vy, dynamic);
    this.yawRate = lerp(rollYaw, yawRate, dynamic);

    this.heading += this.yawRate * dt;
    this.x += (this.vx * Math.cos(this.heading) - this.vy * Math.sin(this.heading)) * dt;
    this.y += (this.vx * Math.sin(this.heading) + this.vy * Math.cos(this.heading)) * dt;
    this.wheelTravel += this.vx * dt;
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
