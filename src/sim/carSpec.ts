export const GRAVITY = 9.81;

/**
 * Fahrzeugdaten. Ein weiteres Auto (M-Chassis, Pan Car, 1/8) ist ein weiterer
 * Eintrag hier; `driveFront` und `brakeFront` bestimmen die Antriebsart.
 */
export interface CarSpec {
  /** Name und Kurzbeschreibung stehen in `src/i18n`. */
  id: string;
  /** kg, fahrfertig */
  mass: number;
  /** m */
  wheelbase: number;
  /** Abstand Schwerpunkt zur Vorderachse, m */
  cgToFront: number;
  cgHeight: number;
  /** Gierträgheit, kg m² */
  yawInertia: number;
  /** Größter Radeinschlag, rad */
  maxSteer: number;
  /** Stellgeschwindigkeit am Rad, rad/s (Servo) */
  steerRate: number;
  /** Reibbeiwert auf der Fahrbahn */
  grip: number;
  /** Mehr Grip hinten als vorn macht das Auto gutmütig. */
  rearGripFactor: number;
  /** N bei Stillstand */
  driveForce: number;
  /** N bei voller Bremse */
  brakeForce: number;
  /** m/s */
  topSpeed: number;
  /** Motorumdrehungen je Radumdrehung, bestimmt die Tonhöhe */
  gearRatio: number;
  driveFront: number;
  brakeFront: number;
  bodyColor: number;
}

const touringCar: Omit<CarSpec, 'id' | 'grip' | 'driveForce' | 'brakeForce' | 'topSpeed' | 'gearRatio' | 'maxSteer' | 'bodyColor'> = {
  mass: 1.35,
  wheelbase: 0.257,
  cgToFront: 0.132,
  cgHeight: 0.022,
  yawInertia: 0.018,
  steerRate: 7,
  rearGripFactor: 1.08,
  driveFront: 0.5,
  brakeFront: 0.52,
};

export const CARS = {
  trainer: {
    ...touringCar,
    id: 'trainer',
    grip: 1.65,
    driveForce: 4.5,
    brakeForce: 6,
    topSpeed: 3.6,
    gearRatio: 13,
    maxSteer: 0.25,
    bodyColor: 0xf6c21c,
  },
  stock: {
    ...touringCar,
    id: 'stock',
    grip: 1.95,
    driveForce: 7,
    brakeForce: 11,
    topSpeed: 9,
    gearRatio: 7.5,
    maxSteer: 0.38,
    bodyColor: 0x1f6fd6,
  },
  club: {
    ...touringCar,
    id: 'club',
    grip: 2.2,
    driveForce: 11,
    brakeForce: 15,
    topSpeed: 14,
    gearRatio: 5,
    maxSteer: 0.4,
    bodyColor: 0xd8322a,
  },
} satisfies Record<string, CarSpec>;

export type CarId = keyof typeof CARS;

/**
 * Vortrieb in N. Der Regler gibt eine Spannung vor, der Motor zieht deshalb nur so
 * lange, bis die zur Hebelstellung passende Drehzahl erreicht ist.
 */
export function motorForce(spec: CarSpec, speed: number, throttle: number): number {
  return spec.driveForce * Math.min(throttle, Math.max(0, (throttle * 1.04 - speed / spec.topSpeed) * 2));
}

/** Wie viel von Gas und Bremse der Fahrer höchstens abruft, 0..1 */
export interface PedalLimits {
  gas: number;
  brake: number;
}

const ROLLING_DRAG = 0.7;
const AIR_DRAG = 0.012;

export const dragForce = (speed: number): number => ROLLING_DRAG * Math.tanh(speed * 8) + AIR_DRAG * speed * Math.abs(speed);
