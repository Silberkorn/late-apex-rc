// Struktur der Originalmodelle ohne Electron. Die Zeichenbefehle bleiben hier wirkungslos.
// Es werden weder Bilder noch Modelle geschrieben.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createServer } from 'vite';
import glb from './glb.cjs';

const autos = JSON.parse(readFileSync(new URL('../../godot/tests/daten/autos.json', import.meta.url)));

test('GLB: Bildreihenfolge, Längen und Füllbytes', () => {
  const packed = glb({
    buffers: [{ byteLength: 4, uri: 'data:application/octet-stream;base64,AQIDBA==' }],
    bufferViews: [],
    images: [{ uri: 'data:image/png;base64,BQ==' }, { uri: 'data:image/png;base64,BgcI' }],
  });
  const n = packed.readUInt32LE(12);
  assert.equal(packed.readUInt32LE(8), packed.length);
  assert.equal(n % 4, 0);
  const json = JSON.parse(packed.toString('utf8', 20, 20 + n));
  assert.deepEqual(json.images, [{ bufferView: 0 }, { bufferView: 1 }]);
  assert.deepEqual(json.bufferViews.map(v => [v.byteOffset, v.byteLength]), [[4, 1], [8, 3]]);
  assert.deepEqual([...packed.subarray(28 + n)], [1, 2, 3, 4, 5, 0, 0, 0, 6, 7, 8, 0]);
});

test('Originale über Vite', async t => {
  const server = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  t.after(() => server.close());
  const { scenes } = await server.ssrLoadModule('/tools/godot-export/modelle.ts');
  const { prepare } = await server.ssrLoadModule('/tools/godot-export/vorbereiten.ts');
  const { loadPhotos } = await server.ssrLoadModule('/src/render/photos.ts');
  const { TraceModel } = await server.ssrLoadModule('/src/render/props.ts');

  await t.test('Autowahl wie in garage.test.ts und autos.json, alle Orte', () => {
    const cars = [...scenes.keys()].filter(k => k.startsWith('auto-')).map(k => k.slice(5));
    assert.deepEqual(cars.sort(), Object.keys(autos.specs).sort());
    assert.deepEqual(cars, autos.freeCars.lot.slice().sort());
    assert.deepEqual([...scenes.keys()].filter(k => k.startsWith('welt-')).sort(),
      Object.keys(autos.freeCars).map(id => 'welt-' + id).sort());
  });

  await t.test('Spur ohne Normalen, Weltmatrix und Farbe einer Instanz', () => {
    const root = new THREE.Group();
    root.position.set(1, 2, 3);
    const { mesh } = new TraceModel([{ x: 0, y: 0, overdue: false }, { x: 1, y: 0, overdue: true }]);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(), mesh.material, 1);
    inst.setMatrixAt(0, new THREE.Matrix4().makeScale(2, 3, 4).setPosition(5, 6, 7));
    inst.setColorAt(0, new THREE.Color(0.125, 0.25, 0.5));
    root.add(mesh, inst);
    const info = prepare(root, 'test');
    assert.equal(mesh.geometry.getAttribute('normal').count, 4);
    assert.deepEqual(info.instances[0].data, [2, 0, 0, 6, 0, 3, 0, 8, 0, 0, 4, 10, 0.125, 0.25, 0.5, 1]);
    assert.deepEqual(info.silent, [mesh.name]);
    assert.equal(Object.keys(info.materials).length, 1);
  });

  const context = new Proxy({
    measureText: () => ({ width: 1 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => new THREE.Texture());
  await loadPhotos();

  await t.test('Deckkraft aus Grün, Kachelung und unverändertes Ausgangsmaterial', () => {
    const pixel = new Uint8ClampedArray([80, 90, 100, 255]);
    const mask = new THREE.CanvasTexture({ width: 1, height: 1, getContext: () => ({
      getImageData: () => ({ data: [25, 173, 47, 255] }),
    }) });
    mask.repeat.set(3, 5);
    const source = new THREE.MeshBasicMaterial({ alphaMap: mask, map: new THREE.Texture() });
    source.map.repeat.copy(mask.repeat);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), source);
    const get = t.mock.method(context, 'getImageData', () => ({ data: pixel }));
    prepare(mesh, 'test');
    get.mock.restore();
    assert.deepEqual([...pixel], [80, 90, 100, 173]);
    assert.deepEqual(mesh.material.map.repeat.toArray(), [3, 5]);
    assert.equal(source.alphaMap, mask);
    assert.equal(mesh.material.alphaMap, null);
  });

  for (const [name, make] of scenes) {
    await t.test(name, async () => {
      const { root, data, brakeLight } = make();
      const info = prepare(root, name, brakeLight);
      if (name.startsWith('auto-')) {
        const spec = autos.specs[name.slice(5)];
        assert.equal(data.body, spec.body);
        assert.ok(Math.abs(data.wheelRadius - spec.wheelRadius) <= 1e-6);
        for (const part of ['karosserie', 'lenk0', 'lenk1', 'dreh0', 'dreh1', 'dreh2', 'dreh3']) assert.ok(root.getObjectByName(part), part);
        assert.equal('bremslicht' in info.materials, ['touring', 'gt', 'prototype'].includes(spec.body));
      } else if (name.startsWith('welt-')) {
        // Im Hangar steht nichts, was vielfach vorkommt.
        assert.equal(info.instances.length > 0, name !== 'welt-hangar');
        const materials = Object.values(info.materials);
        if (name === 'welt-clay' || name === 'welt-club') {
          assert.ok(materials.some(m => m.sway > 0 && m.tall > 0));
          assert.ok(materials.some(m => m.flag));
          assert.ok(materials.some(m => m.surface === 'lot' && m.options.size === (name === 'welt-clay' ? 2.6 : 3)));
        }
        if (name === 'welt-clay') assert.ok(materials.some(m => m.surface === 'lehm' && m.bumpScale === 2.2));
        if (name === 'welt-arena') {
          for (const units of [-2, -1]) assert.ok(materials.some(m => m.polygonOffsetFactor === -1 && m.polygonOffsetUnits === units));
        }
        if (name === 'welt-lot') {
          const lot = materials.find(m => m.surface === 'lot');
          assert.equal(lot.options.size, 3);
          assert.deepEqual(lot.repeat, [1 / 2.6, 1 / 2.6]);
        }
        if (name !== 'welt-lot') {
          assert.ok(root.getObjectByName('hilfen').children.length);
          assert.ok(autos.freeCars[name.slice(5)].includes(data.car));
        }
      }
      root.traverse(node => {
        if (!node.isMesh) return;
        assert.ok(!node.isInstancedMesh);
        assert.equal(node.geometry.getAttribute('normal').count, node.geometry.getAttribute('position').count);
        for (const material of [node.material].flat()) {
          assert.ok(material.name in info.materials);
          assert.equal(material.alphaMap, null);
        }
      });
    });
  }

  await t.test('Zwei unabhängige GLB-Exporte der Pylone sind bytegleich', async () => {
    globalThis.FileReader = class {
      async readAsDataURL(blob) {
        this.result = 'data:application/octet-stream;base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
        this.onloadend();
      }
    };
    async function cone() {
      const { root } = scenes.get('pylone')();
      prepare(root, 'pylone');
      return glb(await new GLTFExporter().parseAsync(root, { onlyVisible: false }));
    }
    assert.deepEqual(await cone(), await cone());
  });
});
