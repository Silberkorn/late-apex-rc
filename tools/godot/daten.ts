import { COUNT_INTERVAL, type CornerResult, type Tip } from '../../src/coach/braking';
import type { CornerScore, Verdict } from '../../src/coach/unwind';
import { CHARACTER, coastLoop, doppler, flutterLoop, hallEcho, hearing, noiseLoop, outdoorEcho, pullLoop, rattleLoop, soundLevels } from '../../src/coach/engineSound';
import { voiceKey } from '../../src/coach/voice';
import { approach, clamp, smoothstep, wrapAngle, type Vec2 } from '../../src/core/math';
import type { Path } from '../../src/core/path';
import { Store } from '../../src/core/storage';
import { freeCars, type FreePlace } from '../../src/courses/garage';
import { buildLesson, LESSONS, LOOP_IDS, LOOPS, loopCones, loopPath } from '../../src/courses/parking';
import { lapKey, TRACK_IDS, TRACKS, type TrackId } from '../../src/courses/tracks';
import type { Track } from '../../src/courses/track';
import { LANGUAGE_IDS, LANGUAGES, setLanguage } from '../../src/i18n';
import { applyCalibration, CalibrationWizard } from '../../src/input/calibration';
import { applySteering, applyTrigger, stepEpa, undoSteering } from '../../src/input/epa';
import { applyExpo, stepExpo, undoExpo } from '../../src/input/expo';
import { BrakeSession, brakeDriver } from '../../src/session/brakeSession';
import { FreeDrive } from '../../src/session/freeDrive';
import { LoopSession } from '../../src/session/loopSession';
import { ParkingSession } from '../../src/session/parkingSession';
import { buildCircuit, RaceSession, summarize, type RaceOptions } from '../../src/session/raceSession';
import { idealSteer, raceDriver } from '../../src/sim/autopilot';
import { Barriers } from '../../src/sim/barriers';
import { ASPHALT, Car, CARPET, CLAY, CLAY_GRASS, GRASS, type DriverInput, type Ground } from '../../src/sim/car';
import { CARS, dragForce, liftForce, motorForce, tipLimit, type CarId } from '../../src/sim/carSpec';
import { number } from '../../src/ui/dom';
import { spokenTexts } from '../../src/ui/spoken';
import { lapTime, parkingAdvice, tipText } from '../../src/ui/texts';

/** Bild der App: Mit diesem Schritt rechnen alle Fahrten. */
const BILD = 1 / 60;
/** Jedes sechste Bild wird festgehalten, zehnmal in der Sekunde. */
const JEDES = 6;
const CAR_IDS = Object.keys(CARS) as CarId[];

/** Neun Stellen: weit genauer als jede erlaubte Abweichung. Unendlich wird zu `null`. */
const r = (v: number): number | null => (Number.isFinite(v) ? Number(v.toFixed(9)) + 0 : null);
const reihe = (v: ArrayLike<number>) => Array.from(v, r);
const stelle = ({ x, y }: Vec2) => [r(x), r(y)];
/** Die Eingaben werden vor dem Fahren gerundet. So bekommt Godot genau dieselben. */
const hand = (i: DriverInput): DriverInput => ({ steer: Number(i.steer.toFixed(4)) + 0, throttle: Number(i.throttle.toFixed(4)) + 0 });

/** Rundet alle Zahlen; statt ganzer Kurven steht nur ihr Name da. Fehlende Angaben fallen weg. */
function schlicht(v: unknown): unknown {
  if (typeof v === 'number') return r(v);
  if (Array.isArray(v)) return v.map(schlicht);
  if (v && typeof v === 'object') {
    if ('sApex' in v && 'id' in v) return v.id;
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, schlicht(x)]));
  }
  return v;
}

const weg = (p: Path) => ({ length: r(p.length), closed: p.closed, step: r(p.step), points: p.points.map((q) => [r(q.x), r(q.y), r(q.s), r(q.heading), r(q.curvature)]) });

const SPALTEN = ['bild', 'x', 'y', 'heading', 'vx', 'vy', 'yawRate', 'steerAngle', 'z', 'pitch', 'roll', 'airborne', 'rolledOver'];
const lage = (bild: number, c: Car) => [bild, r(c.x), r(c.y), r(c.heading), r(c.vx), r(c.vy), r(c.yawRate), r(c.steerAngle), r(c.z), r(c.pitch), r(c.roll), Number(c.airborne), Number(c.rolledOver)];

