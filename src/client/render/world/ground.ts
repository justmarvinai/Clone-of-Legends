import { Mesh, MeshLambertMaterial, PlaneGeometry, Vector4 } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import type { Assets } from '../assets.ts';
import { useWorldLight } from '../light/world.ts';
import { NOISE } from '../noise.glsl.ts';
import { MARGIN } from './field.ts';
import { PLAZA_RADIUS, type Splat } from './splat.ts';
import { windTime } from './wind.ts';

/** One repeat of the painted grounds covers this many units, see tools/forge/assets/ground.py. */
const TILE = 12;
export const GROUND_TEXTURES = [
  'ground_meadow',
  'ground_earth',
  'ground_paving',
  'ground_clay',
  'ground_plaza',
  'ground_rock',
];

/** Grass as it grows on flat ground and on top of the rocks. */
const MEADOW = /* glsl */ `
vec4 meadowAt(sampler2D paint, vec2 spot, float broad, float mottled) {
  vec2 tile = vec2(spot.x, -spot.y) / ${TILE.toFixed(1)};
  vec4 meadow = texture2D(paint, tile);
  // A second, turned sample hides the repeat of the painting.
  vec4 again = texture2D(paint, mat2(0.8, 0.6, -0.6, 0.8) * tile * 0.73 + 0.37);
  meadow = mix(meadow, again, smoothstep(0.42, 0.58, mottled));
  meadow.rgb *= mix(vec3(0.74, 0.88, 0.80), vec3(1.34, 1.16, 0.86), smoothstep(0.3, 0.7, broad));
  return meadow;
}
/** Far outside the playable land everything sinks into shadow. */
float beyond(vec2 spot, vec2 half_) {
  vec2 out_ = smoothstep(vec2(0.0), vec2(${MARGIN.toFixed(1)}), abs(spot) - half_);
  return 1.0 - 0.8 * max(out_.x, out_.y);
}`;

const halfOf = (map: MapDef) => `vec2(${(map.width / 2).toFixed(1)}, ${(map.height / 2).toFixed(1)})`;

const WATER = /* glsl */ `
  float level = texture2D(uWater, (spot - uRect.xy) * uRect.zw).r;
  float depth = smoothstep(0.3, 0.72, level + (mottled - 0.5) * 0.4 + (meadow.a - 0.5) * 0.1);
  if (depth > 0.0) {
    vec2 drift = spot * 0.55 + vec2(uTime * 0.10, uTime * 0.07);
    float swell = noise(drift + noise(spot * 0.9 - uTime * 0.13) * 1.6);
    float ripple = noise(spot * 2.4 + vec2(-uTime * 0.35, uTime * 0.22) + swell * 2.0);
    // Clear at the edge, dark green in the middle.
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.62, 0.68, 0.66), vec3(0.20, 0.33, 0.35), depth), smoothstep(0.0, 0.25, depth));
    vec3 sky = mix(vec3(0.16, 0.20, 0.46), vec3(0.62, 0.52, 0.46), field_.r);
    // Broad soft reflection, thin crests that wander, and a wet line along the bank.
    float crest = smoothstep(0.045, 0.0, abs(swell - 0.5)) * smoothstep(0.35, 0.75, ripple);
    float bank = smoothstep(0.02, 0.12, depth) * smoothstep(0.34, 0.16, depth);
    glimmer = sky * depth * (0.10 + 0.16 * swell);
    glimmer += sky * (crest * 0.55 * depth + bank * (0.10 + 0.22 * ripple));
    glimmer += sky * smoothstep(0.86, 0.95, ripple) * depth * 1.3;
  }`;

