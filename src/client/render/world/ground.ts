import { Mesh, MeshLambertMaterial, PlaneGeometry, Vector4 } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import type { Assets } from '../assets.ts';
import { useWorldLight } from '../light/world.ts';
import { NOISE } from '../noise.glsl.ts';
import { MARGIN } from './field.ts';
import { PLAZA_RADIUS, type Splat } from './splat.ts';

/** One repeat of the painted grounds covers this many units, see tools/forge/assets/ground.py. */
const TILE = 12;
export const GROUND_TEXTURES = [
  'ground_meadow',
  'ground_earth',
  'ground_paving',
  'ground_clay',
  'ground_plaza',
];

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
    uRect: { value: new Vector4(-width / 2, height / 2, 1 / width, -1 / height) },
  };
  material.onBeforeCompile = (shader) => {
    useWorldLight(shader, { tone: true, fog: true });
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uMeadow, uEarth, uPaving, uClay, uPlaza, uSplat;
        uniform vec4 uRect;
        ${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 spot = vWorld.xz;
        vec2 tile = vec2(spot.x, -spot.y) / ${TILE.toFixed(1)};
        vec4 share = texture2D(uSplat, (spot - uRect.xy) * uRect.zw);
        float broad = fbm(spot * 0.045);
        float mottled = fbm(spot * 0.16 + 31.0);

        vec4 meadow = texture2D(uMeadow, tile);
        // A second, turned sample hides the repeat of the painting.
        vec4 again = texture2D(uMeadow, mat2(0.8, 0.6, -0.6, 0.8) * tile * 0.73 + 0.37);
        meadow = mix(meadow, again, smoothstep(0.42, 0.58, mottled));
        meadow.rgb *= mix(vec3(0.74, 0.88, 0.80), vec3(1.34, 1.16, 0.86), smoothstep(0.3, 0.7, broad));
        vec4 earth = texture2D(uEarth, tile);
        earth.rgb *= 0.86 + 0.3 * mottled;
        vec4 paving = texture2D(uPaving, tile);
        vec4 clay = texture2D(uClay, tile * 1.15);

        // The higher ground wins, so earth fills the cracks before it covers the stones.
        vec4 weight = vec4(1.0, share.r * 1.3, share.b * 1.45, share.g * 1.7);
        weight.x = max(0.0, 1.0 - max(max(share.r, share.g), share.b) * 1.15);
        vec4 level = weight + vec4(meadow.a, earth.a, clay.a, paving.a) * 0.55 * step(0.01, weight);
        float top = max(max(level.x, level.y), max(level.z, level.w)) - 0.16;
        vec4 b = max(level - top, 0.0) * step(0.01, weight);
        b /= dot(b, vec4(1.0));
        vec3 painted = meadow.rgb * b.x + earth.rgb * b.y + clay.rgb * b.z + paving.rgb * b.w;

        vec4 plaza = texture2D(uPlaza, vec2(spot.x, -spot.y) / ${(PLAZA_RADIUS * 2).toFixed(1)} + 0.5);
        float inside = step(max(abs(spot.x), abs(spot.y)), ${(PLAZA_RADIUS - 0.05).toFixed(2)});
        painted = mix(painted, plaza.rgb, smoothstep(0.25, 0.75, plaza.a) * inside);

        // Far outside the lane the land sinks into shadow.
        vec2 beyond = smoothstep(vec2(0.0), vec2(${MARGIN.toFixed(1)}), abs(spot) - vec2(${(map.width / 2).toFixed(1)}, ${(map.height / 2).toFixed(1)}));
        painted *= 1.0 - 0.75 * max(beyond.x, beyond.y);
        diffuseColor.rgb = painted * share.a * (0.68 + 0.14 * mottled);`,
      );
  };
  const mesh = new Mesh(new PlaneGeometry(width, height).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return mesh;
}
