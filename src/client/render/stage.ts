import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { CameraRig } from './camera.ts';

const SUN_DIRECTION = new Vector3(-0.62, 0.72, 0.32).normalize();
const SHADOW_SIZE = 2048;
/** Half the side of the square that receives shadows, in units. */
const SHADOW_REACH = 30;
const MAX_PIXEL_RATIO = 1.5;

/** Renderer, scene and the one sun. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  private readonly sun = new DirectionalLight(0xffe2b0, 2.9);
  width = 1;
  height = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.scene.background = new Color(0x2a2530);
    this.scene.add(new HemisphereLight(0xbfd0ff, 0x6a5138, 1.35));

    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    const { camera } = sun.shadow;
    camera.left = camera.bottom = -SHADOW_REACH;
    camera.right = camera.top = SHADOW_REACH;
    camera.near = 1;
    camera.far = 120;
    this.scene.add(sun, sun.target);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
  }

  /** Keeps the shadow map over the visible area. Moves in whole texels so that edges do not shimmer. */
  private followShadow(focus: Vector3): void {
    const texel = (SHADOW_REACH * 2) / SHADOW_SIZE;
    const x = Math.round(focus.x / texel) * texel;
    const z = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).addScaledVector(SUN_DIRECTION, 60);
  }

  render(rig: CameraRig): void {
    this.followShadow(rig.focus);
    this.renderer.info.reset();
    this.renderer.render(this.scene, rig.camera);
  }

  /** Compiles every shader before the first frame, so that no effect stutters when first used. */
  async warmUp(rig: CameraRig): Promise<void> {
    await this.renderer.compileAsync(this.scene, rig.camera);
  }

  gpuName(): string {
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
