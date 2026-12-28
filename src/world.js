// Shared world constants (kept free of three.js so terrain/tutorial can both use them)
export const SUN_AZ = 2.35, SUN_EL = 0.27;
export const START_YAW = SUN_AZ - 0.55;

/** World position `d` metres ahead of the start and `s` metres to the left of it. */
export function rel(d, s = 0) {
  const fx = Math.sin(START_YAW), fz = Math.cos(START_YAW), lx = Math.cos(START_YAW), lz = -Math.sin(START_YAW);
  return { x: fx * d + lx * s, z: fz * d + lz * s };
}

export const PLATEAU = { ...rel(215, -50), r: 28, h: 14 };
