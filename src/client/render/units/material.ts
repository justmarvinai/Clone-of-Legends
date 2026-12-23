import { MeshLambertMaterial, type Texture } from 'three';
import { useWorldLight } from '../light/world.ts';

export interface UnitMaterial extends MeshLambertMaterial {
  /** 0 to 1, whitens the whole figure for a moment after a hit. */
  flash: { value: number };
  /** Strength of the coloured rim while hovered. */
  hover: { value: number };
}

export interface UnitLook {
  /** Colour with shine in the alpha channel: around 0.5 metal, 1 glowing. */
  map?: Texture | null;
  normalMap?: Texture | null;
  /** World pieces change their colours at dusk. Figures keep theirs, so that they stay recognisable. */
  world?: boolean;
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
  outgoingLight += diffuseColor.rgb * glow * 2.6;
`;

/** A soft light from behind separates figures from the ground. */
const RIM = /* glsl */ `
  outgoingLight += rim * saturate(up + 0.55) * mix(vec3(0.42, 0.5, 0.95), vec3(0.95, 0.75, 0.5), day) * 0.55;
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
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = material.flash;
    shader.uniforms.uHover = material.hover;
    useWorldLight(shader, { tone: look.world, fog: look.world });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash;\nuniform float uHover;')
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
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
        /* glsl */ `${UNIT_FINISH}${look.world ? '' : RIM}
        outgoingLight += (0.12 + rim * 1.8) * uHover * vec3(1.0, 0.2, 0.1);
        outgoingLight = mix(outgoingLight, vec3(1.9, 1.75, 1.5), uFlash * 0.7);
        #include <opaque_fragment>`,
      );
  };
  // One program for all figures of the same kind.
  material.customProgramCacheKey = () =>
    `unit-${Boolean(look.map)}-${Boolean(look.normalMap)}-${Boolean(look.world)}`;
  return material;
}
