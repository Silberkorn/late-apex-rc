import * as THREE from 'three';

const SEE_THROUGH = 0.22;
const toCar = new THREE.Vector3();
const toSign = new THREE.Vector3();

/** Meldet ein Schild an, das durchsichtig wird, solange das Auto dahinter ist. */
export function veil(sign: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, size: number): void {
  sign.userData.veil = size;
  sign.material.transparent = true;
}

export function veiled(root: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] {
  const found: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  root.traverse((o) => void (o.userData.veil && found.push(o as (typeof found)[number])));
  return found;
}

export function updateVeils(signs: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[], eye: THREE.Vector3, car: THREE.Vector3): void {
  toCar.copy(car).sub(eye);
  const distance = toCar.length();
  toCar.divideScalar(distance || 1);
  for (const sign of signs) {
    toSign.setFromMatrixPosition(sign.matrixWorld).sub(eye);
    const along = toSign.dot(toCar);
    // Halbe Tafel und halbes Auto, auf die Entfernung der Tafel bezogen
    const reach = (sign.userData.veil as number) * 0.7 + (0.25 * along) / distance;
    const hides = along > 0 && along < distance && toSign.addScaledVector(toCar, -along).length() < reach;
    sign.material.opacity = hides ? SEE_THROUGH : 1;
  }
}