interface Fahrt {
  sekunden: number;
  /** Eingabe im Bild `n` */
  fahrer: (n: number) => DriverInput;
  /** Ein Schritt; Rückgabe: Ereignisse */
  schritt: (e: DriverInput, n: number) => readonly unknown[];
  zusatz?: () => (number | null)[];
  ende?: () => boolean;
}

/** Eingaben je Bild, Lage des Autos zehnmal in der Sekunde und alle Ereignisse mit ihrem Bild */
function aufnehmen(car: Car, { sekunden, fahrer, schritt, zusatz, ende }: Fahrt) {
  const eingaben: number[][] = [];
  const lagen: unknown[][] = [[...lage(0, car), ...(zusatz?.() ?? [])]];
  const ereignisse: unknown[] = [];
  for (let n = 1; n <= sekunden * 60 && !ende?.(); n++) {
    const e = hand(fahrer(n));
    eingaben.push([e.steer, e.throttle]);
    for (const x of schritt(e, n)) ereignisse.push([n, schlicht(x)]);
    if (n % JEDES === 0) lagen.push([...lage(n, car), ...(zusatz?.() ?? [])]);
  }
  return { eingaben, lagen, ereignisse };
}

/** So viel wird das Auto zur Probe verschoben, m: mehr als jeder Rundungsunterschied zwischen zwei Rechnern. */
const STOSS = 1e-12;
/**
 * Sprünge und Stöße verstärken winzige Unterschiede, bis es eine andere Fahrt ist. Fährt dieselben Eingaben
 * mit minimal verschobenem Auto noch einmal und liefert das letzte Bild, bis zu dem beide übereinstimmen.
 * Nur so weit darf man vergleichen.
 */
function verlaesslich(lagen: unknown[][], eingaben: number[][], car: Car, schritt: Fahrt['schritt']): number {
  for (let n = 1; n <= eingaben.length; n++) {
    if (n === 30) car.x += STOSS;
    const [steer, throttle] = eingaben[n - 1]!;
    schritt({ steer: steer!, throttle: throttle! }, n);
    const soll = n % JEDES ? null : lagen[n / JEDES]!;
    if (soll && Math.hypot(car.x - (soll[1] as number), car.y - (soll[2] as number)) > 1e-5) return Math.max(0, n - 60);
  }
  return eingaben.length;
}

// ---------------------------------------------------------------- Rechnen

const mathe = () => {
  const winkel = [-9.5, -4, -3.2, -1, 0, 0.5, 3.1, 3.2, 7, 100];
  return {
    wrapAngle: winkel.map((a) => [a, r(wrapAngle(a))]),
    smoothstep: [[0, 1, -1], [0, 1, 0.3], [0, 1, 2], [0.11, 0.32, 0.2], [4, 60, 31]].map(([a, b, v]) => [a, b, v, r(smoothstep(a!, b!, v!))]),
    approach: [[0, 1, 0.3], [1, 0, 0.3], [0, 0.1, 0.3], [-1, 1, 5]].map(([a, b, m]) => [a, b, m, r(approach(a!, b!, m!))]),
    round: [-2.5, -1.5, -0.5, -0.2, 0, 0.5, 1.5, 2.4999, 2.5].map((v) => [v, Math.round(v) + 0]),
  };
};

// ------------------------------------------------- C1: Strecken und Autos

const autos = () => {
  const proben = [[0, 1], [0, 0.3], [3, 1], [3, 0.4], [6, 1], [9, 1], [-1, 0.5]];
  return {
    specs: CARS,
    abgeleitet: Object.fromEntries(CAR_IDS.map((id) => [id, { tipLimit: r(tipLimit(CARS[id])), liftForce: r(liftForce(CARS[id])), motorForce: proben.map(([v, g]) => [v, g, r(motorForce(CARS[id], v!, g!))]) }])),
    dragForce: [-5, -0.1, 0, 0.1, 2, 9].map((v) => [v, r(dragForce(v))]),
    lapKeys: Object.fromEntries(TRACK_IDS.flatMap((t) => TRACKS[t].cars.map((c) => [`${t} ${c}`, lapKey(t, c)]))),
    freeCars: Object.fromEntries((['lot', ...TRACK_IDS] as FreePlace[]).map((p) => [p, freeCars(p)])),
  };
};

