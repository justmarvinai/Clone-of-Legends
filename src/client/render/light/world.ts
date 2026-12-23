import { Color, DataTexture, LinearFilter, RGBAFormat, Vector3, Vector4 } from 'three';

/** One white texel: full daylight, no lamps, everything visible. Used until a map brings its own field. */
function plainField(): DataTexture {
  const texture = new DataTexture(new Uint8Array([255, 0, 255, 255]), 1, 1, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Light of the world, shared by every material. The field texture says for every spot of the map how much
 * daylight there is (red), how strong lamps shine (green) and whether the team can see it (blue).
 */
export const worldLight = {
  uField: { value: plainField() },
  /** World x and z of the corner, then one over the size. */
  uFieldRect: { value: new Vector4(-0.5, -0.5, 1, 1) },
  uDawnSun: { value: new Color(1.0, 0.8, 0.52).multiplyScalar(1.75) },
  uDuskSun: { value: new Color(0.5, 0.62, 1.0).multiplyScalar(0.95) },
  uDawnSky: { value: new Color(0.56, 0.62, 0.86).multiplyScalar(0.78) },
  uDuskSky: { value: new Color(0.42, 0.45, 0.82).multiplyScalar(0.72) },
  uDawnGround: { value: new Color(0.62, 0.42, 0.27).multiplyScalar(0.62) },
  uDuskGround: { value: new Color(0.3, 0.26, 0.44).multiplyScalar(0.6) },
  uLamp: { value: new Color(1.0, 0.62, 0.26).multiplyScalar(1.9) },
  /** World up in view space. */
  uUp: { value: new Vector3(0, 1, 0) },
  /** Direction to the sun in view space. */
  uSun: { value: new Vector3(0, 1, 0) },
};

export const WORLD_LIGHT_PARS = /* glsl */ `
uniform sampler2D uField;
uniform vec4 uFieldRect;
uniform vec3 uDawnSun, uDuskSun, uDawnSky, uDuskSky, uDawnGround, uDuskGround, uLamp, uUp, uSun;
vec4 fieldAt(vec2 xz) { return texture2D(uField, (xz - uFieldRect.xy) * uFieldRect.zw); }
vec3 sunLight(float day) { return mix(uDuskSun, uDawnSun, day); }
vec3 skyLight(float up, float day) {
  return mix(mix(uDuskGround, uDawnGround, day), mix(uDuskSky, uDawnSky, day), up * 0.5 + 0.5);
}
/** At dusk colours lose warmth and drift toward slate and violet. */
vec3 duskTone(vec3 color, float day) {
  float grey = dot(color, vec3(0.3, 0.55, 0.15));
  vec3 cool = mix(vec3(grey), color, 0.6) * vec3(0.74, 0.86, 1.18);
  return mix(cool, color, day);
}
`;

interface Shader {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

/**
 * Replaces the light of a three.js Lambert material by the light of our world. The one directional light only
 * provides direction and shadow. The shader gets \`day\`, \`lamp\` and \`seen\` for its own use.
 */
export function useWorldLight(shader: Shader, options: { fog?: boolean; tone?: boolean } = {}): void {
  Object.assign(shader.uniforms, worldLight);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
    .replace(
      '#include <project_vertex>',
      /* glsl */ `#include <project_vertex>
      vec4 worldSpot = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        worldSpot = instanceMatrix * worldSpot;
      #endif
      vWorld = (modelMatrix * worldSpot).xyz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${WORLD_LIGHT_PARS}`)
    .replace(
      '#include <lights_fragment_begin>',
      /* glsl */ `
      vec4 field = fieldAt(vWorld.xz);
      float day = field.r;
      float lamp = field.g * (1.0 - day) * (1.0 - smoothstep(1.5, 6.0, vWorld.y));
      ${options.tone ? 'diffuseColor.rgb = duskTone(diffuseColor.rgb, day);' : ''}
      #include <lights_fragment_begin>
      reflectedLight.directDiffuse *= sunLight(day);
      float up = dot(normal, uUp);
      reflectedLight.indirectDiffuse = diffuseColor.rgb * (skyLight(up, day) + uLamp * lamp * (0.6 + 0.4 * up));`,
    );
  if (options.fog) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      float hidden = 1.0 - field.b;
      vec3 veiled = vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15))) * mix(vec3(0.30, 0.31, 0.50), vec3(0.42, 0.38, 0.44), day);
      outgoingLight = mix(outgoingLight, mix(outgoingLight * 0.34, veiled, 0.6), hidden);
      #include <opaque_fragment>`,
    );
  }
}
