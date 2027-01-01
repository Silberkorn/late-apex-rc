import { clamp, smoothstep, type Vec2 } from '../core/math';

/**
 * Woraus der Fahrklang eines elektrischen Tourenwagens besteht, als reine Rechnung ohne
 * Web Audio: das Singen von Motor und Riemen, dazu Abrollen und Radieren der Reifen.
 */

/** Motordrehzahl (1/s), bei der die Schleifen aufgenommen sind; schneller = höher abgespielt */
export const LOOP_REVS = 200;
const LOOP_SECONDS = 3;

export interface CarSound {
  /** m/s, vorwärts positiv */
  vx: number;
  /** -1 = volle Bremse, 0 = Motor läuft leer mit, +1 = volle Motorkraft */
  motorLoad: number;
  /** 0 = Reifen rollen sauber, 1 = Auto rutscht */
  slide: number;
  gearRatio: number;
  /** Radhalbmesser, m */
  wheelRadius: number;
  /** Auto fährt im Gras */
  onGrass: boolean;
  /** Halle statt freiem Gelände: hallt länger nach */
  indoor?: boolean;
  /** Im Sprung: Die Räder drehen, aber nichts rollt */
  airborne?: boolean;
}

export interface SoundLevels {
  /** Umdrehungen des Motors je Sekunde */
  revs: number;
  /** Lautstärken 0..1 */
  coast: number;
  pull: number;
  roll: number;
  scrub: number;
  grass: number;
  rattle: number;
}

export function soundLevels(c: CarSound): SoundLevels {
  const v = Math.abs(c.vx);
  const revs = (v / (2 * Math.PI * c.wheelRadius)) * c.gearRatio;
  const spinning = smoothstep(4, 60, revs);
  // Der Motor ist der einzige Teil, der auf den Hebel reagiert: Gas weg muss man sofort hören.
  const load = c.motorLoad >= 0 ? c.motorLoad : -c.motorLoad * 0.55;
  const pace = 0.35 + 0.65 * clamp(revs / 300, 0, 1);
  return {
    revs,
    coast: spinning * pace * 0.5,
    pull: spinning * pace * Math.sqrt(clamp(load, 0, 1)),
    roll: (c.airborne ? 0 : c.onGrass ? 0.3 : 1) * clamp(v / 12, 0, 1) ** 1.4,
    scrub: c.onGrass ? 0 : c.slide * smoothstep(1, 5, v),
    grass: c.onGrass ? smoothstep(0.2, 4, v) : 0,
    rattle: c.airborne ? 0 : clamp(v / 11, 0, 1) ** 1.2 * (c.onGrass ? 1.6 : 1),
  };
}

/** Wo der Fahrer steht und wohin er schaut; `right` zeigt im Bild nach rechts. */
export interface Ear extends Vec2 {
  height: number;
  right: Vec2;
}

export interface Hearing {
  gain: number;
  /** -1 = links, +1 = rechts */
  pan: number;
  /** Luft und Boden schlucken auf Entfernung zuerst die Höhen, Hz */
  cutoff: number;
  distance: number;
}

export function hearing(ear: Ear, car: Vec2): Hearing {
  const dx = car.x - ear.x;
  const dy = car.y - ear.y;
  const distance = Math.hypot(dx, dy, ear.height);
  return {
    gain: 1 / (1 + distance / 7),
    pan: clamp(((dx * ear.right.x + dy * ear.right.y) / Math.max(distance, 1)) * 0.7, -0.7, 0.7),
    cutoff: 15000 / (1 + distance / 14),
    distance,
  };
}

const SPEED_OF_SOUND = 343;

/** Tonhöhe beim Herankommen (> 1) und Wegfahren (< 1). Sprünge beim Zurücksetzen zählen nicht. */
export function doppler(before: number, now: number, dt: number): number {
  const away = dt > 0 ? (now - before) / dt : 0;
  return Math.abs(away) > 25 ? 1 : SPEED_OF_SOUND / (SPEED_OF_SOUND + away);
}

