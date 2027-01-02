export const GRAVITY = 9.81;

/**
 * Fahrzeugdaten. Ein weiteres Auto (M-Chassis, Pan Car, 1/8) ist ein weiterer
 * Eintrag hier; `driveFront` und `brakeFront` bestimmen die Antriebsart.
 */
export interface CarSpec {
  /** Name und Kurzbeschreibung stehen in `src/i18n`. */
  id: string;
  body: 'touring' | 'gt' | 'prototype' | 'buggy' | 'classicBuggy' | 'van';
  /** m */
  wheelRadius: number;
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
  /** Nur bei hohen, weich gefederten Autos: Sie nicken, wanken, steigen und kippen auch auf ebener Strecke. */
  sway?: Sway;
}

/** Fahrwerk und Umriss für ein Auto, das auf vier einzeln gefederten Rädern schwankt. Maße in m. */
export interface Sway {
  /** Eigenkreisfrequenz des Aufbaus, 1/s; je kleiner, desto weicher */
  spring: number;
  /** Dämpfungsmaß beim Einfedern und Nicken und beim Wanken; 1 = kein Nachwippen */
  damping: { bounce: number; roll: number };
  /** Federweg aus der Ruhelage bis zum Anschlag */
  travel: number;
  /** Abstand der Radmitten links und rechts */
  track: number;
  tyreWidth: number;
  /** Wie direkt die Reifen ansprechen, 1 = wie ein Rennreifen */
  bite: number;
  /** Trägheit beim Nicken und Wanken, kg m² */
  pitchInertia: number;
  rollInertia: number;
  /** So viel Nicken (rad/s) je m/s, um das die Räder in der Luft schneller werden */
  wheelReaction: number;
  /** Stützrollen gegen den Überschlag nach hinten: Abstand hinter der Hinterachse und Höhe im Stand */
  bar: { behind: number; height: number };
  /** Kanten, auf denen das umgekippte Auto liegt: Abstand vom Schwerpunkt nach vorn und hinten, halbe Breite, Höhe */
  roof: { front: number; rear: number; half: number; height: number };
}

type Chassis = Omit<CarSpec, 'id' | 'grip' | 'driveForce' | 'brakeForce' | 'topSpeed' | 'gearRatio' | 'maxSteer' | 'bodyColor'>;

