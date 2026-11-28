import type { LevelDef, Obstacle } from './types';

/**
 * Plaza 01 — vertical slice.
 * Mundo 640 x 1000 (unidades): proporción vertical pensada para iPhone en portrait.
 * Portales: A/B arriba, C/D abajo (como la referencia). Olivo central, terraza de café arriba.
 */
const W = 640;
const H = 1000;
const WD = 50; // profundidad muro sup/inf
const SW = 24; // muro lateral

const gates = { A: [54, 140], B: [500, 586], C: [54, 140], D: [500, 586] } as const;

const walls: Obstacle[] = [
  { kind: 'rect', x: 0, y: 0, w: gates.A[0], h: WD, visual: 'wall' },
  { kind: 'rect', x: gates.A[1], y: 0, w: gates.B[0] - gates.A[1], h: WD, visual: 'wall' },
  { kind: 'rect', x: gates.B[1], y: 0, w: W - gates.B[1], h: WD, visual: 'wall' },
  { kind: 'rect', x: 0, y: H - WD, w: gates.C[0], h: WD, visual: 'wall' },
  { kind: 'rect', x: gates.C[1], y: H - WD, w: gates.D[0] - gates.C[1], h: WD, visual: 'wall' },
  { kind: 'rect', x: gates.D[1], y: H - WD, w: W - gates.D[1], h: WD, visual: 'wall' },
  { kind: 'rect', x: 0, y: WD, w: SW, h: H - 2 * WD, visual: 'wall' },
  { kind: 'rect', x: W - SW, y: WD, w: SW, h: H - 2 * WD, visual: 'wall' },
];

export const PLAZA_01: LevelDef = {
  id: 'plaza_01',
  name: 'Plaza',
  worldSize: { width: W, height: H },
  wallDepth: WD,
  sideWall: SW,
  obstacles: [
    ...walls,
    // terraza de café (arriba centro)
    { kind: 'rect', x: 230, y: WD, w: 180, h: 92, visual: 'cafe' },
    // jardinera superior izquierda / árbol en flor superior derecha
    { kind: 'rect', x: 168, y: 160, w: 60, h: 38, visual: 'planter' },
    { kind: 'rect', x: 440, y: 175, w: 64, h: 46, visual: 'blossomPlanter' },
    // olivo central con bancos curvos
    { kind: 'circle', x: 320, y: 520, r: 80, visual: 'olive' },
    // lateral izquierdo
    { kind: 'rect', x: SW, y: 130, w: 44, h: 100, visual: 'treePlanter' },
    { kind: 'rect', x: SW, y: 300, w: 22, h: 22, visual: 'bin' },
    { kind: 'rect', x: SW, y: 340, w: 30, h: 70, visual: 'benchV' },
    { kind: 'rect', x: SW, y: 720, w: 50, h: 90, visual: 'planter' },
    // lateral derecho
    { kind: 'rect', x: W - SW - 50, y: 420, w: 50, h: 96, visual: 'planter' },
    { kind: 'rect', x: W - SW - 30, y: 600, w: 30, h: 76, visual: 'benchV' },
    { kind: 'rect', x: W - SW - 22, y: 688, w: 22, h: 22, visual: 'bin' },
    { kind: 'rect', x: W - SW - 46, y: 760, w: 46, h: 100, visual: 'treePlanter' },
    // inferior
    { kind: 'rect', x: 180, y: H - WD - 62, w: 120, h: 62, visual: 'planter' },
    { kind: 'rect', x: 390, y: H - WD - 74, w: 70, h: 54, visual: 'blossomPlanter' },
    // farolas
    { kind: 'circle', x: 196, y: 112, r: 6, visual: 'lamp' },
    { kind: 'circle', x: 446, y: 124, r: 6, visual: 'lamp' },
    { kind: 'circle', x: 78, y: 612, r: 6, visual: 'lamp' },
    { kind: 'circle', x: 562, y: 566, r: 6, visual: 'lamp' },
    { kind: 'circle', x: 340, y: 862, r: 6, visual: 'lamp' },
  ],
  exits: [
    { id: 'A', side: 'top', x0: gates.A[0], x1: gates.A[1], color: 0x36ddf4, name: 'Cian' },
    { id: 'B', side: 'top', x0: gates.B[0], x1: gates.B[1], color: 0xffc93e, name: 'Amarilla' },
    { id: 'C', side: 'bottom', x0: gates.C[0], x1: gates.C[1], color: 0xff7a5c, name: 'Coral' },
    { id: 'D', side: 'bottom', x0: gates.D[0], x1: gates.D[1], color: 0x3d8bff, name: 'Azul' },
  ],
  spawnZones: [
    { x: 90, y: 260, w: 130, h: 400 },
    { x: 420, y: 260, w: 130, h: 400 },
    { x: 230, y: 230, w: 180, h: 110 },
    { x: 200, y: 640, w: 240, h: 150 },
  ],
  waves: [
    { start: 0, count: 70, duration: 8 },
    { start: 22, count: 90, duration: 10 },
    { start: 48, count: 110, duration: 12 },
    { start: 78, count: 130, duration: 14 },
  ],
  timeLimit: 210,
  toolBudget: { barriers: 3, arrows: 3 },
  objective: { kind: 'correct_exit', exitId: 'random' },
};
