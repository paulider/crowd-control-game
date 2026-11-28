import { distPointPoly, distPointSegment } from '../core/geom';
import type { ExitDef, LevelDef, Obstacle } from '../levels/types';

export const CELL = 8;
export const AGENT_RADIUS = 5;

/** Rejilla de navegación: obstáculos estáticos (inflados por el radio del agente) + barreras dinámicas. */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly w: number;
  readonly h: number;
  readonly staticBlocked: Uint8Array;
  /** Contador de barreras que ocupan cada celda. */
  readonly dynCount: Uint16Array;
  readonly blocked: Uint8Array;
  /** Distancia (en celdas, Chebyshev) a la celda bloqueada más cercana, saturada a 4. */
  readonly clearance: Uint8Array;
  readonly exitCells: number[][];
  version = 0;

  constructor(readonly level: LevelDef) {
    this.w = level.worldSize.width;
    this.h = level.worldSize.height;
    this.cols = Math.ceil(this.w / CELL);
    this.rows = Math.ceil(this.h / CELL);
    const n = this.cols * this.rows;
    this.staticBlocked = new Uint8Array(n);
    this.dynCount = new Uint16Array(n);
    this.blocked = new Uint8Array(n);
    this.clearance = new Uint8Array(n);
    for (const o of level.obstacles) this.rasterObstacle(o, AGENT_RADIUS);
    this.exitCells = level.exits.map((e) => this.computeExitCells(e));
    this.rebuild();
  }

  idx(c: number, r: number): number {
    return r * this.cols + c;
  }
  cellOf(x: number, y: number): number {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }
  isBlockedAt(x: number, y: number): boolean {
    const i = this.cellOf(x, y);
    return i < 0 || this.blocked[i] === 1;
  }
  isStaticBlockedAt(x: number, y: number): boolean {
    const i = this.cellOf(x, y);
    return i < 0 || this.staticBlocked[i] === 1;
  }

  private rasterObstacle(o: Obstacle, inflate: number): void {
    let minX: number, minY: number, maxX: number, maxY: number;
    if (o.kind === 'rect') {
      minX = o.x; minY = o.y; maxX = o.x + o.w; maxY = o.y + o.h;
    } else if (o.kind === 'circle') {
      minX = o.x - o.r; minY = o.y - o.r; maxX = o.x + o.r; maxY = o.y + o.r;
    } else {
      minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
      for (let i = 0; i < o.points.length; i += 2) {
        minX = Math.min(minX, o.points[i]); maxX = Math.max(maxX, o.points[i]);
        minY = Math.min(minY, o.points[i + 1]); maxY = Math.max(maxY, o.points[i + 1]);
      }
    }
    const c0 = Math.max(0, Math.floor((minX - inflate) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((maxX + inflate) / CELL));
    const r0 = Math.max(0, Math.floor((minY - inflate) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((maxY + inflate) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cx = (c + 0.5) * CELL;
        const cy = (r + 0.5) * CELL;
        let d: number;
        if (o.kind === 'rect') {
          const dx = Math.max(o.x - cx, 0, cx - (o.x + o.w));
          const dy = Math.max(o.y - cy, 0, cy - (o.y + o.h));
          d = Math.hypot(dx, dy);
        } else if (o.kind === 'circle') {
          d = Math.max(0, Math.hypot(cx - o.x, cy - o.y) - o.r);
        } else {
          d = distPointPoly(cx, cy, o.points);
        }
        if (d < inflate) this.staticBlocked[r * this.cols + c] = 1;
      }
    }
  }

  private computeExitCells(e: ExitDef): number[] {
    const out: number[] = [];
    const depth = 16;
    for (let r = 0; r < this.rows; r++) {
      const cy = (r + 0.5) * CELL;
      const inBand = e.side === 'top' ? cy < depth : cy > this.h - depth;
      if (!inBand) continue;
      for (let c = 0; c < this.cols; c++) {
        const cx = (c + 0.5) * CELL;
        if (cx < e.x0 || cx > e.x1) continue;
        const i = r * this.cols + c;
        if (!this.staticBlocked[i]) out.push(i);
      }
    }
    return out;
  }

  /** Celdas cubiertas por una barrera segmento (grosor + radio de agente). */
  segmentCells(ax: number, ay: number, bx: number, by: number, halfThick: number): number[] {
    const inflate = halfThick + AGENT_RADIUS;
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - inflate) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((Math.max(ax, bx) + inflate) / CELL));
    const r0 = Math.max(0, Math.floor((Math.min(ay, by) - inflate) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((Math.max(ay, by) + inflate) / CELL));
    const out: number[] = [];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (distPointSegment((c + 0.5) * CELL, (r + 0.5) * CELL, ax, ay, bx, by) < inflate) out.push(r * this.cols + c);
      }
    }
    return out;
  }

  addDynamic(cells: number[]): void {
    for (const i of cells) this.dynCount[i]++;
    this.rebuild();
  }
  removeDynamic(cells: number[]): void {
    for (const i of cells) if (this.dynCount[i] > 0) this.dynCount[i]--;
    this.rebuild();
  }

  rebuild(): void {
    const n = this.blocked.length;
    for (let i = 0; i < n; i++) this.blocked[i] = this.staticBlocked[i] || this.dynCount[i] > 0 ? 1 : 0;
    this.computeClearance();
    this.version++;
  }

  private computeClearance(): void {
    const { cols, rows, blocked, clearance } = this;
    const MAX = 4;
    clearance.fill(MAX);
    const q = new Int32Array(cols * rows);
    let head = 0, tail = 0;
    for (let i = 0; i < blocked.length; i++) if (blocked[i]) { clearance[i] = 0; q[tail++] = i; }
    while (head < tail) {
      const i = q[head++];
      const d = clearance[i];
      if (d + 1 >= MAX) continue;
      const c = i % cols, r = (i / cols) | 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const j = nr * cols + nc;
        if (clearance[j] > d + 1) { clearance[j] = d + 1; q[tail++] = j; }
      }
    }
  }

  /** Comprueba que todas las celdas libres alcanzan al menos una salida (sin bolsillos cerrados). */
  allFreeCellsReachExit(extraBlocked?: Set<number>): { ok: boolean; unreachable: number } {
    const { cols, rows, blocked } = this;
    const isB = (i: number) => blocked[i] === 1 || (extraBlocked !== undefined && extraBlocked.has(i));
    const seen = new Uint8Array(cols * rows);
    const q = new Int32Array(cols * rows);
    let head = 0, tail = 0;
    for (const cells of this.exitCells) for (const i of cells) if (!isB(i) && !seen[i]) { seen[i] = 1; q[tail++] = i; }
    while (head < tail) {
      const i = q[head++];
      const c = i % cols, r = (i / cols) | 0;
      if (c > 0) { const j = i - 1; if (!seen[j] && !isB(j)) { seen[j] = 1; q[tail++] = j; } }
      if (c < cols - 1) { const j = i + 1; if (!seen[j] && !isB(j)) { seen[j] = 1; q[tail++] = j; } }
      if (r > 0) { const j = i - cols; if (!seen[j] && !isB(j)) { seen[j] = 1; q[tail++] = j; } }
      if (r < rows - 1) { const j = i + cols; if (!seen[j] && !isB(j)) { seen[j] = 1; q[tail++] = j; } }
    }
    let unreachable = 0;
    for (let i = 0; i < seen.length; i++) if (!seen[i] && !isB(i)) unreachable++;
    return { ok: unreachable === 0, unreachable };
  }
}
