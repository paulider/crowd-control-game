export type ExitId = 'A' | 'B' | 'C' | 'D';
export const EXIT_IDS: ExitId[] = ['A', 'B', 'C', 'D'];

export type ObstacleVisual =
  | 'wall'
  | 'planter'
  | 'treePlanter'
  | 'blossomPlanter'
  | 'bench'
  | 'benchV'
  | 'cafe'
  | 'lamp'
  | 'olive'
  | 'bin';

export type Obstacle =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; visual: ObstacleVisual }
  | { kind: 'circle'; x: number; y: number; r: number; visual: ObstacleVisual }
  | { kind: 'poly'; points: number[]; visual: ObstacleVisual };

export interface ExitDef {
  id: ExitId;
  /** Lado del muro donde está el portal. */
  side: 'top' | 'bottom';
  /** Rango X del hueco del portal (coordenadas de mundo). */
  x0: number;
  x1: number;
  color: number;
  name: string;
}

export interface SpawnZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Wave {
  start: number; // s
  count: number;
  duration: number; // s
}

export interface LevelDef {
  id: string;
  name: string;
  worldSize: { width: number; height: number };
  /** Grosor del muro perimetral superior/inferior (profundidad del portal). */
  wallDepth: number;
  sideWall: number;
  obstacles: Obstacle[];
  exits: ExitDef[];
  spawnZones: SpawnZone[];
  waves: Wave[];
  timeLimit: number;
  toolBudget: { barriers: number; arrows: number };
  /** 'random' => depende de la semilla de la ronda. */
  objective: { kind: 'correct_exit'; exitId: ExitId | 'random' };
  locked?: boolean;
}
