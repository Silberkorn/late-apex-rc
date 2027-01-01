import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/barlow-semi-condensed/latin-700-italic.css';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { loadPhotos } from '../../src/render/photos';
import { scenes } from './modelle';
import { prepare } from './vorbereiten';

async function start() {
  await loadPhotos();
  for (const style of ['700', 'italic 700']) {
    const faces = await document.fonts.load(style + ' 20px "Barlow Semi Condensed"');
    if (!faces.length) throw new Error('Schrift fehlt: ' + style);
  }
  return [...scenes.keys()];
}

async function scene(name: string) {
  const { root, data, brakeLight } = scenes.get(name)!();
  const info = prepare(root, name.replace('-', '_'), brakeLight);
  // Bei binary:true bestimmt die Reihenfolge der asynchronen PNG-Encoder die
  // Bytefolge. Stattdessen die Bilder in der Reihenfolge von glTF verpacken.
  const gltf = await new GLTFExporter().parseAsync(root, { onlyVisible: false });
  return { gltf, info: JSON.stringify({ ...data, ...info }) };
}

Object.assign(window, { start, scene });
