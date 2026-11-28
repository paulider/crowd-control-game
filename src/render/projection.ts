/**
 * Proyección oblicua cenital con ligera perspectiva lateral.
 * Simulación en plano (x, y); el render "levanta" la altura z hacia arriba.
 * Para z = 0 la transformación es lineal: sx = x, sy = y * K  (hit-tests exactos).
 */
export const K = 0.88; // compresión vertical del plano
export const Z = 0.8; // altura -> píxeles
export const PX = 0.00035; // inclinación de perspectiva por altura
export let CX = 400;

export function setCenterX(cx: number): void {
  CX = cx;
}

export function px(x: number, z = 0): number {
  return x + (x - CX) * z * PX;
}
export function py(y: number, z = 0): number {
  return y * K - z * Z;
}
/** Proyecta (x,y,z) a un array [sx, sy]. */
export function P(x: number, y: number, z = 0): [number, number] {
  return [px(x, z), py(y, z)];
}
export function poly(...pts: [number, number, number][]): number[] {
  const out: number[] = [];
  for (const [x, y, z] of pts) out.push(px(x, z), py(y, z));
  return out;
}
export function screenToWorld(sx: number, sy: number): { x: number; y: number } {
  return { x: sx, y: sy / K };
}
