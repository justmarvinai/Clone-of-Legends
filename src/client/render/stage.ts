import { Color, DirectionalLight, NoToneMapping, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three';
import type { CameraRig } from './camera.ts';
import { GpuTimer } from './gpuTimer.ts';
import { worldLight } from './light/world.ts';
import { Post } from './post.ts';
import { QUALITY, type Quality, type QualityLevel, ResolutionGovernor } from './quality.ts';

const SUN_DIRECTION = new Vector3(-0.62, 0.72, 0.32).normalize();
/** Half the side of the square that receives shadows, in units. */
const SHADOW_REACH = 30;

/** Renderer, scenes and the one sun. Draws the world with depth and light, then bars and numbers on top. */
export class Stage {
  readonly renderer: WebGLRenderer;
  /** The world. Goes through glow, tone curve and grading. */
  readonly scene = new Scene();
  /** Health bars and numbers. Drawn as they are, in full resolution. */
  readonly overlay = new Scene();
  readonly post: Post;
  readonly timer: GpuTimer;
  readonly governor = new ResolutionGovernor();
  /** Counters of the last frame. */
  readonly counts = { calls: 0, triangles: 0 };
  /** White on purpose: only direction and shadow are used, the colour comes from the light field. */
  private readonly sun = new DirectionalLight(0xffffff, Math.PI);
  private quality: Quality = QUALITY.high;
  level: QualityLevel | null = null;
  width = 1;
  height = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.scene.background = new Color(0x14121c);
    this.post = new Post(this.renderer);
    this.timer = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext);

    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    const { camera } = sun.shadow;
    camera.left = camera.bottom = -SHADOW_REACH;
    camera.right = camera.top = SHADOW_REACH;
    camera.near = 1;
    camera.far = 120;
    this.scene.add(sun, sun.target);
  }

  setQuality(level: QualityLevel, dynamic: boolean): void {
    this.level = level;
    this.quality = QUALITY[level];
    this.governor.enabled = dynamic;
    this.governor.reset();
    const { shadow } = this.sun;
    if (shadow.mapSize.x !== this.quality.shadowSize) {
      shadow.mapSize.set(this.quality.shadowSize, this.quality.shadowSize);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.resize(this.width, this.height);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.quality.pixelRatio));
    this.renderer.setSize(width, height, false);
    this.fit();
  }

  private fit(): void {
    const scale = this.renderer.getPixelRatio() * this.governor.scale;
    this.post.configure(this.width * scale, this.height * scale, this.quality);
  }

  /** Lets the governor react to the last frame. */
  adapt(interval: number, work: number): void {
    if (this.governor.update(interval, work, this.timer.latest, interval / 1000)) this.fit();
  }

  /** Keeps the shadow map over the visible area. Moves in whole texels so that edges do not shimmer. */
  private followShadow(focus: Vector3): void {
    const texel = (SHADOW_REACH * 2) / this.quality.shadowSize;
    const x = Math.round(focus.x / texel) * texel;
    const z = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).addScaledVector(SUN_DIRECTION, 60);
  }

  render(rig: CameraRig): void {
    const { renderer, post, scene, overlay, timer } = this;
    this.followShadow(rig.focus);
    worldLight.uUp.value.set(0, 1, 0).transformDirection(rig.camera.matrixWorldInverse);
    worldLight.uSun.value.copy(SUN_DIRECTION).transformDirection(rig.camera.matrixWorldInverse);
    renderer.info.reset();
    timer.begin();
    renderer.setRenderTarget(post.target);
    renderer.render(scene, rig.camera);
    post.render();
    renderer.autoClear = false;
    renderer.render(overlay, rig.camera);
    renderer.autoClear = true;
    timer.end();
    this.counts.calls = renderer.info.render.calls;
    this.counts.triangles = renderer.info.render.triangles;
  }

  /** Compiles every shader and uploads every picture before the first frame, so that nothing stutters later. */
  async warmUp(rig: CameraRig): Promise<void> {
    this.renderer.setRenderTarget(this.post.target);
    await this.renderer.compileAsync(this.scene, rig.camera);
    this.renderer.setRenderTarget(null);
    await this.renderer.compileAsync(this.overlay, rig.camera);
    this.render(rig);
  }

  gpuName(): string {
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  dispose(): void {
    this.scene.traverse((node) => {
      const { customDepthMaterial } = node;
      customDepthMaterial?.dispose();
    });
    this.sun.shadow.map?.dispose();
    this.post.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
