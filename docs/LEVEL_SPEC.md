# LEVEL SPEC

Los niveles son datos TypeScript tipados (`src/levels/types.ts`). El motor es común; un nivel nuevo = un nuevo `LevelDef` + entrada en `src/levels/index.ts`.

```ts
interface LevelDef {
  id: string; name: string;
  worldSize: { width: number; height: number };
  wallDepth: number;            // profundidad de muros sup/inf (portales)
  sideWall: number;
  obstacles: Obstacle[];        // rect | circle | poly, cada uno con `visual`
  exits: ExitDef[];             // 4: { id, side: 'top'|'bottom', x0, x1, color, name }
  spawnZones: SpawnZone[];      // rectángulos
  waves: Wave[];                // { start, count, duration } en segundos
  timeLimit: number;
  toolBudget: { barriers: number; arrows: number };
  objective: { kind: 'correct_exit'; exitId: 'A'|'B'|'C'|'D'|'random' };
}
```

## Plaza 01 (`src/levels/plaza01.ts`)
- Mundo **640 × 1000** (vertical, pensado para iPhone en portrait).
- Portales: A x 54–140 y B x 500–586 (muro superior), C y D en las mismas X (muro inferior). Hueco real 86 u (≈76 u efectivas tras inflar por el radio del agente).
- Obstáculos: terraza de café (230,50,180×92), olivo central (320,520) r 80, 2 jardineras + 2 árboles en flor, 2 árboles en jardinera laterales, 2 bancos, 2 papeleras, 5 farolas (r 6), muros perimetrales.
- Spawns: laterales (90/420, 260, 130×400), superior central (230,230,180×110), inferior central (200,640,240×150).
- Oleadas 70/90/110/130 → 400. Límite 210 s. Presupuesto 3 barreras + 3 flechas. Objetivo aleatorio por semilla.

## Condiciones de navegabilidad (validadas en `validateLevel` + tests)
1. Cada salida tiene ≥ 4 celdas objetivo libres.
2. Cada punto libre de cada spawn alcanza **las 4** salidas.
3. Ninguna celda libre aislada.
4. Zonas de aproximación a portales (hueco ± 12 u, hasta 34 u delante del muro) no admiten herramientas.
5. Simulación sin herramientas con semilla fija: 400/400 resueltos, 0 atascos > 5 s.
