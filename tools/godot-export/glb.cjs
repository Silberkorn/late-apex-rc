// Ein Geometriepuffer und eingebettete Bilder aus GLTFExporter, GLB 2.0 mit 4-Byte-Grenzen.
function decode(uri) {
  const split = uri.indexOf(';base64,');
  if (split < 0) throw new Error('Fehlende eingebettete Daten');
  return Buffer.from(uri.slice(split + 8), 'base64');
}

function padded(bytes, fill = 0) {
  return Buffer.concat([bytes, Buffer.alloc((-bytes.length) & 3, fill)]);
}

function header(...words) {
  const bytes = Buffer.alloc(4 * words.length);
  words.forEach((v, i) => bytes.writeUInt32LE(v, 4 * i));
  return bytes;
}

module.exports = function glb(gltf) {
  const buffer = gltf.buffers[0];
  const geometry = decode(buffer.uri);
  if (geometry.length !== buffer.byteLength || gltf.buffers.length !== 1) throw new Error('Geometriepuffer unvollständig');
  delete buffer.uri;
  const chunks = [padded(geometry)];
  let offset = chunks[0].length;
  for (const image of gltf.images ?? []) {
    const bytes = decode(image.uri);
    delete image.uri;
    image.bufferView = gltf.bufferViews.length;
    gltf.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
    const chunk = padded(bytes);
    chunks.push(chunk);
    offset += chunk.length;
  }
  buffer.byteLength = offset;
  const json = padded(Buffer.from(JSON.stringify(gltf)), 0x20);
  return Buffer.concat([
    header(0x46546c67, 2, 28 + json.length + offset),
    header(json.length, 0x4e4f534a), json,
    header(offset, 0x004e4942), ...chunks,
  ]);
};
