import * as THREE from 'three';

export interface WheelStyle {
  radius: number;
  width: number;
  /** Felgenhalbmesser im Verhältnis zum Rad */
  rim: number;
  spokes: number;
  double: boolean;
  color: number;
  metal: boolean;
  /** Glatter Rennreifen oder Straßenprofil */
  slick: boolean;
}

/** Rad mit Reifen, Speichenfelge, Bremsscheibe und Mutter; die Außenseite zeigt nach +z. */
export function buildWheel(o: WheelStyle): THREE.Group {
  const wheel = new THREE.Group();
  const R = o.radius;
  const h = o.width / 2;
  const F = R * o.rim;
  const rubber = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.88 });
  const wall = new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.7 });
  const rim = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.28, metalness: o.metal ? 0.85 : 0.05, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9a9ea3, roughness: 0.35, metalness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.9, side: THREE.DoubleSide });
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    wheel.add(mesh);
  };
  const lathe = (points: [number, number][], m: THREE.Material, segments = 48) =>
    add(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments).rotateX(Math.PI / 2), m);

  const tread: [number, number][] = [];
  const edge = R - R * 0.05;
  if (o.slick) tread.push([edge, -h * 0.92], [R * 0.992, -h * 0.7], [R, -h * 0.4], [R, h * 0.4], [R * 0.992, h * 0.7], [edge, h * 0.92]);
  else {
    tread.push([edge, -h * 0.92]);
    // Drei Längsrillen
    for (const y of [-0.45, 0, 0.45]) tread.push([R, (y - 0.17) * h], [R, (y - 0.05) * h], [R * 0.975, (y - 0.04) * h], [R * 0.975, (y + 0.04) * h], [R, (y + 0.05) * h], [R, (y + 0.17) * h]);
    tread.push([edge, h * 0.92]);
  }
  lathe(tread, rubber);
  for (const s of [-1, 1]) {
    lathe([[edge, s * h * 0.92], [R * 0.93, s * h], [lerpR(F, R, 0.5), s * h * 1.02], [F * 1.04, s * h * 0.93], [F, s * h * 0.86]], wall);
    // Schmaler Ring auf der Reifenflanke
    lathe([[R * 0.9, s * h * 1.012], [R * 0.885, s * h * 1.03], [R * 0.87, s * h * 1.022]], rubber);
  }
  lathe([[F * 1.02, h * 0.88], [F * 1.01, h * 0.95], [F * 0.965, h * 0.94], [F * 0.94, h * 0.6], [F * 0.93, -h * 0.85]], rim);
  lathe([[F * 0.93, -h * 0.3], [0.0001, -h * 0.3]], dark, 24);
  lathe([[F * 0.7, h * 0.12], [F * 0.3, h * 0.12]], steel);
  lathe([[F * 0.7, h * 0.02], [F * 0.7, h * 0.12]], steel);

  for (let i = 0; i < o.spokes; i++) {
    const base = (i * 2 * Math.PI) / o.spokes;
    for (const split of o.double ? [-0.16, 0.16] : [0]) {
      const w = F * (o.double ? 0.085 : 0.2);
      const shape = new THREE.Shape();
      shape.moveTo(F * 0.12, -w * 0.75).lineTo(F * 0.96, -w * 0.5).lineTo(F * 0.96, w * 0.5).lineTo(F * 0.12, w * 0.75);
      const spoke = new THREE.ExtrudeGeometry(shape, { depth: h * 0.22, bevelSize: w * 0.18, bevelThickness: h * 0.07, bevelSegments: 2 });
      spoke.translate(0, 0, h * 0.5);
      // Speichen fallen zur Nabe hin ab.
      const p = spoke.getAttribute('position');
      for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) - h * 0.3 * (1 - Math.min(1, p.getX(k) / F)) ** 2);
      spoke.rotateZ(base + split);
      spoke.computeVertexNormals();
      add(spoke, rim);
    }
  }
  lathe([[F * 0.24, h * 0.3], [F * 0.24, h * 0.62], [F * 0.19, h * 0.72], [0.0001, h * 0.74]], rim, 24);
  add(new THREE.CylinderGeometry(F * 0.1, F * 0.1, h * 0.3, 6).rotateX(Math.PI / 2).translate(0, 0, h * 0.85), steel);
  return wheel;
}

const lerpR = (a: number, b: number, t: number) => a + (b - a) * t;
