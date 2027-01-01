import * as THREE from 'three';
import { TRACK_IDS, TRACKS } from '../../src/courses/tracks';
import { modelOf } from '../../src/render/models';
import { ParkingWorld } from '../../src/render/parkingWorld';
import { ConeModels } from '../../src/render/props';
import { raceWorld } from '../../src/render/raceWorld';
import { makeCone } from '../../src/session/cones';
import { buildCircuit } from '../../src/session/raceSession';
import { Car } from '../../src/sim/car';
import { CARS, type CarSpec } from '../../src/sim/carSpec';

type Node = THREE.Object3D;

// Die beweglichen Teile sind privat. Nur hier beim Export in das Modell greifen.
type Parts = {
  body: Node;
  frontWheels: Node[];
  spinning: Node[];
  brakeLight: THREE.Material;
} | {
  car: Node;
  body: Node;
  shade: Node;
  wheels: { hub: Node; spin: Node; front: boolean }[];
} | {
  car: Node;
  frame: Node;
  shade: Node;
  rearAxle: Node;
  arms: { arm: Node; steer: Node }[];
  spins: Node[];
  struts: { mesh: Node; wheel: number; top: THREE.Vector3; foot: THREE.Vector3 }[];
};

function auto(spec: CarSpec) {
  const model = modelOf(spec);
  // Erst update setzt beim Van Rahmen und Federbeine an die richtige Stelle.
  model.update(new Car(spec));
  const parts = model as unknown as Parts;
  const data = { body: spec.body, wheelRadius: spec.wheelRadius };
  if ('brakeLight' in parts) {
    parts.body.name = 'karosserie';
    parts.frontWheels.forEach((w, i) => w.name = 'lenk' + i);
    parts.spinning.forEach((w, i) => w.name = 'dreh' + i);
    return { root: model.root, data, brakeLight: parts.brakeLight };
  }
  parts.car.name = 'fahrwerk';
  parts.shade.name = 'schatten';
  if ('wheels' in parts) {
    parts.body.name = 'karosserie';
    parts.wheels.forEach(({ hub, spin, front }, i) => {
      hub.name = (front ? 'lenk' : 'nabe') + i;
      spin.name = 'dreh' + i;
    });
    return { root: model.root, data };
  }
  parts.frame.name = 'karosserie';
  parts.rearAxle.name = 'hinterachse';
  parts.arms.forEach(({ arm, steer }, i) => {
    arm.name = 'arm' + i;
    steer.name = 'lenk' + i;
  });
  // VanModel legt zuerst die Hinterräder an. Die Federwege beginnen dagegen vorne.
  parts.spins.forEach((spin, i) => spin.name = 'dreh' + ((i + 2) % 4));
  const struts = parts.struts.map(({ mesh, wheel, top, foot }) => {
    mesh.name = 'feder' + wheel;
    return { wheel, top: top.toArray(), foot: foot.toArray() };
  });
  return { root: model.root, data: { ...data, struts } };
}

interface Scene {
  root: Node;
  data: object;
  brakeLight?: THREE.Material;
}

/** Jede Szene erst aufbauen, wenn die vorherige geschrieben ist. */
export const scenes = new Map<string, () => Scene>();
for (const spec of Object.values(CARS)) scenes.set('auto-' + spec.id, () => auto(spec));
for (const id of TRACK_IDS) {
  scenes.set('welt-' + id, () => {
    const track = TRACKS[id];
    const car = track.cars[0]!;
    const world = raceWorld(buildCircuit(track, CARS[car]), 'full');
    // Alle vier Welten hängen die Fahrhilfen als letzte Gruppe ein.
    world.root.children.at(-1)!.name = 'hilfen';
    return { root: world.root, data: { car, shadows: world.shadows, light: world.light ?? 'sun' } };
  });
}
scenes.set('welt-lot', () => {
  const { root, shadows } = new ParkingWorld([], null, 'none');
  return { root, data: { shadows, light: 'sun' } };
});
scenes.set('pylone', () => {
  const { root } = new ConeModels([makeCone({ x: 0, y: 0 })]);
  return { root, data: {} };
});
