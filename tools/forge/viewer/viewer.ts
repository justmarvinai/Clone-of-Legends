/**
 * Shows built assets with the lighting of the game. Only for development.
 * ?asset=juno&mode=turn|clips|game|close  &clip=run  &draft
 */
import {
  AnimationMixer,
  Box3,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  type SkinnedMesh,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { useWorldLight, worldLight } from '../../../src/client/render/light/world.ts';
import { castShadow, hideOutline } from '../../../src/client/render/shadows.ts';
import { unitMaterial } from '../../../src/client/render/units/material.ts';

const query = new URLSearchParams(location.search);
const names = (query.get('asset') ?? 'juno').split(',');
const mode = query.get('mode') ?? 'turn';
const size = Number(query.get('size') ?? 360);
const reach = Number(query.get('reach') ?? 1.55);

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.append(renderer.domElement);

const field = new DataTexture(new Uint8Array([255, 0, 255, 255, 0, 40, 255, 255]), 2, 1, RGBAFormat);
field.magFilter = LinearFilter;
field.needsUpdate = true;
worldLight.uField.value = field;
worldLight.uFieldRect.value.set(-2, -1000, 1 / 4, 1 / 2000);

const loader = new GLTFLoader();
const folder = query.has('draft') ? '/tools/forge/out' : '/assets';
const load = (name: string) => loader.loadAsync(`${folder}/${name}.glb`);

function stage(offset: number): { scene: Scene; sun: DirectionalLight } {
  const scene = new Scene();
  scene.background = new Color(offset < 0 ? 0x9a8a68 : 0x4a4a62);
  const sun = new DirectionalLight(0xffffff, Math.PI);
  sun.position.set(-0.62, 0.72, 0.32).multiplyScalar(20);
  sun.position.x += offset;
  sun.target.position.set(offset, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const ground = new MeshLambertMaterial({ color: offset < 0 ? 0xb49a62 : 0x5c6478 });
  ground.onBeforeCompile = (shader) => useWorldLight(shader);
  const floor = new Mesh(new PlaneGeometry(90, 90).rotateX(-Math.PI / 2), ground);
  floor.receiveShadow = true;
  scene.add(sun, sun.target, floor);
  return { scene, sun };
}

function figure(gltf: GLTF): Object3D {
  const copy = clone(gltf.scene);
  copy.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isMesh) return;
    const { map, normalMap } = mesh.material as MeshStandardMaterial;
    mesh.material = unitMaterial({ map, normalMap, world: mode === 'world' });
    hideOutline(mesh);
    castShadow(mesh);
    mesh.frustumCulled = false;
  });
  return copy;
}

function shoot(
  cells: {
    gltf: GLTF;
    yaw: number;
    dusk: boolean;
    clip?: string;
    at?: number;
    pitch: number;
    far: number;
    aim: number;
  }[],
  columns: number,
): void {
  const rows = Math.ceil(cells.length / columns);
  renderer.setSize(columns * size, rows * size);
  renderer.setScissorTest(true);
  const camera = new PerspectiveCamera(24, 1, 0.1, 200);
  cells.forEach((cell, i) => {
    const offset = cell.dusk ? 2 : -2;
    const { scene } = stage(offset);
    const holder = new Group();
    holder.position.x = offset;
    holder.rotation.y = cell.yaw;
    const model = figure(cell.gltf);
    holder.add(model);
    scene.add(holder);
    if (cell.clip) {
      const clip = cell.gltf.animations.find(({ name }) => name === cell.clip);
      if (!clip) throw new Error(`no clip ${cell.clip}`);
      const mixer = new AnimationMixer(model);
      mixer.clipAction(clip).play();
      mixer.setTime((cell.at ?? 0) * clip.duration * 0.9999);
    }
    const pitch = (cell.pitch * Math.PI) / 180;
    camera.position.set(offset, cell.aim + Math.sin(pitch) * cell.far, Math.cos(pitch) * cell.far);
    camera.lookAt(offset, cell.aim, 0);
    camera.updateMatrixWorld();
    worldLight.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    worldLight.uSun.value
      .copy(new Vector3(-0.62, 0.72, 0.32).normalize())
      .transformDirection(camera.matrixWorldInverse);
    const x = (i % columns) * size;
    const y = (rows - 1 - Math.floor(i / columns)) * size;
    renderer.setViewport(x, y, size, size);
    renderer.setScissor(x, y, size, size);
    renderer.render(scene, camera);
  });
}

