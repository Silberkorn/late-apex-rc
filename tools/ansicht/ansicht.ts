/**
 * Prüfansicht für die Grafik: freie Kamera in einer der Welten, ohne Oberfläche.
 * Aufruf mit `npm run dev`: /tools/ansicht/index.html, dann in der Konsole
 * `await ansicht('halle', [x, Höhe, y], [zielX, Höhe, zielY], fov)`.
 */
import * as THREE from 'three';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/barlow-semi-condensed/latin-700-italic.css';
import { TRACKS } from '../../src/courses/tracks';
import { buildLesson, LESSONS } from '../../src/courses/parking';
import { ParkingWorld } from '../../src/render/parkingWorld';
import { loadPhotos } from '../../src/render/photos';
import { Stage } from '../../src/render/stage';
import { raceWorld } from '../../src/render/raceWorld';
import { makeCone } from '../../src/session/cones';
import { buildCircuit } from '../../src/session/raceSession';
import { Car } from '../../src/sim/car';
import { CARS, type CarId } from '../../src/sim/carSpec';

await loadPhotos();
await document.fonts.load('700 20px "Barlow Semi Condensed"');
await document.fonts.load('italic 700 20px "Barlow Semi Condensed"');
const canvas = document.querySelector('canvas')!;
const stage = new Stage(canvas);
let shown = '';
type P = [number, number, number];

async function ansicht(world: 'strecke' | 'halle' | 'hallenrampen' | 'lehm' | 'sporthalle' | 'hangar' | 'parkplatz', from: P, to: P, fov = 45, car: [number, number, number] = [0, 6, 0], auto?: CarId): Promise<number> {
  const key = world + car.join() + auto;
  if (shown !== key) {
    const course = buildLesson(LESSONS[3]!);
    const track = TRACKS[({ halle: 'hall', hallenrampen: 'carpetOffroad', lehm: 'clay', sporthalle: 'arena', hangar: 'hangar', strecke: 'club', parkplatz: 'club' } as const)[world]];
    const spec = CARS[auto ?? (world === 'parkplatz' ? 'trainer' : track.cars[1]!)];
    const circuit = buildCircuit(track, spec);
    const model = new Car(spec);
    const { land } = circuit;
    model.reset(...car, 0, land ? (x, y) => land.relief.height(x, y) : undefined);
    stage.show(world === 'parkplatz' ? new ParkingWorld(course.cones.map(makeCone), course, 'none') : raceWorld(circuit, 'full'), model, { x: 0, y: -3, height: 2 }, 6);
    shown = key;
  }
  const camera = stage.pilot.camera;
  stage.pilot.update = () => {
    camera.position.set(from[0], from[1], -from[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(new THREE.Vector3(to[0], to[1], -to[2]));
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(() => (stage.render(1 / 60), r(0))));
  return stage.info();
}
Object.assign(window, { ansicht });
