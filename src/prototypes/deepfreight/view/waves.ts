/** The swell, shared by the water shader and everything that floats. Keep WAVES and `waterHeight` in step with `WAVE_GLSL`. */
/** direction x, direction z, wavelength in metres, height in metres, speed in radians per second */
export const WAVES = [
  [0.8, 0.6, 26, 0.2, 0.9],
  [-0.5, 0.87, 15, 0.12, 1.25],
  [0.98, -0.2, 8, 0.05, 1.9],
] as const;

/** `rough` is about 0.7 for calm to 2 for a storm; read it from `sea.rough`. */
export const sea = { rough: 1 };

export function waterHeight(x: number, z: number, time: number): number {
  let y = 0;
  for (const [dx, dz, length, height, speed] of WAVES) y += Math.sin(((x * dx + z * dz) * Math.PI * 2) / length + time * speed) * height;
  return y * sea.rough;
}

/** `float waterHeight(vec2 p, float time, float rough)` */
export const WAVE_GLSL = `
float waterHeight(vec2 p, float time, float rough) {
  float y = 0.0;
${WAVES.map(([dx, dz, l, h, s]) => `  y += sin(dot(p, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)})) * ${((Math.PI * 2) / l).toFixed(5)} + time * ${s.toFixed(3)}) * ${h.toFixed(3)};`).join('\n')}
  return y * rough;
}`;