/** Strecke samt Ideallinie; Tempo und Kurven hängen vom Auto ab. */
const strecke = (id: TrackId) => () => {
  const track: Track = TRACKS[id];
  const erste = buildCircuit(track, CARS[track.cars[0]]);
  return {
    center: weg(erste.center),
    centerCorners: schlicht(erste.center.corners()),
    room: { left: reihe(erste.room.left), right: reihe(erste.room.right) },
    line: weg(erste.line),
    bridge: schlicht(erste.bridge),
    autos: Object.fromEntries(track.cars.map((c) => {
      const { profile, corners } = buildCircuit(track, CARS[c]);
      // Mit begrenztem Gas und begrenzter Bremse rücken die Bremspunkte.
      const sanft = buildCircuit(track, CARS[c], { gas: 0.6, brake: 0.5 });
      const ganz = (k: (typeof corners)[number]) => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, typeof v === 'number' ? r(v) : v]));
      return [c, { target: reihe(profile.target), brakeLimit: reihe(profile.brakeLimit), lapTime: r(profile.lapTime), corners: corners.map(ganz), sanft: { lapTime: r(sanft.profile.lapTime), corners: sanft.corners.map(ganz) } }];
    })),
  };
};

const parkplatz = () => ({
  lessons: LESSONS.map((l) => {
    const b = buildLesson(l);
    return { id: l.id, path: weg(b.path), corners: schlicht(b.path.corners()), cones: b.cones.map(stelle), finish: b.finish.map(stelle) };
  }),
  loops: Object.fromEntries(LOOP_IDS.map((id) => [id, { links: weg(loopPath(LOOPS[id])), rechts: weg(loopPath(LOOPS[id], -1)), cones: loopCones(LOOPS[id]).map(stelle) }])),
});

// ------------------------------------------------------- C2: Auto, Gelände

/** Gedachte Böden als Formel. Dieselben stehen in godot/tests/boeden.gd. */
const BOEDEN: Record<string, Ground> = {
  huegel: (x, y) => 0.12 * Math.sin(x * 1.3) * Math.cos(y * 0.7),
  sprung: (x) => (x < 4 ? 0 : x < 5 ? (x - 4) * 0.22 : x < 5.4 ? 0.22 : x < 6.4 ? (6.4 - x) * 0.22 : 0),
  kissen: (x) => (x > 4 && x < 4.6 ? 0.03 : 0),
  hang: (_x, y) => Math.max(0, y) * 0.45,
};
/** Gas, Kurven beider Richtungen, Vollbremsung, Stillstand, Rückwärtsgang */
const PROGRAMM = (n: number): DriverInput => {
  const t = n / 60;
  if (t < 1.5) return { steer: 0, throttle: 0.5 };
  if (t < 6) return { steer: 0.55 * Math.sin((t - 1.5) * 1.9), throttle: 0.45 + 0.3 * Math.sin(t * 2.3) };
  if (t < 7.5) return { steer: 0.1, throttle: -0.8 };
  if (t < 8.2) return { steer: 0, throttle: 0 };
  if (t < 10) return { steer: -0.4, throttle: -0.6 };
  return { steer: 0.9, throttle: 1 };
};
const GERADEAUS = (n: number): DriverInput => ({ steer: 0.02, throttle: n < 50 ? 0.9 : n < 130 ? 0.6 : -0.3 });

const auto = () => {
  const boeden = { ASPHALT, GRASS, CARPET, CLAY, CLAY_GRASS };
  const fahre = (id: CarId, surface: keyof typeof boeden, boden: string | null, programm: (n: number) => DriverInput, sekunden: number, speed = 0) => {
    const car = new Car(CARS[id]);
    const ground = boden === null ? undefined : BOEDEN[boden];
    car.reset(0, 0, 0, speed, ground);
    const landungen: unknown[] = [];
    const a = aufnehmen(car, { sekunden, fahrer: programm, schritt: (e, n) => {
      car.update(BILD, e, boeden[surface], ground);
      const hart = car.takeLanding();
      if (hart) landungen.push([n, r(hart)]);
      return [];
    } });
    return { auto: id, belag: surface, boden, tempo: speed, eingaben: a.eingaben, lagen: a.lagen, landungen };
  };
  const wagen = CAR_IDS.filter((id) => !('sway' in CARS[id]));
  const schwankend = CAR_IDS.filter((id) => 'sway' in CARS[id]);
  return {
    spalten: SPALTEN,
    flaechen: boeden,
    fahrten: [
      ...CAR_IDS.map((id) => fahre(id, 'ASPHALT', null, PROGRAMM, 12)),
      ...(['GRASS', 'CARPET', 'CLAY', 'CLAY_GRASS'] as const).map((s) => fahre(wagen[1]!, s, null, PROGRAMM, 12)),
      ...Object.keys(BOEDEN).flatMap((b) => [...wagen.slice(-2), ...schwankend].map((id) => fahre(id, 'CLAY', b, b === 'sprung' || b === 'kissen' ? GERADEAUS : PROGRAMM, b === 'sprung' || b === 'kissen' ? 4 : 10, b === 'sprung' ? 3 : 0))),
    ],
  };
};