const touringCar: Chassis = {
  body: 'touring',
  wheelRadius: 0.032,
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

/**
 * Wettbewerbs-Buggy mit Allradantrieb. Radstand, Breite und
 * fahrfertiges Gewicht nach Händlerangaben, Schwerpunkt und Trägheit geschätzt.
 */
const buggy4wd: Chassis = {
  body: 'buggy',
  wheelRadius: 0.042,
  mass: 1.65,
  wheelbase: 0.28,
  cgToFront: 0.15,
  cgHeight: 0.034,
  yawInertia: 0.022,
  steerRate: 5.5,
  rearGripFactor: 1.1,
  driveFront: 0.5,
  brakeFront: 0.5,
};

/**
 * Klassischer Einsteiger-Buggy mit Heckantrieb.
 * Motor hinter der Hinterachse, gebremst wird über den Motor, also nur hinten.
 * Außer Länge und Breite sind die Werte geschätzt.
 */
const classicBuggy: Chassis = {
  body: 'classicBuggy',
  wheelRadius: 0.042,
  mass: 1.45,
  wheelbase: 0.257,
  cgToFront: 0.16,
  cgHeight: 0.04,
  yawInertia: 0.02,
  steerRate: 6,
  rearGripFactor: 1.14,
  driveFront: 0,
  brakeFront: 0,
};

/**
 * Hoher Kastenwagen auf Ballonreifen, Heckantrieb mit Starrachse, gebremst wird über den
 * Motor. Radstand, Spurweite, Reifen, Gewicht ohne Akku und Untersetzung nach
 * Händlerangaben; Schwerpunkt, Trägheit, Federung und Stützrollen geschätzt.
 */
const monsterVan: Chassis = {
  body: 'van',
  wheelRadius: 0.0575,
  mass: 2.05,
  wheelbase: 0.207,
  cgToFront: 0.12,
  cgHeight: 0.085,
  yawInertia: 0.024,
  steerRate: 4,
  rearGripFactor: 1.3,
  driveFront: 0,
  brakeFront: 0,
  sway: {
    spring: 23,
    damping: { bounce: 0.24, roll: 0.4 },
    travel: 0.024,
    track: 0.214,
    tyreWidth: 0.071,
    bite: 0.6,
    pitchInertia: 0.02,
    rollInertia: 0.018,
    wheelReaction: 0.45,
    bar: { behind: 0.13, height: 0.05 },
    roof: { front: 0.1, rear: 0.175, half: 0.075, height: 0.222 },
  },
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
  // Markenpokal-Coupé: Radstand, Raddurchmesser und Übersetzung nach Reglement,
  // Gewicht, Schwerpunkt, Kräfte und Motordrehzahl (rund 22000) geschätzt
  stock: {
    ...touringCar,
    body: 'gt',
    id: 'stock',
    wheelRadius: 0.031,
    mass: 1.45,
    wheelbase: 0.251,
    cgToFront: 0.13,
    cgHeight: 0.025,
    yawInertia: 0.019,
    grip: 1.95,
    driveForce: 9,
    brakeForce: 11.8,
    topSpeed: 8,
    gearRatio: 8.66,
    maxSteer: 0.38,
    bodyColor: 0xd81b7e,
  },
  // Prototyp: Mindestgewicht 1,32 kg, Tempo aus 19500 Umdrehungen, 4,75:1 und rund 64 mm Raddurchmesser
  club: {
    ...touringCar,
    body: 'prototype',
    id: 'club',
    mass: 1.33,
    grip: 2.2,
    driveForce: 11,
    brakeForce: 15,
    topSpeed: 13.1,
    gearRatio: 4.75,
    maxSteer: 0.4,
    bodyColor: 0xff6a13,
  },
  buggyClassic: {
    ...classicBuggy,
    id: 'buggyClassic',
    grip: 1.4,
    driveForce: 6.5,
    brakeForce: 7,
    topSpeed: 7.8,
    gearRatio: 10,
    maxSteer: 0.4,
    bodyColor: 0x1b6fc4,
  },
  buggy4wd: {
    ...buggy4wd,
    id: 'buggy4wd',
    grip: 1.7,
    driveForce: 18.5,
    brakeForce: 14,
    topSpeed: 13,
    gearRatio: 7.5,
    // Mehr Einschlag lässt ihn auf Teppich schon bei halber Lenkung ausbrechen.
    maxSteer: 0.36,
    bodyColor: 0xe8641b,
  },
  monsterVan: {
    ...monsterVan,
    id: 'monsterVan',
    grip: 1.23,
    driveForce: 21.5,
    brakeForce: 8,
    // Aus Untersetzung, Raddurchmesser und rund 16000 Umdrehungen des Motors
    topSpeed: 6.6,
    gearRatio: 14.7,
    maxSteer: 0.36,
    bodyColor: 0xf2c21a,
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

/** Querbeschleunigung in m/s², ab der die inneren Räder abheben; unendlich bei Autos, die nicht kippen */
export function tipLimit({ sway, cgHeight }: CarSpec): number {
  if (!sway) return Infinity;
  // Der weiche Aufbau neigt sich nach außen, bis die inneren Federn ganz entlastet sind.
  const lean = (2 * GRAVITY) / sway.spring ** 2 / sway.track;
  return GRAVITY * (sway.track / 2 / cgHeight - lean);
}

/** Vortrieb in N, ab dem die Vorderräder abheben; unendlich bei Autos, die nicht steigen */
export const liftForce = (spec: CarSpec): number =>
  spec.sway ? (spec.mass * GRAVITY * (spec.wheelbase - spec.cgToFront)) / spec.cgHeight : Infinity;

/** Wie viel von Gas und Bremse der Fahrer höchstens abruft, 0..1 */
export interface PedalLimits {
  gas: number;
  brake: number;
}

const ROLLING_DRAG = 0.7;
const AIR_DRAG = 0.012;

export const dragForce = (speed: number): number => ROLLING_DRAG * Math.tanh(speed * 8) + AIR_DRAG * speed * Math.abs(speed);
