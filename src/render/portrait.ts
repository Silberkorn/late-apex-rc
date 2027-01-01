import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Car } from '../sim/car';
import { CARS, type CarId } from '../sim/carSpec';
import { dispose } from './ground';
import { modelOf } from './models';

const WIDTH = 560;
const HEIGHT = 340;

const taken = new Map<CarId, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;

function openStudio() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.75;
  const light = new THREE.DirectionalLight(0xfff4e2, 2.6);
  light.position.set(1.5, 4, 3);
  scene.add(light);
  // Immer derselbe Abstand, damit man sieht, welches Auto größer ist.
  const camera = new THREE.PerspectiveCamera(14.5, WIDTH / HEIGHT, 0.05, 20);
  camera.position.set(0.95, 0.62, 1.05);
  camera.lookAt(0, 0.07, 0);
  return { renderer, scene, camera };
}

/** Bild eines Autos mit durchsichtigem Hintergrund, aus dem Modell gerechnet; neue Autos brauchen keine Bilddatei. */
function portrait(id: CarId): string {
  const { renderer, scene, camera } = (studio ??= openStudio());
  const spec = CARS[id];
  const car = new Car(spec);
  const ground = () => 0;
  car.reset(0, 0, 0, 0, ground);
  // Kurz stehen lassen, damit die Federung einsinkt
  for (let i = 0; i < 60; i++) car.update(1 / 60, { steer: 0, throttle: 0 }, undefined, ground);
  car.steerAngle = 0.25;
  const model = modelOf(spec);
  model.update(car);
  scene.add(model.root);
  renderer.render(scene, camera);
  scene.remove(model.root);
  dispose(model.root);
  return renderer.domElement.toDataURL('image/png');
}

/** Füllt ein Bild, sobald Zeit dafür ist: Das Menü erscheint sofort, die Autos folgen nacheinander. */
export function showPortrait(img: HTMLImageElement, id: CarId): void {
  const done = taken.get(id);
  if (done) {
    img.src = done;
    return;
  }
  setTimeout(() => {
    if (!taken.has(id)) taken.set(id, portrait(id));
    img.src = taken.get(id)!;
  }, 30);
}
