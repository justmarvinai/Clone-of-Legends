/**
 * Adds a much simpler set of triangles to a finished model, behind the full one in the same index. Shadows are drawn
 * with it: they are blurred and lie on the ground, and nobody can tell the difference. This happens here and not in
 * the browser, because the live site does not allow the WebAssembly it needs.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** Triangles that are enough for a shadow, as a share of the model. */
const SHARE = 0.25;
/** How far the outline may move, as a share of the size of the model. */
const TOLERANCE = 0.02;
/** Smaller models are drawn as they are. */
const WORTH_IT = 300;

interface View {
  byteOffset: number;
  byteLength: number;
  byteStride?: number;
}

interface Accessor {
  bufferView: number;
  componentType: number;
  count: number;
}

export interface Model {
  meshes: {
    primitives: {
      attributes: { POSITION: number };
      indices: number;
      extras?: { outline?: { start: number; count: number } };
    }[];
  }[];
  accessors: Accessor[];
  bufferViews: View[];
  buffers: { byteLength: number }[];
}

const SHORT = 5123;

/** The description and the data of a GLB file. */
export function openModel(bytes: Buffer): { json: Model; data: Buffer } {
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + length).toString()) as Model;
  return { json, data: bytes.subarray(28 + length) };
}

function simplify({ json, data }: { json: Model; data: Buffer }): Uint32Array {
  const { attributes, indices } = json.meshes[0].primitives[0];
  const corners = json.accessors[attributes.POSITION];
  const view = json.bufferViews[corners.bufferView];
  const index = json.accessors[indices];
  const start = json.bufferViews[index.bufferView].byteOffset;
  const wide = index.componentType !== SHORT;
  // Corners are stored several times where the paint has a seam. For the shape they are one.
  const places = new Float32Array(corners.count * 3);
  const first = new Map<string, number>();
  const same = new Uint32Array(corners.count);
  for (let i = 0; i < corners.count; i++) {
    const at = view.byteOffset + i * (view.byteStride ?? 6);
    const place = [0, 2, 4].map((k) => data.readInt16LE(at + k) / 32767);
    places.set(place, i * 3);
    const key = place.join();
    if (!first.has(key)) first.set(key, i);
    same[i] = first.get(key)!;
  }
  const whole = Uint32Array.from({ length: index.count }, (_, i) => {
    const corner = wide ? data.readUInt32LE(start + i * 4) : data.readUInt16LE(start + i * 2);
    return same[corner];
  });
  const target = Math.ceil((index.count * SHARE) / 3) * 3;
  // The parts of a figure cut through each other. `Permissive` lets such seams move, which nobody sees in a shadow.
  return MeshoptSimplifier.simplify(whole, places, 3, target, TOLERANCE, ['Prune', 'Permissive'])[0];
}

/** Returns the new file, or null when the model is small or has its outline already. */
export function withOutline(bytes: Buffer): Buffer | null {
  const { json, data } = openModel(bytes);
  const [part] = json.meshes[0].primitives;
  const index = json.accessors[part.indices];
  if (part.extras?.outline || index.count < WORTH_IT * 3) return null;
  const simple = simplify({ json, data });
  if (simple.length === 0) return null;
  const size = index.componentType === SHORT ? 2 : 4;
  const extra = Buffer.alloc(simple.length * size);
  simple.forEach((corner, i) => {
    if (size === 2) extra.writeUInt16LE(corner, i * 2);
    else extra.writeUInt32LE(corner, i * 4);
  });
  // Everything behind the index moves back.
  const parts: Buffer[] = [];
  let at = 0;
  json.bufferViews.forEach((view, i) => {
    const own = data.subarray(view.byteOffset, view.byteOffset + view.byteLength);
    const content = i === index.bufferView ? Buffer.concat([own, extra]) : own;
    view.byteOffset = at;
    view.byteLength = content.length;
    parts.push(content, Buffer.alloc(-content.length & 3));
    at += content.length + (-content.length & 3);
  });
  part.extras = { ...part.extras, outline: { start: index.count, count: simple.length } };
  index.count += simple.length;
  json.buffers = [{ byteLength: at }];
  const text = JSON.stringify(json);
  const words = Buffer.from(text + ' '.repeat(-Buffer.byteLength(text) & 3));
  const head = Buffer.alloc(20);
  [0x46546c67, 2, 28 + words.length + at, words.length, 0x4e4f534a].forEach((value, i) => {
    head.writeUInt32LE(value, i * 4);
  });
  const middle = Buffer.alloc(8);
  middle.writeUInt32LE(at, 0);
  middle.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, words, middle, ...parts]);
}

/** Gives every model in the folder that needs one its outline. */
export async function addOutlines(folder: URL): Promise<void> {
  await MeshoptSimplifier.ready;
  for (const name of await readdir(folder)) {
    if (!name.endsWith('.glb')) continue;
    const file = new URL(name, folder);
    const bytes = await readFile(file);
    const result = withOutline(bytes);
    if (!result) continue;
    await writeFile(file, result);
    console.log(`${name}: outline for the shadow, ${((result.length - bytes.length) / 1024).toFixed(1)} KB`);
  }
}