const banden = () => {
  const linien: Vec2[][] = [[{ x: -2, y: -2 }, { x: 8, y: -2 }, { x: 8, y: 3 }, { x: -2, y: 3 }, { x: -2, y: -2 }], [{ x: 3, y: 0.4 }, { x: 5, y: 0.9 }]];
  const b = new Barriers(linien);
  const car = new Car(CARS.stock);
  car.reset(0, 0, 0);
  const stoesse: unknown[] = [];
  const a = aufnehmen(car, { sekunden: 15, fahrer: (n) => ({ steer: 0.5 * Math.sin(n / 37), throttle: n % 240 < 180 ? 0.45 : -0.5 }), schritt: (e, n) => {
    const hart = b.drive(car, BILD, e, CARPET);
    if (hart > 0.05) stoesse.push([n, r(hart)]);
    return [];
  } });
  const frei = [];
  for (let k = 0; k < 24; k++) frei.push([k, r(b.clearance({ x: 1, y: 0 }, (k * Math.PI) / 12, 12))]);
  return { linien: linien.map((l) => l.map(stelle)), auto: 'stock', belag: 'CARPET', clearance: { von: [1, 0], max: 12, werte: frei }, eingaben: a.eingaben, lagen: a.lagen, stoesse };
};

const gelaende = (id: TrackId) => () => {
  const track: Track = TRACKS[id];
  const { land, line } = buildCircuit(track, CARS[track.cars[0]]);
  const { relief, boards } = land!;
  const proben = [];
  for (let y = relief.minY + 0.23; y < relief.minY + relief.ny * relief.cell; y += 0.7)
    for (let x = relief.minX + 0.31; x < relief.minX + relief.nx * relief.cell; x += 0.7)
      proben.push([r(x), r(y), r(relief.height(x, y)), r(relief.height(x, y, true)), r(relief.edgeAt({ x, y })), Number(relief.onBank({ x, y }))]);
  return {
    minX: r(relief.minX), minY: r(relief.minY), nx: relief.nx, ny: relief.ny, bridge: schlicht(relief.bridge),
    spalten: ['x', 'y', 'height', 'heightDeck', 'edgeAt', 'onBank'], proben,
    laneHeight: relief.center.points.map((p) => r(relief.laneHeight(p.s))),
    rails: relief.rails().map((l) => l.map(stelle)), bankBoards: relief.bankBoards().map((l) => l.map(stelle)),
    boardsClearance: line.points.filter((_, i) => i % 25 === 0).map((p) => r(boards.clearance(p, p.heading + Math.PI / 2, 5))),
  };
};

// --------------------------------------------------------- C3: Rennstrecke

/** Zu schnell und mit zitternder Hand: fliegt ab, stößt an, kippt um. */
const schlecht = (gut: DriverInput, n: number): DriverInput => ({ steer: clamp(gut.steer + 0.35 * Math.sin(n / 23) + 0.2 * Math.sin(n / 7), -1, 1), throttle: clamp(gut.throttle * 1.3 + 0.12, -1, 1) });

