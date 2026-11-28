export type ToolKind = 'barrier' | 'arrow' | 'erase';

export const BARRIER_HALF_THICK = 5;
export const BARRIER_MIN = 30;
export const BARRIER_MAX = 220;
export const ARROW_RADIUS = 175;
/** Zona central donde quien acepta la flecha la sigue físicamente. */
export const ARROW_CORE = 110;
export const ARROW_MIN_DRAG = 16;
export const MAX_ARROW_SLOTS = 8;

export interface Barrier {
  id: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cells: number[];
}

export interface Arrow {
  id: number;
  slot: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Salida que la flecha "sugiere" en su centro (para color/feedback). */
  hintExit: number;
}

export interface Validation {
  ok: boolean;
  reason?: string;
}

/** Recorta un segmento a la longitud máxima manteniendo el origen. */
export function clampSegment(ax: number, ay: number, bx: number, by: number, max: number): [number, number] {
  const dx = bx - ax, dy = by - ay;
  const l = Math.hypot(dx, dy);
  if (l <= max) return [bx, by];
  return [ax + (dx / l) * max, ay + (dy / l) * max];
}
