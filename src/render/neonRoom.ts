import * as THREE from 'three';

/** Einfacher Raum mit Leuchtröhren, nur für Spiegelungen und Umgebungslicht der Halle */
export function neonRoom(): THREE.Scene {
  const scene = new THREE.Scene();
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, glow: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    scene.add(m);
  };
  add(20, 0.1, 20, 0, -1.6, 0, 0x2a2a2c, 0.5);
  add(20, 0.1, 20, 0, 1.6, 0, 0xc9c8c4, 0.75);
  for (const [x, z] of [[-10, 0], [10, 0]] as const) add(0.1, 3.2, 20, x, 0, z, 0xe8e7e2, 0.7);
  for (const z of [-10, 10]) add(20, 3.2, 0.1, 0, 0, z, 0xe8e7e2, 0.7);
  for (let x = -7.5; x <= 7.5; x += 3.75) for (let z = -7.5; z <= 7.5; z += 3) add(1.5, 0.06, 0.12, x, 1.5, z, 0xf6faff, 16);
  return scene;
}