const rennen = (id: TrackId, c: CarId, art: 'sauber' | 'wild' | 'helfer' | 'kurve') => () => {
  const circuit = buildCircuit(TRACKS[id], CARS[c]);
  const options: RaceOptions = art === 'kurve' ? { corner: 1 } : {};
  const s = new RaceSession(circuit, CARS[c], options);
  const gut = () => raceDriver(s.car, circuit.line, circuit.profile, s.s);
  /** In diesen Bildern wird der Streckenposten gerufen, egal was das Auto macht. */
  const rufe = art === 'helfer' ? [300, 700, 720, 1500] : [];
  const schritt = (x: RaceSession) => (e: DriverInput, n: number) => [...(rufe.includes(n) ? x.marshal() : []), ...x.update(BILD, e)];
  const kurven: [number, CornerResult][] = [];
  const a = aufnehmen(s.car, {
    sekunden: art === 'sauber' ? 60 : 45,
    fahrer: (n) => (s.state === 'ready' ? { steer: 0, throttle: 1 } : art === 'wild' ? schlecht(gut(), n) : gut()),
    schritt: (e, n) => {
      const events = schritt(s)(e, n);
      for (const x of events) if (x.type === 'corner') kurven.push([n, x.result]);
      return events;
    },
    zusatz: () => [r(s.s), Number(s.onTrack), r(s.guide), r(s.lapTime), Number(s.crashed)],
    ende: () => s.state === 'finished',
  });
  const probe = new RaceSession(circuit, CARS[c], options);
  const sicherBis = verlaesslich(a.lagen, a.eingaben, probe.car, schritt(probe));
  /** Die Auswertung nutzt nur Kurven aus dem vergleichbaren Teil der Fahrt. */
  const sicher = kurven.filter(([n]) => n <= sicherBis).map(([, x]) => x);
  return { strecke: id, auto: c, options, rufe, sicherBis, spalten: [...SPALTEN, 's', 'onTrack', 'guide', 'lapTime', 'crashed'], ...a, summaryAus: sicher.length, summary: schlicht(summarize(sicher)) };
};

const frei = (id: TrackId, c: CarId) => () => {
  const circuit = buildCircuit(TRACKS[id], CARS[c]);
  const f = new FreeDrive(circuit, CARS[c]);
  let s = 0;
  const rufe = [500, 900, 1300];
  const schritt = (x: FreeDrive) => (e: DriverInput, n: number) => {
    const ruf = rufe.includes(n) || x.crashed;
    if (ruf) x.marshal();
    x.update(BILD, e);
    return ruf ? [{ type: 'marshal' }] : [];
  };
  const a = aufnehmen(f.car, {
    sekunden: 40,
    fahrer: (n) => {
      s = circuit.line.project(f.car, s, 5).s;
      return schlecht(raceDriver(f.car, circuit.line, circuit.profile, s), n);
    },
    schritt: schritt(f),
    zusatz: () => [Number(f.onTrack), Number(f.crashed)],
  });
  const probe = new FreeDrive(circuit, CARS[c]);
  return { strecke: id, auto: c, rufe, rufNachUnfall: true, sicherBis: verlaesslich(a.lagen, a.eingaben, probe.car, schritt(probe)), spalten: [...SPALTEN, 'onTrack', 'crashed'], ...a };
};

// --------------------------------------------------------- C4: Parkplatz

/** Lenkt mit Verspätung: So entstehen die Hinweise zum Zurücklenken. */
const verzoegert = (bilder: number) => {
  const warten: number[] = [];
  return (steer: number) => {
    warten.push(steer);
    return warten.length > bilder ? warten.shift()! : 0;
  };
};

