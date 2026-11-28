import { NavGrid } from '../navigation/grid';
import { FlowField } from '../navigation/flowfield';
import type { LevelDef } from './types';

/** Validación de navegabilidad de un nivel (usada en tests y en modo debug). */
export function validateLevel(level: LevelDef): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (level.exits.length !== 4) errors.push('El nivel debe tener 4 salidas');
  const total = level.waves.reduce((s, w) => s + w.count, 0);
  if (total <= 0) errors.push('Sin agentes');
  const grid = new NavGrid(level);
  grid.exitCells.forEach((cells, i) => {
    if (cells.length < 4) errors.push(`Salida ${level.exits[i].id}: hueco demasiado estrecho`);
  });
  const fields = grid.exitCells.map((c) => new FlowField(grid, c));
  for (const [zi, z] of level.spawnZones.entries()) {
    let free = 0, samples = 0;
    for (let y = z.y + 4; y < z.y + z.h; y += 8) {
      for (let x = z.x + 4; x < z.x + z.w; x += 8) {
        samples++;
        if (grid.isBlockedAt(x, y)) continue;
        free++;
        fields.forEach((f, e) => {
          if (!isFinite(f.distAt(x, y))) errors.push(`Spawn ${zi} (${x},${y}) no alcanza ${level.exits[e].id}`);
        });
      }
    }
    if (free / Math.max(1, samples) < 0.7) warnings.push(`Spawn ${zi} poco despejado`);
  }
  const reach = grid.allFreeCellsReachExit();
  if (reach.unreachable > 0) warnings.push(`${reach.unreachable} celdas libres aisladas`);
  return { errors: [...new Set(errors)].slice(0, 20), warnings };
}
