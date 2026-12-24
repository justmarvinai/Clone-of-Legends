import {
  type AnimationClip,
  LinearMipmapLinearFilter,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  RepeatWrapping,
  type SkinnedMesh,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hideOutline } from './shadows.ts';
import { bakeClips, type ClipSet } from './units/pose.ts';

const models = import.meta.glob<string>('/assets/*.glb', { query: '?url', import: 'default', eager: true });
const pictures = import.meta.glob<string>('/assets/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});

/** One loaded model file. The scene is a template: copy it before use. */
export interface ModelAsset {
  scene: Object3D;
  mesh: Mesh | SkinnedMesh;
  map: Texture;
  normalMap: Texture | null;
  animations: AnimationClip[];
  /** Null for things without a skeleton. */
  clips: ClipSet | null;
}

/** Loads everything a match needs before its first frame. Files are fetched once per visit. */
export class Assets {
  private static readonly cache = new Map<string, Promise<ModelAsset | Texture>>();
  private readonly models = new Map<string, ModelAsset>();
  private readonly textures = new Map<string, Texture>();

  async load(names: Iterable<string>, onProgress: (share: number) => void): Promise<void> {
    const wanted = [...new Set(names)];
    let done = 0;
    await Promise.all(
      wanted.map(async (name) => {
        const isModel = `/assets/${name}.glb` in models;
        let job = Assets.cache.get(name);
        if (!job) {
          job = isModel ? loadModel(name) : loadPicture(name);
          Assets.cache.set(name, job);
          // A failed download may succeed next time.
          job.catch(() => Assets.cache.delete(name));
        }
        const result = await job;
        if (isModel) this.models.set(name, result as ModelAsset);
        else this.textures.set(name, result as Texture);
        onProgress(++done / wanted.length);
      }),
    );
  }

  /** Not every match brings every model along. */
  has(name: string): boolean {
    return this.models.has(name);
  }

  model(name: string): ModelAsset {
    const asset = this.models.get(name);
    if (!asset) throw new Error(`Model was not loaded: ${name}`);
    return asset;
  }

  texture(name: string): Texture {
    const texture = this.textures.get(name);
    if (!texture) throw new Error(`Picture was not loaded: ${name}`);
    return texture;
  }
}

/** Pauses in milliseconds before the next attempt. */
const PAUSES = [400, 1200];

/** One hiccup of the connection must not end the start of a match with its many files. */
async function patiently<T>(load: () => Promise<T>): Promise<T> {
  for (const pause of PAUSES) {
    try {
      return await load();
    } catch {
      await new Promise((done) => setTimeout(done, pause));
    }
  }
  return load();
}

/** Built models are packed, see `packModels` in vite.config.ts. The browser unpacks them itself. */
async function fetchModel(url: string): Promise<ArrayBuffer> {
  const bytes = await patiently(async () => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`Could not load ${url}: ${answer.status}`);
    return answer.arrayBuffer();
  });
  const start = new Uint8Array(bytes, 0, 2);
  // While developing, and wherever a server has unpacked them already, they arrive as they are.
  if (start[0] !== 0x1f || start[1] !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function loadModel(name: string): Promise<ModelAsset> {
  const file = await fetchModel(models[`/assets/${name}.glb`]);
  const { scene, animations } = await new GLTFLoader().parseAsync(file, '');
  let mesh: Mesh | null = null;
  scene.traverse((node) => {
    if ((node as Mesh).isMesh) mesh = node as Mesh;
  });
  if (!mesh) throw new Error(`Model without a mesh: ${name}`);
  const { map, normalMap } = (mesh as Mesh).material as MeshStandardMaterial;
  if (!map) throw new Error(`Model without paint: ${name}`);
  map.anisotropy = 4;
  hideOutline(mesh);
  const skinned = (mesh as SkinnedMesh).isSkinnedMesh;
  return {
    scene,
    mesh,
    map,
    normalMap,
    animations,
    clips: skinned ? bakeClips((mesh as SkinnedMesh).skeleton.bones, animations) : null,
  };
}

async function loadPicture(name: string): Promise<Texture> {
  const url = pictures[`/assets/${name}.webp`];
  if (!url) throw new Error(`Unknown asset: ${name}`);
  const texture = await patiently(() => new TextureLoader().loadAsync(url));
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