const uebungen = () => ({
  COUNT_INTERVAL,
  lessons: LESSONS.flatMap((l) => [0, 14, 30].map((bilder) => {
    const s = new ParkingSession(buildLesson(l), 'full');
    const spaet = verzoegert(bilder);
    const a = aufnehmen(s.car, {
      sekunden: 90,
      fahrer: () => (s.state === 'ready' ? { steer: 0, throttle: 1 } : { steer: spaet(idealSteer(s.car, s.course.path, s.s)), throttle: 0.28 }),
      schritt: (e) => s.update(BILD, e),
      zusatz: () => [r(s.s), r(s.guide)],
      ende: () => s.state === 'finished',
    });
    return { id: l.id, help: 'full', verzoegerung: bilder, spalten: [...SPALTEN, 's', 'guide'], ...a, umgefallen: s.cones.map((k, i) => (k.hit ? i : -1)).filter((i) => i >= 0) };
  })),
  loops: LOOP_IDS.flatMap((id) => [0, 25].map((bilder) => {
    const s = new LoopSession(id, CARS.trainer, 'some');
    const spaet = verzoegert(bilder);
    const rufe = bilder ? [900] : [];
    /** Zwischendurch voll einlenken, bis das Auto andersherum fährt */
    const wenden = (n: number) => bilder > 0 && n > 2400 && n < 2400 + 75;
    const a = aufnehmen(s.car, {
      sekunden: 75,
      fahrer: (n) => ({ steer: s.state === 'ready' ? 0 : wenden(n) ? 1 : spaet(idealSteer(s.car, s.path, s.s)), throttle: s.state === 'ready' ? 1 : 0.5 }),
      schritt: (e, n) => {
        if (rufe.includes(n)) s.marshal();
        return s.update(BILD, e);
      },
      zusatz: () => [r(s.s), s.dir, s.laps],
    });
    return { id, auto: 'trainer', help: 'some', verzoegerung: bilder, rufe, spalten: [...SPALTEN, 's', 'dir', 'laps'], ...a };
  })),
  bremsen: CAR_IDS.flatMap((id) => [{ gas: 1, brake: 1 }, { gas: 0.6, brake: 0.5 }].map((pedals) => {
    const s = new BrakeSession(CARS[id], pedals);
    let versuch = 0;
    let vorher = s.state;
    const a = aufnehmen(s.car, {
      sekunden: 60,
      // Jeder Versuch anders: genau, zu früh, zu spät, zu langsam, genau
      fahrer: () => {
        if (vorher === 'stopped' && s.state === 'ready') versuch++;
        vorher = s.state;
        const gut = brakeDriver(s);
        const grenze = gut.throttle > 0 ? gut.throttle * pedals.gas : gut.throttle * pedals.brake;
        if (s.state !== 'driving') return { steer: 0, throttle: grenze };
        if (versuch === 1) return { steer: 0, throttle: s.car.x < s.plan.line - 1.5 ? pedals.gas : -pedals.brake };
        if (versuch === 2) return { steer: 0, throttle: s.car.x < s.plan.box ? pedals.gas : -pedals.brake };
        if (versuch === 3) return { steer: 0, throttle: s.car.x < s.plan.line ? 0.4 * pedals.gas : -pedals.brake };
        return { steer: 0, throttle: grenze };
      },
      schritt: (e) => s.update(BILD, e),
      ende: () => s.state === 'finished',
    });
    return { auto: id, pedals, plan: schlicht(s.plan), eingaben: a.eingaben, ereignisse: a.ereignisse, stars: s.stars, advice: s.advice };
  })),
});

// ------------------------------------------------- C5: Eingabe, Speicher

const eingabe = () => {
  const stufen = [-1, -0.7, -0.31, 0, 0.05, 0.5, 1];
  const expos = [0, 0.25, 0.8];
  const epa = { left: 0.6, right: 0.85, gas: 0.7, brake: 0.45 };
  const c = { steer: { axis: 2, left: 0.82, center: 0.05, right: -0.9 }, throttle: { axis: 0, brake: 0.3, center: -0.02, full: -0.95 } };
  const achsen = [[0, 0, 0], [-0.95, 0, 0.82], [0.3, 0, -0.9], [-0.05, 0.5, 0.06], [-0.5, 0, 0.4], [1, 0, 1], []];
  // Erst ruhig, dann links, rechts, Vollgas, Bremse; dazwischen zurück zur Mitte
  const folge: [number[], number][] = [[[0.05, 0, 0.01, -0.02], 60], [[0.05, 0, 0.8, -0.02], 50], [[0.05, 0, 0.01, -0.02], 20], [[0.05, 0, -0.85, -0.02], 50], [[0.05, 0, 0.01, -0.02], 330], [[0.05, 0, 0.01, 0.9], 50], [[0.05, 0, 0.01, -0.02], 20], [[0.05, 0, 0.01, -0.35], 50]];
  const w = new CalibrationWizard();
  const verlauf: unknown[] = [];
  let bild = 0;
  for (const [axes, bilder] of folge) for (let i = 0; i < bilder; i++) {
    const [vorher, still] = [w.step, w.throttleSilent];
    w.feed(axes, BILD);
    bild++;
    if (w.step !== vorher) verlauf.push([bild, w.step]);
    if (w.throttleSilent !== still) verlauf.push([bild, w.throttleSilent ? 'still' : 'nicht mehr still']);
  }
  return {
    applyExpo: expos.flatMap((e) => stufen.map((v) => [v, e, r(applyExpo(v, e))])),
    undoExpo: expos.flatMap((e) => stufen.map((v) => [v, e, r(undoExpo(v, e))])),
    stepExpo: [[0, -1], [0, 1], [0.35, 1], [0.8, 1], [0.15, -1]].map(([v, d]) => [v, d, stepExpo(v!, d as 1 | -1)]),
    stepEpa: [[1, 1], [1, -1], [0.3, -1], [0.55, 1]].map(([v, d]) => [v, d, stepEpa(v!, d as 1 | -1)]),
    epa,
    applySteering: expos.flatMap((e) => stufen.map((v) => [v, e, r(applySteering(v, e, epa))])),
    undoSteering: expos.flatMap((e) => stufen.map((v) => [v, e, r(undoSteering(v, e, epa))])),
    applyTrigger: stufen.map((v) => [v, r(applyTrigger(v, epa))]),
    calibration: c,
    applyCalibration: achsen.map((a) => [a, schlicht(applyCalibration(a, c))]),
    einrichten: { folge, verlauf, result: w.result },
  };
};

