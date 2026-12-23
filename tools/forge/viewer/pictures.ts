/**
 * Photo studio: poses the finished models, lights them and paints light and smoke over them. The results are the
 * portraits and ability icons of the interface. `pnpm forge pictures` saves them, opening this page shows them.
 */
import {
  AnimationMixer,
  DataTexture,
  DirectionalLight,
  Group,
  type MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  type SkinnedMesh,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { worldLight } from '../../../src/client/render/light/world.ts';
import { unitMaterial } from '../../../src/client/render/units/material.ts';
import { Brush } from './brush.ts';
import { type Shot, shots } from './shots.ts';

/** Rendered this much larger than saved, which smooths every edge. */
const OVERSIZE = 4;

const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
const field = new DataTexture(new Uint8Array([255, 0, 255, 255]), 1, 1, RGBAFormat);
const loader = new GLTFLoader();
const loaded = new Map<string, Promise<GLTF>>();

function load(name: string): Promise<GLTF> {
  let job = loaded.get(name);
  if (!job) {
    job = loader.loadAsync(`/assets/${name}.glb`);
    loaded.set(name, job);
  }
  return job;
}

function dress(gltf: GLTF, clip?: string, at = 0): Object3D {
  const copy = clone(gltf.scene);
  copy.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isMesh) return;
    const { map, normalMap } = mesh.material as MeshStandardMaterial;
    mesh.material = unitMaterial({ map, normalMap });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  if (clip) {
    const found = gltf.animations.find(({ name }) => name === clip);
    if (!found) throw new Error(`No clip ${clip}`);
    const mixer = new AnimationMixer(copy);
    mixer.clipAction(found).play();
    mixer.setTime(at * found.duration * 0.9999);
  }
  return copy;
}

async function photograph(shot: Shot, size: number): Promise<HTMLCanvasElement> {
  const scene = new Scene();
  for (const { asset, clip, at, position, turn = 0, scale = 1 } of shot.models) {
    const holder = new Group();
    if (position) holder.position.set(...position);
    holder.rotation.y = (turn * Math.PI) / 180;
    holder.scale.setScalar(scale);
    holder.add(dress(await load(asset), clip, at));
    scene.add(holder);
  }
  scene.updateMatrixWorld(true);

  const { target, offset = [0, 0, 0], around, above, far, roll = 0 } = shot.camera;
  const focus = new Vector3();
  if (target) scene.getObjectByName(target)?.getWorldPosition(focus);
  focus.add(new Vector3(...offset));
  const camera = new PerspectiveCamera(24, 1, 0.05, 100);
  const a = (around * Math.PI) / 180;
  const e = (above * Math.PI) / 180;
  camera.position
    .set(Math.cos(e) * Math.cos(a), Math.sin(e), -Math.cos(e) * Math.sin(a))
    .multiplyScalar(far)
    .add(focus);
  camera.lookAt(focus);
  camera.rotateZ((roll * Math.PI) / 180);
  camera.updateMatrixWorld();

  // The key light always comes from the upper left of the picture.
  const sun = new DirectionalLight(0xffffff, Math.PI);
  const [lx, ly, lz] = shot.light ?? [-0.6, 0.65, 0.5];
  const light = new Vector3(lx, ly, lz).normalize();
  worldLight.uSun.value.copy(light);
  light.transformDirection(camera.matrixWorld);
  sun.position.copy(focus).addScaledVector(light, 12);
  sun.target.position.copy(focus);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target);
  worldLight.uField.value = field;
  field.image.data!.set([shot.dusk ? 60 : 255, 0, 255, 255]);
  field.needsUpdate = true;
  worldLight.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);

  const full = size * OVERSIZE;
  renderer.setSize(full, full);
  renderer.shadowMap.enabled = true;
  renderer.render(scene, camera);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = full;
  const pen = canvas.getContext('2d')!;
  const brush = new Brush(pen, full, 7);
  const [inner, middle, outer, x, y] = shot.backdrop;
  brush.backdrop(inner, middle, outer, x, y);
  shot.behind?.(brush);
  pen.globalCompositeOperation = 'source-over';
  // A dark seam separates the figure from the background.
  pen.filter = `drop-shadow(0 0 ${full * 0.012}px #0a070dd0) saturate(1.12) contrast(1.06)`;
  pen.drawImage(renderer.domElement, 0, 0);
  pen.filter = 'none';
  shot.front?.(brush);
  brush.vignette();

  const small = document.createElement('canvas');
  small.width = small.height = size;
  const out = small.getContext('2d')!;
  out.imageSmoothingQuality = 'high';
  out.drawImage(canvas, 0, 0, size, size);
  return small;
}

/** Name and WebP data of every picture. The script waits for this. */
const results: Record<string, string> = {};
const wanted = new URLSearchParams(location.search).get('only')?.split(',');
for (const [name, shot] of Object.entries(shots)) {
  if (wanted && !wanted.some((part) => name.includes(part))) continue;
  const picture = await photograph(shot, name.startsWith('portrait') ? 256 : 128);
  results[name] = picture.toDataURL('image/webp', 0.9).split(',')[1];
  const frame = document.createElement('figure');
  frame.style.margin = '0';
  picture.style.cssText = 'display:block;width:192px;border-radius:50%';
  frame.append(picture, name);
  document.body.append(frame);
}
Object.assign(window, { results });
document.title = 'done';
