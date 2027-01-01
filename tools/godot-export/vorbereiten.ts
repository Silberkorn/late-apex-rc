import * as THREE from 'three';
import { canvas } from '../../src/render/textures';

/** Three liest die Deckkraft aus Grün, glTF aus dem Alphakanal der Farbtextur. */
function bakeAlpha(m: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial, baked: Map<string, THREE.Texture>) {
  if (!m.alphaMap) return;
  const key = m.map?.uuid + '/' + m.alphaMap.uuid;
  const texture = baked.get(key);
  if (texture) {
    m.map = texture;
    m.alphaMap = null;
    return;
  }
  const mask = m.alphaMap.image as HTMLCanvasElement;
  const { width, height } = mask;
  const [c, g] = canvas(width, height);
  if (m.map) g.drawImage(m.map.image as CanvasImageSource, 0, 0, width, height);
  else {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, width, height);
  }
  const rgb = g.getImageData(0, 0, width, height);
  const alpha = mask.getContext('2d')!.getImageData(0, 0, width, height);
  for (let i = 0; i < rgb.data.length; i += 4) rgb.data[i + 3] = rgb.data[i + 3]! * alpha.data[i + 1]! / 255;
  g.putImageData(rgb, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = m.alphaMap.wrapS;
  map.wrapT = m.alphaMap.wrapT;
  map.repeat.copy((m.map ?? m.alphaMap).repeat);
  baked.set(key, map);
  m.map = map;
  m.alphaMap = null;
}

/** MultiMesh.buffer enthält drei Matrixzeilen in Weltkoordinaten, danach ggf. RGBA. */
function instances(mesh: THREE.InstancedMesh, name: string) {
  const data: number[] = [];
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const e = matrix.premultiply(mesh.matrixWorld).elements;
    data.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]);
    if (mesh.instanceColor) {
      mesh.getColorAt(i, color);
      data.push(color.r, color.g, color.b, 1);
    }
  }
  return { name, color: !!mesh.instanceColor, shadow: mesh.castShadow, data };
}

