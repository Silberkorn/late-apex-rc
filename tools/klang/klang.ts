/**
 * Klangprobe: rechnet eine vorgemachte Runde als WAV, gehört vom Fahrerstand.
 * Aufruf mit `npm run dev`: /tools/klang/index.html, dann `await klang('club')`
 * oder `await klang('trainer')` für den Parkplatz. Liefert Messwerte und die Datei als Base64.
 */
import { EngineAudio } from '../../src/coach/engineAudio';
import type { Ear } from '../../src/coach/engineSound';
import { CLUB_TRACK } from '../../src/courses/clubTrack';
import { buildLesson, LESSONS } from '../../src/courses/parking';
import { ParkingSession } from '../../src/session/parkingSession';
import { buildCircuit, RaceSession } from '../../src/session/raceSession';
import { idealSteer, raceDriver } from '../../src/sim/autopilot';
import type { Car } from '../../src/sim/car';
import { CARS, type CarId } from '../../src/sim/carSpec';

const FRAME = 1 / 60;
const PARKING_STAND = { x: 0, y: -3.2, height: 2.3 };

function* race(id: CarId): Generator<{ car: Car; onGrass: boolean }> {
  const circuit = buildCircuit(CLUB_TRACK, CARS[id]);
  const session = new RaceSession(circuit, CARS[id]);
  for (;;) {
    const input = raceDriver(session.car, circuit.line, circuit.profile, session.s);
    session.update(FRAME, session.state === 'ready' ? { ...input, throttle: 1 } : input);
    yield { car: session.car, onGrass: !session.onTrack };
  }
}

function* parking(): Generator<{ car: Car; onGrass: boolean }> {
  const session = new ParkingSession(buildLesson(LESSONS[3]!), 'none');
  for (;;) {
    session.update(FRAME, { steer: idealSteer(session.car, session.course.path, session.s), throttle: 1 });
    yield { car: session.car, onGrass: false };
  }
}

async function klang(id: CarId, seconds = 24) {
  const ctx = new OfflineAudioContext(2, 48000 * seconds, 48000);
  const began = performance.now();
  const engine = new EngineAudio(ctx, ctx.destination);
  const setup = performance.now() - began;
  const stand = id === 'trainer' ? PARKING_STAND : CLUB_TRACK.stand;
  const run = id === 'trainer' ? parking() : race(id);
  const rows: number[][] = [];
  for (let t = 0; t < seconds; t += FRAME) {
    const { car, onGrass } = run.next().value!;
    const away = Math.hypot(car.x - stand.x, car.y - stand.y) || 1;
    const ear: Ear = { ...stand, right: { x: (car.y - stand.y) / away, y: -(car.x - stand.x) / away } };
    engine.update({ x: car.x, y: car.y, vx: car.vx, motorLoad: car.motorLoad, slide: car.slide, onGrass, gearRatio: car.spec.gearRatio, wheelRadius: car.spec.wheelRadius }, ear, false, t);
    if (Math.round(t / FRAME) % 30 === 0) rows.push([t, car.vx, car.motorLoad, car.slide, away].map((v) => Math.round(v * 100) / 100));
  }
  const buffer = await ctx.startRendering();
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const pcm = new Int16Array(left.length * 2);
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    peak = Math.max(peak, Math.abs(left[i]!), Math.abs(right[i]!));
    pcm[i * 2] = left[i]! * 32767;
    pcm[i * 2 + 1] = right[i]! * 32767;
  }
  let binary = '';
  const bytes = new Uint8Array(pcm.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { peak, setup, rows, pcm: btoa(binary) };
}

Object.assign(window, { klang });