/** The flat ground. Four paintings are mixed by weight and height, the sundial lies on top. */
export function createGround(map: MapDef, assets: Assets, splat: Splat): Mesh {
  const width = map.width + MARGIN * 2;
  const height = map.height + MARGIN * 2;
  const material = new MeshLambertMaterial();
  const uniforms = {
    uMeadow: { value: assets.texture('ground_meadow') },
    uEarth: { value: assets.texture('ground_earth') },
    uPaving: { value: assets.texture('ground_paving') },
    uClay: { value: assets.texture('ground_clay') },
    uPlaza: { value: assets.texture('ground_plaza') },
    uSplat: { value: splat.texture },
    uWater: { value: splat.water },
    uTime: windTime,
    uRect: { value: new Vector4(-width / 2, height / 2, 1 / width, -1 / height) },
  };
  material.onBeforeCompile = (shader) => {
    useWorldLight(shader, { tone: true, fog: true });
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uMeadow, uEarth, uPaving, uClay, uPlaza, uSplat, uWater;
        uniform vec4 uRect;
        uniform float uTime;
        ${NOISE}
        ${MEADOW}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 spot = vWorld.xz;
        vec2 tile = vec2(spot.x, -spot.y) / ${TILE.toFixed(1)};
        vec4 share = texture2D(uSplat, (spot - uRect.xy) * uRect.zw);
        float broad = fbm(spot * 0.045);
        float mottled = fbm(spot * 0.16 + 31.0);

        vec4 meadow = meadowAt(uMeadow, spot, broad, mottled);
        vec4 earth = texture2D(uEarth, tile);
        earth.rgb *= 0.86 + 0.3 * mottled;
        vec4 paving = texture2D(uPaving, tile);
        vec4 clay = texture2D(uClay, tile * 1.15);

        // The higher ground wins, so earth fills the cracks before it covers the stones.
        vec4 weight = vec4(1.0, share.r * 1.3, share.b * 1.45, share.g * 1.7);
        weight.x = max(0.0, 1.0 - max(max(share.r, share.g), share.b) * 1.15);
        vec4 level4 = weight + vec4(meadow.a, earth.a, clay.a, paving.a) * 0.55 * step(0.01, weight);
        float top = max(max(level4.x, level4.y), max(level4.z, level4.w)) - 0.16;
        vec4 b = max(level4 - top, 0.0) * step(0.01, weight);
        b /= dot(b, vec4(1.0));
        vec3 painted = meadow.rgb * b.x + earth.rgb * b.y + clay.rgb * b.z + paving.rgb * b.w;

        vec4 plaza = texture2D(uPlaza, vec2(spot.x, -spot.y) / ${(PLAZA_RADIUS * 2).toFixed(1)} + 0.5);
        float inside = step(max(abs(spot.x), abs(spot.y)), ${(PLAZA_RADIUS - 0.05).toFixed(2)});
        painted = mix(painted, plaza.rgb, smoothstep(0.25, 0.75, plaza.a) * inside);

        diffuseColor.rgb = painted * beyond(spot, ${halfOf(map)}) * share.a * (0.68 + 0.14 * mottled);
        vec3 glimmer = vec3(0.0);
        ${splat.water ? `vec4 field_ = fieldAt(spot);\n${WATER}` : ''}`,
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight += glimmer * (0.4 + 0.6 * field.b);\n#include <opaque_fragment>',
      );
  };
  material.customProgramCacheKey = () => `ground-${map.width}-${splat.water !== null}`;
  const mesh = new Mesh(new PlaneGeometry(width, height).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  // The rock covers most of it, so it comes last.
  mesh.renderOrder = 2;
  return mesh;
}

/** Layered rock on the sides, grass on every step that is flat enough. */
export function cliffMaterial(map: MapDef, assets: Assets): MeshLambertMaterial {
  const material = new MeshLambertMaterial();
  const uniforms = {
    uMeadow: { value: assets.texture('ground_meadow') },
    uRock: { value: assets.texture('ground_rock') },
  };
  material.onBeforeCompile = (shader) => {
    useWorldLight(shader, { tone: true, fog: true });
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDepth;\nvarying float vDepth;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uMeadow, uRock;
        varying float vDepth;
        ${NOISE}
        ${MEADOW}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 spot = vWorld.xz;
        vec3 face = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (face.y < 0.0) face = -face;
        float broad = fbm(spot * 0.045);
        float mottled = fbm(spot * 0.16 + 31.0);
        vec4 meadow = meadowAt(uMeadow, spot, broad, mottled);
        // The painting of the rock comes from the side the wall looks at.
        vec2 side = abs(face.xz) + 0.001;
        side = side * side * side;
        side /= side.x + side.y;
        float bend = (mottled - 0.5) * 1.4;
        vec4 rock = texture2D(uRock, vec2(spot.y, vWorld.y + bend) / 7.0) * side.x
          + texture2D(uRock, vec2(spot.x, vWorld.y + bend) / 7.0) * side.y;
        float grassy = smoothstep(0.66, 0.82, face.y + (meadow.a - 0.5) * 0.22 + (mottled - 0.5) * 0.3);
        // Darker at the foot, brighter toward the top.
        rock.rgb *= 0.55 + 0.45 * smoothstep(0.0, 1.5, vWorld.y);
        vec3 painted = mix(rock.rgb, meadow.rgb * (0.8 + 0.2 * smoothstep(0.6, 2.6, vWorld.y)), grassy);
        diffuseColor.rgb = painted * beyond(spot, ${halfOf(map)}) * (0.68 + 0.14 * mottled);`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `#include <normal_fragment_begin>
        // Half facets, half smooth: chiselled but not like paper.
        normal = normalize(mix(normal, normalize((viewMatrix * vec4(face, 0.0)).xyz), 0.55 * (1.0 - grassy)));`,
      );
  };
  material.customProgramCacheKey = () => `cliffs-${map.width}`;
  return material;
}