/** Mischung des Antriebsklangs, nach Hörproben ausgewählt. Mehr `teeth` und `rattle` klingt ruppiger. */
export const CHARACTER = {
  /** Singen des Magnetfelds */
  hum: 1,
  /** Zahnschläge des Riemens */
  teeth: 0.7,
  /** Klappern der Karosserie */
  rattle: 0.5,
  /** Schwanken der Tonhöhe in Hundertstel Halbton */
  flutter: 10,
};

const LOOP_TURNS = LOOP_REVS * LOOP_SECONDS;
/** Riemenrad auf der Mittelwelle: 20 Zähne, dreht rund 4,7-mal langsamer als der Motor */
const PULLEY_TEETH = 20;
const PULLEY_TURNS = 128;

/** Läuft leer mit: überwiegend Riemen und Lager */
export const coastLoop = (rate: number): Float32Array<ArrayBuffer> =>
  normalize(mix([teethLoop(rate, 1, 0.45), CHARACTER.teeth], [humLoop(rate, [[1, 0.5], [2, 0.3], [6, 0.35]], 2), CHARACTER.hum * 0.4]));

/** Unter Last: Magnetfeld des 2-poligen Motors (6 Schläge je Umdrehung), Riemen unter Zug */
export const pullLoop = (rate: number): Float32Array<ArrayBuffer> =>
  normalize(mix([teethLoop(rate, 3, 0.7), CHARACTER.teeth], [humLoop(rate, [[1, 0.25], [2, 0.3], [6, 1], [12, 0.45], [18, 0.15]], 4), CHARACTER.hum]));

/**
 * Jeder Zahn schlägt einzeln an: mit eigener Stärke, die sich bei jeder Umdrehung wiederholt,
 * dazu Zufall bei Zeitpunkt und Härte. Diese Unregelmäßigkeit unterscheidet ein Getriebe
 * von einem Orgelton. Umgebrochen wird am Ende der Schleife, damit sie nicht knackt.
 */
function teethLoop(rate: number, seed: number, hardness: number): Float32Array {
  const out = new Float32Array(Math.round(rate * LOOP_SECONDS));
  const random = seeded(seed);
  const wear = Array.from({ length: PULLEY_TEETH }, () => 0.55 + 0.9 * random());
  const hits = PULLEY_TEETH * PULLEY_TURNS;
  const gap = out.length / hits;
  for (let k = 0; k < hits; k++) {
    const at = (k + (random() - 0.5) * 0.22) * gap;
    const force = wear[k % PULLEY_TEETH]! * (0.7 + 0.6 * random());
    const length = Math.ceil(gap * 0.9);
    for (let i = 0; i < length; i++) {
      const fade = Math.exp((-6 * i) / length);
      const knock = Math.sin((Math.PI * 2 * i) / (gap * 0.5));
      const index = (Math.round(at) + i + out.length) % out.length;
      out[index]! += force * fade * (knock + (random() * 2 - 1) * hardness * 1.6);
    }
  }
  return normalize(out);
}

/** Magnetisches Singen: je Ordnung ein schmales Tonbündel statt eines reinen Tons. */
function humLoop(rate: number, orders: readonly (readonly [order: number, level: number])[], seed: number): Float32Array {
  const out = new Float32Array(Math.round(rate * LOOP_SECONDS));
  const random = seeded(seed);
  for (const [order, level] of orders) {
    for (let k = -5; k <= 5; k++) {
      const spread = k === 0 ? 1 : 0.5 * Math.exp(-(k * k) / 9) * (0.5 + 0.5 * random());
      addTone(out, Math.round(order * LOOP_TURNS + k * (9 + order * 2.7)), level * spread, random() * Math.PI * 2);
    }
  }
  return normalize(out);
}

