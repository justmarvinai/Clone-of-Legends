import { MeshLambertMaterial, type Texture } from 'three';
import { useWorldLight } from '../light/world.ts';
import type { UnitLights } from './model.ts';

export interface UnitMaterial extends MeshLambertMaterial, UnitLights {
  /** Strength of everything that glows by itself. 0 is a lamp that has gone out. */
  power: { value: number };
}

export interface UnitLook {
  /** Colour with shine in the alpha channel: around 0.5 metal, 1 glowing. */
  map?: Texture | null;
  normalMap?: Texture | null;
  /** World pieces change their colours at dusk. Figures keep theirs, so that they stay recognisable. */
  world?: boolean;
  /** Drawn by a crowd: flash, hover and fade come per figure from the vertex shader. */
  crowd?: boolean;
}

/** Lines that turn base colour into the final look of a figure. Shared with the instanced minions. */
export const UNIT_FINISH = /* glsl */ `
  vec3 eye = normalize(vViewPosition);
  float edge = 1.0 - saturate(dot(normal, eye));
  float rim = edge * edge * edge;
  vec3 mirrored = reflect(-eye, normal);
  float lookUp = dot(mirrored, uUp);
  // Metal mirrors a simple sky: bright band above the horizon, dark below.
  float band = smoothstep(-0.25, 0.5, lookUp) * (1.0 - 0.45 * smoothstep(0.55, 1.0, lookUp));
  float glint = pow(saturate(dot(mirrored, uSun)), 22.0);
  float metal = smoothstep(0.25, 0.5, shine) * (1.0 - glow);
  outgoingLight += diffuseColor.rgb * metal * (band * 0.8 * skyLight(1.0, day) * 2.2 + glint * 3.2 * sunLight(day));
  outgoingLight += diffuseColor.rgb * glow * 2.6 * uPower;
  // Without power even the stone looks cold.
  outgoingLight *= 0.5 + 0.5 * uPower;
`;

/** Figures come and go in a pattern of small dots, which needs no sorting. */
export const DISSOLVE = /* glsl */ `
  if (uFade < 0.995 && uFade < fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.0058))))) discard;
`;

/** A soft light from behind separates figures from the ground. */
const RIM = /* glsl */ `
  outgoingLight += rim * saturate(up + 0.55) * mix(vec3(0.42, 0.5, 0.95), vec3(0.95, 0.75, 0.5), day) * 0.55;
`;

const OWN_LIGHTS = `#include <common>
uniform float uFlash;
uniform float uHover;
uniform float uFade;
uniform float uPower;`;

const CROWD_LIGHTS = `#include <common>
varying vec3 vLights;
#define uFlash vLights.x
#define uHover vLights.y
#define uFade vLights.z
#define uPower 1.0`;

/** Light stone in full sun stays stone. Without this, walls facing the low sun would glow like lamps. */
const CALM_SUN = /* glsl */ `
  float peak = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
  outgoingLight *= mix(1.0, (0.85 + max(0.0, peak - 0.85) * 0.25) / max(peak, 0.85), 1.0 - glow);
`;

/** Painted material of one figure. Each figure has its own, so that it can flash alone. */
export function unitMaterial(look: UnitLook = {}): UnitMaterial {
  const material = new MeshLambertMaterial({
    map: look.map ?? null,
    normalMap: look.normalMap ?? null,
    vertexColors: !look.map,
  }) as UnitMaterial;
  material.flash = { value: 0 };
  material.hover = { value: 0 };
  material.fade = { value: 1 };
  material.power = { value: 1 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = material.flash;
    shader.uniforms.uHover = material.hover;
    shader.uniforms.uFade = material.fade;
    shader.uniforms.uPower = material.power;
    useWorldLight(shader, { tone: look.world, fog: look.world });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', look.crowd ? CROWD_LIGHTS : OWN_LIGHTS)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `${DISSOLVE}
        float shine = 0.0;
        #ifdef USE_MAP
          vec4 painted = texture2D(map, vMapUv);
          diffuseColor.rgb *= painted.rgb;
          shine = painted.a;
        #endif
        float glow = smoothstep(0.8, 0.95, shine);`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `${UNIT_FINISH}${look.world ? CALM_SUN : RIM}
        outgoingLight += (0.12 + rim * 1.8) * uHover * vec3(1.0, 0.2, 0.1);
        // A hit lights the figure up but keeps its shapes readable.
        outgoingLight = mix(outgoingLight, outgoingLight * 1.9 + vec3(0.42, 0.36, 0.26), uFlash * 0.8);
        outgoingLight += rim * uFlash * vec3(1.5, 1.25, 0.85);
        #include <opaque_fragment>`,
      );
  };
  // One program for all figures of the same kind.
  material.customProgramCacheKey = () =>
    `unit-${[look.map, look.normalMap, look.world, look.crowd].map(Boolean).join('-')}`;
  return material;
}