/** Ein Spielstand mit zwei Fahrern, wie ihn die App im Browserspeicher ablegt. Alle Angaben sind erfunden. */
const spielstand = () => {
  const m = new Map<string, string>();
  const s = new Store({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) });
  const pad = 'Beispielsender (Vendor: 0000 Product: 0000)';
  s.renameProfile('Anna');
  s.update((d) => {
    d.settings.language = 'de';
    d.calibrations[pad] = { steer: { axis: 0, left: -1, center: 0, right: 1 }, throttle: { axis: 1, brake: 1, center: 0, full: -1 } };
  });
  s.saveSetup(pad, null, { expo: 0.2, epa: { left: 1, right: 0.9, gas: 0.7, brake: 0.5 } });
  s.saveSetup(pad, 'club', { expo: 0.35, epa: { left: 0.8, right: 0.8, gas: 1, brake: 1 } });
  s.recordStars('rechts', 'full', 3);
  s.recordStars('slalom', 'some', 2);
  s.recordLap(lapKey('club', 'stock'), 15.42);
  s.recordLap(lapKey('clay', TRACKS.clay.cars[0]), 31.07);
  s.addProfile('en');
  s.renameProfile('Ben');
  s.recordStars('links', 'none', 1);
  return { speicher: Object.fromEntries([...m].map(([k, v]) => [k, JSON.parse(v)])), starsOf: { 1: s.starsOf('1'), 2: s.starsOf('2') } };
};

// ------------------------------------------------------------- C6: Texte

/** Namen der vorhandenen Aufnahmen; geladen werden sie hier nicht. */
const AUFNAHMEN = Object.keys(import.meta.glob('../../src/assets/voice/*/*.mp3'));

/** Sätze, die sich aus Ergebnissen zusammensetzen */
const saetze = () => {
  const score = (verdict: Verdict) => ({ verdict }) as CornerScore;
  const park = (verdicts: Verdict[], conesHit: number, lost: boolean, throughGate: boolean) => ({ stars: 1 as const, scores: verdicts.map(score), conesHit, lost, throughGate });
  const fahrten = [park(['clean'], 0, false, true), park(['clean', 'ok'], 0, false, true), park(['ok', 'late', 'missed'], 2, false, true), park(['snapped', 'short'], 0, true, false), park(['clean'], 0, true, true), park(['clean'], 1, false, true), park(['clean'], 3, false, true), park(['ok'], 0, false, false), park([], 0, false, true)];
  const tips = Object.keys(LANGUAGES.de.messages.race.tips) as Tip[];
  return {
    number: [[0, 1], [0.25, 1], [-0.04, 1], [1234.5, 1], [12345.678, 2], [7.005, 2], [3, 0]].map(([v, d]) => [v, d, number(v!, d)]),
    lapTime: [0, 9.999, 15.42, 61.3].map((v) => [v, lapTime(v)]),
    tipText: tips.flatMap((tip) => [1.26, -2.04, undefined].map((brakeDelta) => [{ tip, brakeDelta, apexMiss: 0.34 }, tipText({ tip, brakeDelta, apexMiss: 0.34 })])),
    parkingAdvice: fahrten.map((f) => [f, parkingAdvice(f)]),
  };
};