const models = await Promise.all(names.map(load));
const tall = Number(query.get('tall') ?? 1.15);
if (mode === 'turn') {
  // Four sides close up, then the same from the game camera.
  const far = reach / Math.tan((12 * Math.PI) / 180);
  const cells = models.flatMap((gltf) => [
    ...[-0.5, 0, 0.9, 2.2].map((yaw, i) => ({
      gltf,
      yaw: yaw - Math.PI / 2,
      dusk: i === 3,
      pitch: 12,
      far,
      aim: tall,
    })),
    ...[-0.5, 0.9, 2.2, 3.8].map((yaw, i) => ({
      gltf,
      yaw: yaw - Math.PI / 2,
      dusk: i % 2 === 1,
      pitch: 56,
      far,
      aim: tall * 0.85,
    })),
  ]);
  shoot(cells, 4);
} else if (mode === 'clips') {
  const far = (reach * 1.25) / Math.tan((12 * Math.PI) / 180);
  const wanted = query.get('clip')?.split(',') ?? models[0].animations.map(({ name }) => name);
  const steps = Number(query.get('steps') ?? 8);
  const pitch = Number(query.get('pitch') ?? 24);
  const yaw = Number(query.get('yaw') ?? -0.25);
  shoot(
    wanted.flatMap((clip) =>
      Array.from({ length: steps }, (_, i) => ({
        gltf: models[0],
        yaw,
        dusk: false,
        clip,
        at: i / (steps - 1),
        pitch,
        far,
        aim: tall * 0.9,
      })),
    ),
    steps,
  );
} else if (mode === 'world') {
  // Each piece in both lights, framed by its own size.
  const box = new Box3();
  const cells = models.flatMap((gltf) => {
    box.setFromObject(gltf.scene);
    const half = box.getSize(new Vector3()).length() / 2;
    const far = (half * 0.95) / Math.tan((12 * Math.PI) / 180);
    const aim = (box.max.y + box.min.y) / 2;
    return [false, true].map((dusk) => ({
      gltf,
      yaw: dusk ? 0.6 : -0.6,
      dusk,
      pitch: dusk ? 50 : 25,
      far,
      aim,
    }));
  });
  shoot(cells, Number(query.get('columns') ?? 8));
} else if (mode === 'scene') {
  // All pieces in one picture. &at=x,y,yaw;x,y,yaw in the axes of the forge.
  const spots = (query.get('at') ?? '').split(';').map((spot) => spot.split(',').map(Number));
  const everything = new Group();
  models.forEach((gltf, i) => {
    const [x = 0, y = 0, yaw = 0, z = 0] = spots[i] ?? [];
    const model = figure(gltf);
    model.position.set(x, z, -y);
    model.rotation.y = (yaw * Math.PI) / 180;
    everything.add(model);
  });
  const cell = {
    gltf: { ...models[0], scene: everything, animations: [] } as unknown as GLTF,
    yaw: Number(query.get('yaw') ?? 0),
    pitch: Number(query.get('pitch') ?? 56),
    far: reach / Math.tan((12 * Math.PI) / 180),
    aim: tall,
  };
  const light = query.get('light') ?? 'dawn';
  const cells = ['dawn', 'dusk'].filter((side) => light === 'both' || light === side);
  shoot(
    cells.map((side) => ({ ...cell, dusk: side === 'dusk' })),
    cells.length,
  );
} else if (mode === 'close') {
  const far = Number(query.get('far') ?? 2.2);
  const aim = Number(query.get('aim') ?? 1.85);
  shoot(
    [-0.45, 0.4, 1.4].map((yaw, i) => ({
      gltf: models[0],
      yaw: yaw - Math.PI / 2,
      dusk: i === 2,
      pitch: 8,
      far,
      aim,
      clip: query.get('clip') ?? undefined,
    })),
    3,
  );
}
document.title = 'done';