export function prepare(root: THREE.Object3D, tag: string, brakeLight?: THREE.Material) {
  const materials: Record<string, object> = {};
  const known = new Map<THREE.Material, THREE.Material>();
  const baked = new Map<string, THREE.Texture>();
  const silent: string[] = [];
  const groups: ReturnType<typeof instances>[] = [];
  const swap: THREE.InstancedMesh[] = [];
  const lights: THREE.DirectionalLight[] = [];
  let order = 0;
  let index = 0;

  function material(source: THREE.Material, mesh: THREE.Mesh) {
    const saved = known.get(source);
    if (saved) return saved;
    // Das Original benutzt dieselben Materialien in mehreren Welten. clone übernimmt
    // weder onBeforeCompile noch den Schlüssel, daher am Original nachsehen.
    const key = source.customProgramCacheKey();
    const surface = /^boden-(\w+)-(.+)$/.exec(key);
    const plant = /^pflanze-([\d.]+)-([\d.]+)$/.exec(key);
    const m = source.clone();
    m.name = source === brakeLight ? 'bremslicht' : tag + 'mat' + known.size;
    known.set(source, m);
    materials[m.name] = {
      // Kies und Parkplatz teilen sich das Foto "lot". Die aktuelle Wiederholung
      // kann daher von 1 / options.size abweichen.
      ...(surface && m instanceof THREE.MeshStandardMaterial && {
        surface: surface[1], options: JSON.parse(surface[2]!), repeat: m.map!.repeat.toArray(),
      }),
      ...(plant && { sway: +plant[1]!, tall: +plant[2]! }),
      ...(!surface && !plant && source.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && { flag: true }),
      ...(m instanceof THREE.MeshPhysicalMaterial && m.clearcoat && { clearcoat: m.clearcoat, clearcoatRoughness: m.clearcoatRoughness }),
      ...(m instanceof THREE.MeshStandardMaterial && m.envMapIntensity !== 1 && { envMapIntensity: m.envMapIntensity }),
      ...(m instanceof THREE.MeshStandardMaterial && m.bumpMap && { bumpScale: m.bumpScale }),
      ...(m.transparent && { order: mesh.renderOrder < 0 ? -50 + mesh.renderOrder : ++order, depthWrite: m.depthWrite }),
      ...(m.polygonOffset && { polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits }),
      ...(m.side === THREE.BackSide && { backSide: true }),
      ...(m.alphaToCoverage && { alphaToCoverage: true }),
      ...(!m.toneMapped && { toneMapped: false }),
      ...('fog' in m && !m.fog && { fog: false }),
    };
    if (m instanceof THREE.MeshStandardMaterial && surface) {
      // Die Fotos lädt der Bodenshader selbst. Lehm ist eine gezeichnete Kachel.
      if (!m.bumpMap) m.map = m.normalMap = m.roughnessMap = null;
      m.color.setScalar(1);
    }
    // Bei Teppich, Holz und Lehm ist dieselbe Kachel auch die Höhenkarte.
    if (m instanceof THREE.MeshStandardMaterial && m.bumpMap && m.bumpMap === m.map) {
      m.bumpMap = null;
      m.bumpScale = 1;
    }
    if (m instanceof THREE.MeshBasicMaterial || m instanceof THREE.MeshStandardMaterial) {
      bakeAlpha(m, baked);
      // Die Fahnen drehen ihre Beschriftung um die Mitte. Godots Import kennt
      // nur Versatz und Maßstab, deshalb die Drehung in die UVs einrechnen.
      if (m.map?.rotation) {
        m.map = m.map.clone();
        m.map.updateMatrix();
        const uv = mesh.geometry.getAttribute('uv');
        const point = new THREE.Vector2();
        for (let i = 0; i < uv.count; i++) {
          point.set(uv.getX(i), uv.getY(i)).applyMatrix3(m.map.matrix);
          uv.setXY(i, point.x, point.y);
        }
        m.map.center.set(0, 0);
        m.map.rotation = 0;
        m.map.offset.set(0, 0);
        m.map.repeat.set(1, 1);
      }
    }
    return m;
  }

  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (node instanceof THREE.DirectionalLight) lights.push(node);
    if (!(node instanceof THREE.Mesh)) return;
    if (!node.geometry.hasAttribute('normal')) node.geometry.computeVertexNormals();
    node.material = Array.isArray(node.material)
      ? node.material.map((m: THREE.Material) => material(m, node))
      : material(node.material, node);
    if (node instanceof THREE.InstancedMesh) {
      groups.push(instances(node, 'inst' + groups.length));
      swap.push(node);
    } else {
      node.name ||= tag + 'mesh' + index++;
      if (!node.castShadow) silent.push(node.name);
    }
  });
  // Der Baum darf sich während traverse nicht ändern.
  for (const light of lights) {
    // glTF richtet Licht entlang der lokalen -Z-Achse aus, Three auf ein Ziel.
    light.lookAt(light.target.getWorldPosition(new THREE.Vector3()));
    light.target.position.set(0, 0, -1);
    light.add(light.target);
  }
  swap.forEach((mesh, i) => {
    const stand = new THREE.Mesh(mesh.geometry, mesh.material);
    stand.name = groups[i]!.name;
    mesh.parent!.remove(mesh).add(stand);
  });
  return { materials, instances: groups, silent };
}

/** Gezeichnete Bilder je Material. Daran erkennt der Export, welche Schilder Text in der eingestellten Sprache tragen. */
export function pictures(root: THREE.Object3D): Map<string, string> {
  const found = new Map<string, string>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    for (const m of [node.material].flat()) {
      const image = (m as THREE.MeshStandardMaterial).map?.image as unknown;
      if (!found.has(m.name) && image instanceof HTMLCanvasElement) found.set(m.name, image.toDataURL('image/png').split(',')[1]!);
    }
  });
  return found;
}
