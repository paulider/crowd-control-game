import { CELL, NavGrid } from './grid';

const SQRT2 = Math.SQRT2;
const NB: [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, SQRT2], [-1, 1, SQRT2], [1, -1, SQRT2], [-1, -1, SQRT2],
];

/** Min-heap simple (índices con prioridad). */
class Heap {
  private items: number[] = [];
  private pri: number[] = [];
  get size(): number { return this.items.length; }
  push(i: number, p: number): void {
    const a = this.items, b = this.pri;
    a.push(i); b.push(p);
    let k = a.length - 1;
    while (k > 0) {
      const pk = (k - 1) >> 1;
      if (b[pk] <= b[k]) break;
      [a[pk], a[k]] = [a[k], a[pk]];
      [b[pk], b[k]] = [b[k], b[pk]];
      k = pk;
    }
  }
  pop(): number {
    const a = this.items, b = this.pri;
    const top = a[0];
    const li = a.pop()!, lp = b.pop()!;
    if (a.length > 0) {
      a[0] = li; b[0] = lp;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < a.length && b[l] < b[m]) m = l;
        if (r < a.length && b[r] < b[m]) m = r;
        if (m === k) break;
        [a[m], a[k]] = [a[k], a[m]];
        [b[m], b[k]] = [b[k], b[m]];
        k = m;
      }
    }
    return top;
  }
}

/** Campo de flujo (Dijkstra) hacia un conjunto de celdas objetivo. */
export class FlowField {
  readonly dist: Float32Array;
  readonly dirX: Float32Array;
  readonly dirY: Float32Array;

  constructor(readonly grid: NavGrid, readonly targets: number[]) {
    const n = grid.cols * grid.rows;
    this.dist = new Float32Array(n);
    this.dirX = new Float32Array(n);
    this.dirY = new Float32Array(n);
    this.compute();
  }

  compute(): void {
    const { cols, rows, blocked, clearance } = this.grid;
    const dist = this.dist;
    dist.fill(Infinity);
    const heap = new Heap();
    for (const t of this.targets) if (!blocked[t]) { dist[t] = 0; heap.push(t, 0); }
    while (heap.size > 0) {
      const i = heap.pop();
      const d = dist[i];
      const c = i % cols, r = (i / cols) | 0;
      for (const [dc, dr, w] of NB) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const j = nr * cols + nc;
        if (blocked[j]) continue;
        if (dc !== 0 && dr !== 0 && (blocked[r * cols + nc] || blocked[nr * cols + c])) continue;
        // Penalización suave cerca de paredes: aleja las rutas de esquinas.
        const cl = clearance[j];
        const pen = cl <= 1 ? 0.9 : cl === 2 ? 0.35 : 0;
        const nd = d + w * (1 + pen);
        if (nd < dist[j]) { dist[j] = nd; heap.push(j, nd); }
      }
    }
    // Dirección hacia el vecino de menor coste.
    const dirX = this.dirX, dirY = this.dirY;
    for (let i = 0; i < dist.length; i++) {
      dirX[i] = 0; dirY[i] = 0;
      if (blocked[i] || !isFinite(dist[i]) || dist[i] === 0) continue;
      const c = i % cols, r = (i / cols) | 0;
      let best = dist[i], bx = 0, by = 0;
      for (const [dc, dr] of NB) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const j = nr * cols + nc;
        if (blocked[j]) continue;
        if (dc !== 0 && dr !== 0 && (blocked[r * cols + nc] || blocked[nr * cols + c])) continue;
        if (dist[j] < best) { best = dist[j]; bx = dc; by = dr; }
      }
      const l = Math.hypot(bx, by) || 1;
      dirX[i] = bx / l; dirY[i] = by / l;
    }
    // Celdas objetivo: empujar hacia fuera del portal (hacia el borde del mundo).
    for (const t of this.targets) {
      const r = (t / cols) | 0;
      dirX[t] = 0;
      dirY[t] = r < rows / 2 ? -1 : 1;
    }
  }

  distAt(x: number, y: number): number {
    const i = this.grid.cellOf(x, y);
    return i < 0 ? Infinity : this.dist[i];
  }

  /** Dirección suavizada (bilineal) en una posición de mundo. */
  sample(x: number, y: number, out: { x: number; y: number }): boolean {
    const { cols, rows, blocked } = this.grid;
    const fx = x / CELL - 0.5, fy = y / CELL - 0.5;
    const c0 = Math.floor(fx), r0 = Math.floor(fy);
    const tx = fx - c0, ty = fy - r0;
    let sx = 0, sy = 0, sw = 0;
    for (let k = 0; k < 4; k++) {
      const c = c0 + (k & 1), r = r0 + (k >> 1);
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const i = r * cols + c;
      if (blocked[i] || !isFinite(this.dist[i])) continue;
      const w = ((k & 1) ? tx : 1 - tx) * ((k >> 1) ? ty : 1 - ty);
      sx += this.dirX[i] * w; sy += this.dirY[i] * w; sw += w;
    }
    const l = Math.hypot(sx, sy);
    if (sw <= 0 || l < 1e-4) {
      const i = this.grid.cellOf(x, y);
      if (i < 0 || !isFinite(this.dist[i])) return false;
      out.x = this.dirX[i]; out.y = this.dirY[i];
      return out.x !== 0 || out.y !== 0;
    }
    out.x = sx / l; out.y = sy / l;
    return true;
  }
}
