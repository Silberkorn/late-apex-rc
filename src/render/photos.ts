/// <reference types="vite/client" />
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import skyLight from '../assets/photo/sky-light.hdr?inline';

/**
 * Fototexturen (polyhaven.com, CC0), aufbereitet mit `tools/texturen`.
 * Im Programm eingebettet: Bilder von file:// darf Chromium nicht an WebGL geben.
 */
const files = import.meta.glob<string>('../assets/photo/*.jpg', { eager: true, query: '?inline', import: 'default' });

const textures = new Map<string, THREE.Texture>();
let light: THREE.DataTexture;

/** Einmal beim Start, bevor die erste Welt entsteht. */
export async function loadPhotos(): Promise<void> {
  const loader = new THREE.TextureLoader();
  await Promise.all(
    Object.entries(files).map(async ([path, data]) => {
      const name = path.replace(/^.*\/|\.jpg$/g, '');
      const t = await loader.loadAsync(data);
      t.colorSpace = /color|sky/.test(name) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16;
      t.userData.shared = true;
      textures.set(name, t);
    }),
  );
  const bytes = Uint8Array.from(atob(skyLight.slice(skyLight.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const hdr = new HDRLoader().parse(bytes.buffer);
  light = new THREE.DataTexture(hdr.data as Uint16Array, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type);
  light.mapping = THREE.EquirectangularReflectionMapping;
  light.minFilter = light.magFilter = THREE.LinearFilter;
  light.flipY = true;
  light.needsUpdate = true;
}

export function photo(name: string): THREE.Texture {
  const t = textures.get(name);
  if (!t) throw new Error(`Textur fehlt: ${name}`);
  return t;
}

export const skyLightTexture = (): THREE.DataTexture => light;