/** Alle Texte mit ihrem Pfad. Für Texte mit Werten steht das Ergebnis für Beispielwerte da. */
const texte = () => {
  const ergebnis: Record<string, unknown> = {};
  for (const id of LANGUAGE_IDS) {
    const flach: Record<string, unknown> = {};
    const gehe = (v: unknown, pfad: string) => {
      if (typeof v === 'string') flach[pfad] = v;
      else if (typeof v === 'function') flach[pfad] = { werte: v.length, beispiele: [[1, 2, 3], [2, 1, 5]].map((w) => [w.slice(0, v.length), (v as (...a: unknown[]) => unknown)(...w)]), beispielText: (v as (...a: unknown[]) => unknown)('A', 'B', 'C') };
      else for (const [k, x] of Object.entries(v as object)) gehe(x, pfad ? `${pfad}.${k}` : k);
    };
    gehe(LANGUAGES[id].messages, '');
    setLanguage(id);
    ergebnis[id] = { locale: LANGUAGES[id].locale, aufnahmen: AUFNAHMEN.filter((p) => p.includes(`/voice/${id}/`)).map((p) => p.slice(p.lastIndexOf('/') + 1, -4)), saetze: saetze(), texte: flach, ansagen: spokenTexts(id).map((x) => [x, voiceKey(x)]) };
  }
  setLanguage('de');
  return ergebnis;
};

// -------------------------------------------------------- C7: Motorklang

const klang = () => {
  const rate = 48000;
  /** Jeder 97. Wert genügt: Ein Fehler in der Reihenfolge der Zufallszahlen verschiebt alles danach. */
  const kurz = (a: Float32Array) => ({ laenge: a.length, schritt: 97, werte: reihe(a.filter((_, i) => i % 97 === 0)) });
  const basis = { gearRatio: 8, wheelRadius: 0.032, onGrass: false };
  const faelle = [
    { ...basis, vx: 0, motorLoad: 0, slide: 0 }, { ...basis, vx: 4, motorLoad: 0.6, slide: 0 }, { ...basis, vx: 11, motorLoad: 1, slide: 0.4 }, { ...basis, vx: 7, motorLoad: -1, slide: 1 },
    { ...basis, vx: 3, motorLoad: 0.5, slide: 0.5, onGrass: true }, { ...basis, vx: 5, motorLoad: 0.2, slide: 0, airborne: true }, { ...basis, vx: -1, motorLoad: 0.5, slide: 0 },
  ];
  const ear = { x: 20, y: -4.5, height: 3.4, right: { x: 1, y: 0 } };
  return {
    rate, CHARACTER,
    soundLevels: faelle.map((f) => [f, schlicht(soundLevels(f))]),
    ear, hearing: [[20, 2], [37, 20], [3, 12], [20, -4.5]].map(([x, y]) => [x, y, schlicht(hearing(ear, { x: x!, y: y! }))]),
    doppler: [[10, 10.1, BILD], [10, 9.9, BILD], [10, 20, BILD], [5, 5, 0]].map(([a, b, d]) => [a, b, d, r(doppler(a!, b!, d!))]),
    schleifen: {
      coastLoop: kurz(coastLoop(rate)), pullLoop: kurz(pullLoop(rate)), flutterLoop: kurz(flutterLoop(rate)), rattleLoop: kurz(rattleLoop(rate)), noiseLoop: kurz(noiseLoop(rate)),
      outdoorEcho0: kurz(outdoorEcho(rate, 0)), outdoorEcho1: kurz(outdoorEcho(rate, 1)), hallEcho0: kurz(hallEcho(rate, 0)), hallEcho1: kurz(hallEcho(rate, 1)),
    },
  };
};

/** Dateiname ohne Endung und wie sein Inhalt entsteht */
export function daten(): Record<string, () => unknown> {
  const alle: Record<string, () => unknown> = { mathe, autos, parkplatz, auto, banden, uebungen, eingabe, spielstand, texte, klang };
  for (const t of TRACK_IDS) {
    const track: Track = TRACKS[t];
    alle[`strecke-${t}`] = strecke(t);
    if (track.terrain) alle[`gelaende-${t}`] = gelaende(t);
    for (const c of track.cars) {
      alle[`rennen-${t}-${c}`] = rennen(t, c, 'sauber');
      alle[`wild-${t}-${c}`] = rennen(t, c, 'wild');
    }
    alle[`helfer-${t}`] = rennen(t, track.cars[0], 'helfer');
    alle[`kurve-${t}`] = rennen(t, track.cars[0], 'kurve');
    alle[`frei-${t}`] = frei(t, track.cars.at(-1)!);
  }
  return alle;
}
