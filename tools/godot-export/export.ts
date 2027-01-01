import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/barlow-semi-condensed/latin-700-italic.css';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { LANGUAGE_IDS, setLanguage } from '../../src/i18n';
import { loadPhotos } from '../../src/render/photos';
import { scenes } from './modelle';
import { pictures, prepare } from './vorbereiten';

async function start() {
  await loadPhotos();
  for (const style of ['700', 'italic 700']) {
    const faces = await document.fonts.load(style + ' 20px "Barlow Semi Condensed"');
    if (!faces.length) throw new Error('Schrift fehlt: ' + style);
  }
  return [...scenes.keys()];
}

/** Nur die Schilder, die in einer anderen Sprache anders aussehen als auf Deutsch */
function signs(name: string, tag: string, german: Map<string, string>) {
  const all: Record<string, Record<string, string>> = {};
  for (const id of LANGUAGE_IDS.filter((l) => l !== 'de')) {
    setLanguage(id);
    const { root } = scenes.get(name)!();
    prepare(root, tag);
    const other = pictures(root);
    const changed = [...other].filter(([key, png]) => german.get(key) !== png);
    if (changed.length) all[id] = Object.fromEntries(changed);
  }
  setLanguage('de');
  return all;
}

async function scene(name: string) {
  setLanguage('de');
  const tag = name.replace('-', '_');
  const { root, data, brakeLight } = scenes.get(name)!();
  const info = prepare(root, tag, brakeLight);
  const other = name.startsWith('welt-') ? signs(name, tag, pictures(root)) : {};
  // Bei binary:true bestimmt die Reihenfolge der asynchronen PNG-Encoder die
  // Bytefolge. Stattdessen die Bilder in der Reihenfolge von glTF verpacken.
  const gltf = await new GLTFExporter().parseAsync(root, { onlyVisible: false });
  return { gltf, info: JSON.stringify({ ...data, ...info }), signs: JSON.stringify(other) };
}

Object.assign(window, { start, scene });