/** Gedrehter Zeiger statt Sinus je Abtastwert: Die Schleifen entstehen beim Start der App. */
function addTone(out: Float32Array, cycles: number, level: number, phase: number): void {
  const step = (Math.PI * 2 * cycles) / out.length;
  const cos = Math.cos(step);
  const sin = Math.sin(step);
  let re = Math.cos(phase) * level;
  let im = Math.sin(phase) * level;
  for (let i = 0; i < out.length; i++) {
    out[i]! += im;
    const next = re * cos - im * sin;
    im = re * sin + im * cos;
    re = next;
  }
}

function mix(...parts: (readonly [samples: Float32Array, level: number])[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(parts[0]![0].length);
  for (const [samples, level] of parts) for (let i = 0; i < out.length; i++) out[i]! += samples[i]! * level;
  return out;
}

/** Unregelmäßiges Schwanken (2 bis 30 Hz): Bodenwellen, Spiel im Antrieb, Reifen */
export function flutterLoop(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * LOOP_SECONDS));
  const random = seeded(5);
  for (let hz = 2; hz <= 30; hz += 1) addTone(out, Math.round(hz * LOOP_SECONDS + random() * 2), 1 / Math.sqrt(hz), random() * Math.PI * 2);
  return normalize(out);
}

/** Karosserie und Akku klappern auf dem Asphalt: einzelne Schläge in zufälligem Abstand */
export function rattleLoop(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * LOOP_SECONDS));
  const random = seeded(6);
  const length = Math.round(rate * 0.012);
  for (let k = 0; k < 38 * LOOP_SECONDS; k++) {
    const at = Math.floor(random() * out.length);
    const force = random() ** 2.5;
    for (let i = 0; i < length; i++) out[(at + i) % out.length]! += force * (random() * 2 - 1) * Math.exp((-7 * i) / length);
  }
  return normalize(out);
}

/** Nachhall im Freien: einige Rückwürfe von Zaun, Zelten und Bäumen, dann schnell verklingend */
export function outdoorEcho(rate: number, channel: 0 | 1): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * 0.45));
  const random = seeded(7 + channel);
  for (let i = 0; i < out.length; i++) {
    const s = i / rate;
    if (s > 0.012) out[i] = (random() * 2 - 1) * 0.12 * Math.exp(-s * 13);
  }
  for (const [s, level] of [[0.021, 0.7], [0.037, 0.5], [0.058, 0.42], [0.094, 0.3]] as const)
    out[Math.round((s + random() * 0.006) * rate)]! += level;
  return normalize(out);
}

/** Nachhall in der Halle: harte Wände und niedrige Decke, dichter und länger als im Freien */
export function hallEcho(rate: number, channel: 0 | 1): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * 0.95));
  const random = seeded(17 + channel);
  for (let i = 0; i < out.length; i++) {
    const s = i / rate;
    if (s > 0.006) out[i] = (random() * 2 - 1) * 0.2 * Math.exp(-s * 6.2);
  }
  for (const [s, level] of [[0.008, 0.6], [0.015, 0.55], [0.027, 0.45], [0.043, 0.35], [0.061, 0.3]] as const)
    out[Math.round((s + random() * 0.004) * rate)]! += level;
  return normalize(out);
}

/** Rauschen für die Reifen, langsam an- und abschwellend wie eine unebene Fahrbahn */
export function noiseLoop(rate: number): Float32Array<ArrayBuffer> {
  const n = Math.round(rate * LOOP_SECONDS);
  const out = new Float32Array(n);
  const random = seeded(3);
  const wave = (cycles: number, i: number) => Math.sin((Math.PI * 2 * cycles * i) / n);
  for (let i = 0; i < n; i++) out[i] = (random() * 2 - 1) * (1 + 0.16 * wave(23, i) + 0.12 * wave(37, i) + 0.1 * wave(61, i));
  return normalize(out);
}

/** Auf gleiche mittlere Lautstärke bringen, damit die Pegel oben vergleichbar sind. */
function normalize(out: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  let sum = 0;
  for (const v of out) sum += v * v;
  const scale = 0.25 / Math.sqrt(sum / out.length);
  for (let i = 0; i < out.length; i++) out[i]! *= scale;
  return out;
}

function seeded(seed: number): () => number {
  let a = seed * 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
