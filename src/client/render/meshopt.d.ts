/** The types of three.js leave this one out. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** Returns the new index and the error it reached. */
    simplify(
      indices: Uint32Array,
      positions: Float32Array,
      stride: number,
      targetCount: number,
      targetError: number,
      flags?: readonly string[],
    ): [Uint32Array, number];
  };
}
