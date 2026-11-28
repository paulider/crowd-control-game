import { Rng, hashSeed } from '../core/rng';
import { distPointSegment } from '../core/geom';
import type { ExitId, LevelDef } from '../levels/types';
import { EXIT_IDS } from '../levels/types';
import { AGENT_RADIUS, CELL, NavGrid } from '../navigation/grid';
import { FlowField } from '../navigation/flowfield';
import {
  ARROW_CORE, ARROW_MIN_DRAG, ARROW_RADIUS, BARRIER_HALF_THICK, BARRIER_MAX, BARRIER_MIN, MAX_ARROW_SLOTS,
  clampSegment, type Arrow, type Barrier, type Validation,
} from '../tools/tools';

export const SIM_HZ = 30;
export const DT = 1 / SIM_HZ;

export const AgentState = {
  Pending: 0,
  Active: 1,
  ExitCorrect: 2,
  ExitWrong: 3,
} as const;

export type Phase = 'ready' | 'running' | 'paused' | 'finished';

export interface ArrivalEvent {
  exit: number;
  correct: boolean;
  x: number;
  y: number;
  t: number;
}

export interface SimStats {
  total: number;
  spawned: number;
  active: number;
  correct: number;
  wrong: number;
  pending: number;
  perExit: number[];
  score: number;
  wave: number;
  waves: number;
  time: number;
  stuckOver2s: number;
  stuckOver5s: number;
  recoveries: number;
  maxStuck: number;
}

const ARROW_CHECK_EVERY = 6; // ticks
const SEP_DIST = AGENT_RADIUS * 2 + 1.5;
const HASH = 16;

export class Simulation {
  readonly level: LevelDef;
  readonly grid: NavGrid;
  fields: FlowField[] = [];
  readonly seed: number;
  readonly correctExit: number;
  readonly total: number;

  phase: Phase = 'ready';
  time = 0;
  tick = 0;

  // ---- agentes (SoA) ----
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly speed: Float32Array;
  readonly target: Uint8Array;
  readonly pref: Uint8Array;
  readonly state: Uint8Array;
  readonly spawnAt: Float32Array;
  readonly bornAt: Float32Array;
  readonly seen: Uint8Array;
  readonly cooldown: Float32Array;
  /** Intentos de lectura por agente y slot de flecha (8 slots). */
  readonly arrowTries: Uint8Array;
  /** Slot de la flecha que el agente sigue físicamente (255 = ninguna) y tiempo restante. */
  readonly follow: Uint8Array;
  readonly followT: Float32Array;
  readonly compliance: Float32Array;
  readonly stuckT: Float32Array;
  readonly progMark: Float32Array;
  readonly progT: Float32Array;
  readonly ghostT: Float32Array;
  readonly maxStuck: Float32Array;
  readonly variant: Uint16Array;
  readonly walkPhase: Float32Array;
  private spawnOrder: number[] = [];
  private spawnCursor = 0;

  // ---- herramientas ----
  barriers: Barrier[] = [];
  arrows: Arrow[] = [];
  private nextToolId = 1;
  toolsVersion = 0;

  // ---- eventos / stats ----
  arrivals: ArrivalEvent[] = [];
  correct = 0;
  wrong = 0;
  perExit = [0, 0, 0, 0];
  recoveries = 0;

  private rng: Rng;
  private hashHead: Int32Array;
  private hashNext: Int32Array;
  private hashCols: number;
  private hashRows: number;
  private baseUnreachable: number;

  constructor(level: LevelDef, seed: number) {
    this.level = level;
    this.seed = seed >>> 0;
    this.rng = new Rng(hashSeed(level.id) ^ this.seed);
    this.grid = new NavGrid(level);
    this.baseUnreachable = this.grid.allFreeCellsReachExit().unreachable;
    this.rebuildFields();

    const obj = level.objective.exitId;
    this.correctExit = obj === 'random' ? this.rng.int(4) : EXIT_IDS.indexOf(obj);

    this.total = level.waves.reduce((s, w) => s + w.count, 0);
    const n = this.total;
    this.x = new Float32Array(n); this.y = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.speed = new Float32Array(n);
    this.target = new Uint8Array(n); this.pref = new Uint8Array(n);
    this.state = new Uint8Array(n);
    this.spawnAt = new Float32Array(n); this.bornAt = new Float32Array(n);
    this.seen = new Uint8Array(n); this.cooldown = new Float32Array(n);
    this.arrowTries = new Uint8Array(n * 8);
    this.follow = new Uint8Array(n).fill(255); this.followT = new Float32Array(n);
    this.compliance = new Float32Array(n);
    this.stuckT = new Float32Array(n); this.progMark = new Float32Array(n);
    this.progT = new Float32Array(n); this.ghostT = new Float32Array(n);
    this.maxStuck = new Float32Array(n);
    this.variant = new Uint16Array(n); this.walkPhase = new Float32Array(n);

    this.hashCols = Math.ceil(this.grid.w / HASH);
    this.hashRows = Math.ceil(this.grid.h / HASH);
    this.hashHead = new Int32Array(this.hashCols * this.hashRows);
    this.hashNext = new Int32Array(n);

    this.planCrowd();
  }

  get correctExitId(): ExitId {
    return EXIT_IDS[this.correctExit];
  }

  // =====================================================================
  // Preparación de la multitud
  // =====================================================================
  private planCrowd(): void {
    const n = this.total;
    // Preferencias equilibradas: ~25 % por puerta.
    const prefs: number[] = [];
    for (let i = 0; i < n; i++) prefs.push(i % 4);
    this.rng.shuffle(prefs);
    let k = 0;
    for (const w of this.level.waves) {
      for (let j = 0; j < w.count; j++) {
        const t = w.start + (w.count > 1 ? (j / (w.count - 1)) * w.duration : 0) + this.rng.range(-0.25, 0.25);
        this.spawnAt[k] = Math.max(0, t);
        this.pref[k] = prefs[k];
        this.target[k] = prefs[k];
        this.speed[k] = this.rng.range(38, 52);
        this.compliance[k] = this.rng.next() < 0.05 ? 0 : this.rng.range(0.86, 1);
        this.variant[k] = this.rng.int(65536);
        this.walkPhase[k] = this.rng.next() * Math.PI * 2;
        this.state[k] = AgentState.Pending;
        k++;
      }
    }
    this.spawnOrder = Array.from({ length: n }, (_, i) => i).sort((a, b) => this.spawnAt[a] - this.spawnAt[b]);
  }

  private rebuildFields(): void {
    if (this.fields.length === 0) {
      this.fields = this.grid.exitCells.map((cells) => new FlowField(this.grid, cells));
    } else {
      for (const f of this.fields) f.compute();
    }
    for (const a of this.arrows) a.hintExit = this.bestExitForDirection(a.x, a.y, a.dx, a.dy, -1);
  }

  // =====================================================================
  // Control de ronda
  // =====================================================================
  play(): void {
    if (this.phase === 'ready' || this.phase === 'paused') this.phase = 'running';
  }
  pause(): void {
    if (this.phase === 'running') this.phase = 'paused';
  }

  waveIndex(): number {
    let w = 0;
    this.level.waves.forEach((wv, i) => { if (this.time >= wv.start) w = i + 1; });
    return Math.max(1, w);
  }

  stats(): SimStats {
    let active = 0, spawned = 0, ms = 0;
    let s2 = 0, s5 = 0;
    for (let i = 0; i < this.total; i++) {
      if (this.state[i] !== AgentState.Pending) spawned++;
      if (this.state[i] === AgentState.Active) active++;
      if (this.maxStuck[i] > 2) s2++;
      if (this.maxStuck[i] > 5) s5++;
      if (this.maxStuck[i] > ms) ms = this.maxStuck[i];
    }
    return {
      total: this.total, spawned, active,
      correct: this.correct, wrong: this.wrong,
      pending: this.total - this.correct - this.wrong,
      perExit: [...this.perExit],
      score: Math.round((this.correct / this.total) * 100) / 10,
      wave: this.waveIndex(), waves: this.level.waves.length,
      time: this.time,
      stuckOver2s: s2, stuckOver5s: s5, recoveries: this.recoveries, maxStuck: ms,
    };
  }

  // =====================================================================
  // Paso fijo
  // =====================================================================
  step(): void {
    if (this.phase !== 'running') return;
    this.time += DT;
    this.tick++;
    this.spawnDue();
    this.buildHash();
    const n = this.total;
    const tmp = { x: 0, y: 0 };
    const H = this.grid.h;
    for (let i = 0; i < n; i++) {
      if (this.state[i] !== AgentState.Active) continue;
      if (this.cooldown[i] > 0) this.cooldown[i] -= DT;
      if (this.ghostT[i] > 0) this.ghostT[i] -= DT;

      if ((this.tick + i) % ARROW_CHECK_EVERY === 0 && this.arrows.length > 0) this.checkArrows(i);

      let px = this.x[i], py = this.y[i];
      // Destino alcanzable?
      let field = this.fields[this.target[i]];
      if (!isFinite(field.distAt(px, py)) && !this.grid.isBlockedAt(px, py)) {
        const alt = this.nearestReachableExit(px, py);
        if (alt >= 0) { this.target[i] = alt; field = this.fields[alt]; }
      }

      let dx = 0, dy = 0;
      let escaping = false;
      if (this.grid.isBlockedAt(px, py)) {
        // Una barrera ha caído encima: salir caminando a la celda libre más cercana.
        const esc = this.nearestFreeCell(px, py);
        if (esc) { dx = esc.x - px; dy = esc.y - py; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; escaping = true; }
      } else if (field.sample(px, py, tmp)) {
        dx = tmp.x; dy = tmp.y;
        // Seguir físicamente la flecha aceptada mientras se está en su zona central.
        if (this.followT[i] > 0) {
          this.followT[i] -= DT;
          const a = this.arrowBySlot(this.follow[i]);
          if (a && Math.hypot(px - a.x, py - a.y) < ARROW_CORE) {
            const bx = dx * 0.4 + a.dx * 0.6, by = dy * 0.4 + a.dy * 0.6;
            const bl = Math.hypot(bx, by);
            if (bl > 0.2) { dx = bx / bl; dy = by / bl; }
          }
        }
      }

      // Separación local
      let sx = 0, sy = 0;
      if (this.ghostT[i] <= 0) {
        const hc = Math.floor(px / HASH), hr = Math.floor(py / HASH);
        for (let rr = hr - 1; rr <= hr + 1; rr++) {
          if (rr < 0 || rr >= this.hashRows) continue;
          for (let cc = hc - 1; cc <= hc + 1; cc++) {
            if (cc < 0 || cc >= this.hashCols) continue;
            for (let j = this.hashHead[rr * this.hashCols + cc]; j !== -1; j = this.hashNext[j]) {
              if (j === i) continue;
              const ox = px - this.x[j], oy = py - this.y[j];
              const d2 = ox * ox + oy * oy;
              if (d2 >= SEP_DIST * SEP_DIST * 1.6 || d2 < 1e-6) continue;
              const d = Math.sqrt(d2);
              const f = (SEP_DIST * 1.26 - d) / (SEP_DIST * 1.26);
              sx += (ox / d) * f; sy += (oy / d) * f;
            }
          }
        }
      }

      const sp = this.speed[i];
      // Frenado por densidad delante (reduce empujones)
      const desX = dx * sp + sx * sp * 0.9;
      const desY = dy * sp + sy * sp * 0.9;
      const a = 0.22;
      let nvx = this.vx[i] + (desX - this.vx[i]) * a;
      let nvy = this.vy[i] + (desY - this.vy[i]) * a;
      const vl = Math.hypot(nvx, nvy);
      const vmax = sp * 1.15;
      if (vl > vmax) { nvx *= vmax / vl; nvy *= vmax / vl; }

      // Movimiento con deslizamiento sobre paredes
      let nx = px + nvx * DT, ny = py + nvy * DT;
      if (!escaping && this.grid.isBlockedAt(nx, ny)) {
        if (!this.grid.isBlockedAt(nx, py)) { ny = py; nvy *= 0.3; }
        else if (!this.grid.isBlockedAt(px, ny)) { nx = px; nvx *= 0.3; }
        else { nx = px; ny = py; nvx *= -0.2; nvy *= -0.2; }
      }
      this.x[i] = nx; this.y[i] = ny; this.vx[i] = nvx; this.vy[i] = nvy;
      this.walkPhase[i] += Math.hypot(nvx, nvy) * DT * 0.32;

      // Llegada
      const ex = this.level.exits;
      for (let e = 0; e < 4; e++) {
        const g = ex[e];
        if (nx < g.x0 - 2 || nx > g.x1 + 2) continue;
        if ((g.side === 'top' && ny < 18) || (g.side === 'bottom' && ny > H - 18)) {
          this.exitAgent(i, e);
          break;
        }
      }
      if (this.state[i] !== AgentState.Active) continue;

      // Detección de atasco: progreso en distancia al objetivo
      this.progT[i] += DT;
      if (this.progT[i] >= 1) {
        const d = this.fields[this.target[i]].distAt(nx, ny) * CELL;
        if (!(d < this.progMark[i] - 6)) {
          this.stuckT[i] += this.progT[i];
          if (this.stuckT[i] > this.maxStuck[i]) this.maxStuck[i] = this.stuckT[i];
          if (this.stuckT[i] >= 2 && this.ghostT[i] <= 0) {
            // Recuperación: atravesar suavemente a otros peatones (nunca obstáculos) durante 1.2 s
            this.ghostT[i] = 1.2;
            this.recoveries++;
          }
        } else {
          this.stuckT[i] = 0;
        }
        this.progMark[i] = isFinite(d) ? d : 1e9;
        this.progT[i] = 0;
      }
    }
    this.relaxOverlaps();
    this.checkEnd();
  }

  private spawnDue(): void {
    while (this.spawnCursor < this.spawnOrder.length) {
      const i = this.spawnOrder[this.spawnCursor];
      if (this.spawnAt[i] > this.time) break;
      this.spawnCursor++;
      this.placeAgent(i);
    }
  }

  private placeAgent(i: number): void {
    const zones = this.level.spawnZones;
    const areas = zones.map((z) => z.w * z.h);
    const tot = areas.reduce((a, b) => a + b, 0);
    let bestX = 0, bestY = 0, bestD = -1;
    for (let tries = 0; tries < 14; tries++) {
      let r = this.rng.next() * tot, zi = 0;
      while (r > areas[zi] && zi < zones.length - 1) { r -= areas[zi]; zi++; }
      const z = zones[zi];
      const x = z.x + this.rng.next() * z.w, y = z.y + this.rng.next() * z.h;
      if (this.grid.isBlockedAt(x, y)) continue;
      let dmin = 1e9;
      for (let j = 0; j < this.total; j++) {
        if (this.state[j] !== AgentState.Active) continue;
        const d = Math.hypot(this.x[j] - x, this.y[j] - y);
        if (d < dmin) dmin = d;
      }
      if (dmin > bestD) { bestD = dmin; bestX = x; bestY = y; }
      if (dmin > SEP_DIST * 1.4) break;
    }
    if (bestD < 0) { const z = zones[0]; bestX = z.x + z.w / 2; bestY = z.y + z.h / 2; }
    this.x[i] = bestX; this.y[i] = bestY;
    this.vx[i] = 0; this.vy[i] = 0;
    this.state[i] = AgentState.Active;
    this.bornAt[i] = this.time;
    this.progMark[i] = 1e9; this.progT[i] = this.rng.next();
    // Si su puerta es inalcanzable desde aquí, elegir la alcanzable más cercana.
    if (!isFinite(this.fields[this.target[i]].distAt(bestX, bestY))) {
      const alt = this.nearestReachableExit(bestX, bestY);
      if (alt >= 0) this.target[i] = alt;
    }
  }

  private exitAgent(i: number, e: number): void {
    const ok = e === this.correctExit;
    this.state[i] = ok ? AgentState.ExitCorrect : AgentState.ExitWrong;
    if (ok) this.correct++; else this.wrong++;
    this.perExit[e]++;
    this.arrivals.push({ exit: e, correct: ok, x: this.x[i], y: this.y[i], t: this.time });
    if (this.arrivals.length > 256) this.arrivals.splice(0, this.arrivals.length - 256);
  }

  private checkEnd(): void {
    if (this.time >= this.level.timeLimit) { this.phase = 'finished'; return; }
    if (this.spawnCursor < this.spawnOrder.length) return;
    for (let i = 0; i < this.total; i++) if (this.state[i] === AgentState.Active) return;
    this.phase = 'finished';
  }

  private buildHash(): void {
    this.hashHead.fill(-1);
    for (let i = 0; i < this.total; i++) {
      if (this.state[i] !== AgentState.Active) continue;
      const c = Math.min(this.hashCols - 1, Math.max(0, Math.floor(this.x[i] / HASH)));
      const r = Math.min(this.hashRows - 1, Math.max(0, Math.floor(this.y[i] / HASH)));
      const h = r * this.hashCols + c;
      this.hashNext[i] = this.hashHead[h];
      this.hashHead[h] = i;
    }
  }

  /** Corrección posicional suave: evita solapes visibles sin atravesar obstáculos. */
  private relaxOverlaps(): void {
    this.buildHash();
    const min = AGENT_RADIUS * 1.7;
    for (let i = 0; i < this.total; i++) {
      if (this.state[i] !== AgentState.Active || this.ghostT[i] > 0) continue;
      const hc = Math.floor(this.x[i] / HASH), hr = Math.floor(this.y[i] / HASH);
      for (let rr = hr - 1; rr <= hr + 1; rr++) {
        if (rr < 0 || rr >= this.hashRows) continue;
        for (let cc = hc - 1; cc <= hc + 1; cc++) {
          if (cc < 0 || cc >= this.hashCols) continue;
          for (let j = this.hashHead[rr * this.hashCols + cc]; j !== -1; j = this.hashNext[j]) {
            if (j <= i || this.ghostT[j] > 0) continue;
            const ox = this.x[i] - this.x[j], oy = this.y[i] - this.y[j];
            const d2 = ox * ox + oy * oy;
            if (d2 >= min * min || d2 < 1e-8) continue;
            const d = Math.sqrt(d2);
            const push = (min - d) * 0.25;
            const ux = ox / d, uy = oy / d;
            const ix = this.x[i] + ux * push, iy = this.y[i] + uy * push;
            const jx = this.x[j] - ux * push, jy = this.y[j] - uy * push;
            if (!this.grid.isBlockedAt(ix, iy)) { this.x[i] = ix; this.y[i] = iy; }
            if (!this.grid.isBlockedAt(jx, jy)) { this.x[j] = jx; this.y[j] = jy; }
          }
        }
      }
    }
  }

  private nearestReachableExit(x: number, y: number): number {
    let best = -1, bd = Infinity;
    for (let e = 0; e < 4; e++) {
      const d = this.fields[e].distAt(x, y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private nearestFreeCell(x: number, y: number): { x: number; y: number } | null {
    const g = this.grid;
    const c0 = Math.floor(x / CELL), r0 = Math.floor(y / CELL);
    let best: { x: number; y: number } | null = null, bd = Infinity;
    for (let rad = 1; rad <= 5 && !best; rad++) {
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const c = c0 + dc, r = r0 + dr;
        if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) continue;
        if (g.blocked[r * g.cols + c]) continue;
        const cx = (c + 0.5) * CELL, cy = (r + 0.5) * CELL;
        const d = Math.hypot(cx - x, cy - y);
        if (d < bd) { bd = d; best = { x: cx, y: cy }; }
      }
    }
    return best;
  }

  // =====================================================================
  // Flechas: influencia sobre la decisión de salida
  // =====================================================================
  private checkArrows(i: number): void {
    if (this.cooldown[i] > 0) return;
    const px = this.x[i], py = this.y[i];
    for (const a of this.arrows) {
      const bit = 1 << a.slot;
      if (this.seen[i] & bit) continue;
      const d = Math.hypot(px - a.x, py - a.y);
      if (d > ARROW_RADIUS) continue;
      // Hasta 3 lecturas por flecha; al aceptar (o agotar intentos) queda fijada => sin oscilaciones.
      const ti = i * 8 + a.slot;
      this.arrowTries[ti]++;
      if (this.arrowTries[ti] >= 3) this.seen[i] |= bit;
      const p = this.compliance[i] * (1 - 0.3 * (d / ARROW_RADIUS));
      if (this.rng.next() >= p) continue;
      this.seen[i] |= bit;
      const best = this.bestExitForDirection(px, py, a.dx, a.dy, 0.05);
      if (best >= 0) {
        if (best !== this.target[i]) {
          this.target[i] = best;
          this.stuckT[i] = 0;
          this.progMark[i] = 1e9;
        }
        this.follow[i] = a.slot;
        this.followT[i] = 1.6;
        this.cooldown[i] = 1.2;
      }
      return;
    }
  }

  private arrowBySlot(slot: number): Arrow | undefined {
    for (const a of this.arrows) if (a.slot === slot) return a;
    return undefined;
  }

  /** Salida alcanzable cuyo camino desde (x,y) arranca más alineado con (dx,dy). */
  bestExitForDirection(x: number, y: number, dx: number, dy: number, minDot: number): number {
    const tmp = { x: 0, y: 0 };
    let best = -1, bd = minDot;
    for (let e = 0; e < 4; e++) {
      const f = this.fields[e];
      if (!isFinite(f.distAt(x, y))) continue;
      if (!f.sample(x, y, tmp)) continue;
      const dot = tmp.x * dx + tmp.y * dy;
      if (dot > bd) { bd = dot; best = e; }
    }
    return best;
  }

  // =====================================================================
  // Herramientas
  // =====================================================================
  barrierCount(): number { return this.barriers.length; }
  arrowCount(): number { return this.arrows.length; }

  private gateApproachHit(x: number, y: number): boolean {
    const H = this.grid.h, depth = this.level.wallDepth + 34;
    for (const g of this.level.exits) {
      if (x < g.x0 - 12 || x > g.x1 + 12) continue;
      if (g.side === 'top' && y < depth) return true;
      if (g.side === 'bottom' && y > H - depth) return true;
    }
    return false;
  }

  validateBarrier(ax: number, ay: number, bx: number, by: number, ignoreId = -1): Validation & { bx: number; by: number; cells: number[] } {
    [bx, by] = clampSegment(ax, ay, bx, by, BARRIER_MAX);
    const len = Math.hypot(bx - ax, by - ay);
    const base = { bx, by, cells: [] as number[] };
    if (len < BARRIER_MIN) return { ...base, ok: false, reason: 'Demasiado corta' };
    const W = this.grid.w, H = this.grid.h;
    const steps = Math.ceil(len / 4);
    let inStatic = 0;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (x < 0 || y < 0 || x > W || y > H) return { ...base, ok: false, reason: 'Fuera del escenario' };
      if (this.gateApproachHit(x, y)) return { ...base, ok: false, reason: 'Bloquea un portal' };
      if (this.grid.isStaticBlockedAt(x, y)) inStatic++;
    }
    if (inStatic / (steps + 1) > 0.25) return { ...base, ok: false, reason: 'Sobre un obstáculo' };
    const cells = this.grid.segmentCells(ax, ay, bx, by, BARRIER_HALF_THICK);
    // Celdas que quedarían bloqueadas (sin contar la propia barrera si se está moviendo).
    const extra = new Set<number>(cells);
    let ignored: Barrier | undefined;
    if (ignoreId >= 0) {
      ignored = this.barriers.find((b) => b.id === ignoreId);
      if (ignored) this.grid.removeDynamic(ignored.cells);
    }
    const before = this.grid.allFreeCellsReachExit().unreachable;
    const after = this.grid.allFreeCellsReachExit(extra).unreachable;
    if (ignored) this.grid.addDynamic(ignored.cells);
    if (after > Math.max(before, this.baseUnreachable)) return { ...base, cells, ok: false, reason: 'Crea una zona cerrada' };
    return { ...base, cells, ok: true };
  }

  addBarrier(ax: number, ay: number, bx: number, by: number): Barrier | null {
    if (this.barriers.length >= this.level.toolBudget.barriers) return null;
    const v = this.validateBarrier(ax, ay, bx, by);
    if (!v.ok) return null;
    const b: Barrier = { id: this.nextToolId++, ax, ay, bx: v.bx, by: v.by, cells: v.cells };
    this.barriers.push(b);
    this.grid.addDynamic(b.cells);
    this.onToolsChanged();
    return b;
  }

  moveBarrier(id: number, ax: number, ay: number, bx: number, by: number): boolean {
    const b = this.barriers.find((q) => q.id === id);
    if (!b) return false;
    const v = this.validateBarrier(ax, ay, bx, by, id);
    if (!v.ok) return false;
    this.grid.removeDynamic(b.cells);
    b.ax = ax; b.ay = ay; b.bx = v.bx; b.by = v.by; b.cells = v.cells;
    this.grid.addDynamic(b.cells);
    this.onToolsChanged();
    return true;
  }

  validateArrow(x: number, y: number, dx: number, dy: number): Validation {
    if (Math.hypot(dx, dy) < 1e-3) return { ok: false, reason: 'Arrastra para orientar' };
    if (this.grid.isStaticBlockedAt(x, y)) return { ok: false, reason: 'Sobre un obstáculo' };
    if (this.gateApproachHit(x, y)) return { ok: false, reason: 'Demasiado cerca de un portal' };
    return { ok: true };
  }

  addArrow(x: number, y: number, ex: number, ey: number): Arrow | null {
    if (this.arrows.length >= this.level.toolBudget.arrows) return null;
    const dx = ex - x, dy = ey - y;
    const l = Math.hypot(dx, dy);
    if (l < ARROW_MIN_DRAG) return null;
    if (!this.validateArrow(x, y, dx, dy).ok) return null;
    const used = new Set(this.arrows.map((a) => a.slot));
    let slot = 0;
    while (used.has(slot) && slot < MAX_ARROW_SLOTS) slot++;
    // liberar el bit del slot para todos los agentes
    const mask = ~(1 << slot) & 0xff;
    for (let i = 0; i < this.total; i++) { this.seen[i] &= mask; this.arrowTries[i * 8 + slot] = 0; if (this.follow[i] === slot) this.followT[i] = 0; }
    const a: Arrow = { id: this.nextToolId++, slot, x, y, dx: dx / l, dy: dy / l, hintExit: -1 };
    a.hintExit = this.bestExitForDirection(x, y, a.dx, a.dy, -1);
    this.arrows.push(a);
    this.onToolsChanged(false);
    return a;
  }

  moveArrow(id: number, x: number, y: number): boolean {
    const a = this.arrows.find((q) => q.id === id);
    if (!a || !this.validateArrow(x, y, a.dx, a.dy).ok) return false;
    a.x = x; a.y = y;
    const mask = ~(1 << a.slot) & 0xff;
    for (let i = 0; i < this.total; i++) { this.seen[i] &= mask; this.arrowTries[i * 8 + a.slot] = 0; }
    a.hintExit = this.bestExitForDirection(x, y, a.dx, a.dy, -1);
    this.onToolsChanged(false);
    return true;
  }

  /** Borra el objeto del jugador más cercano dentro del radio. */
  eraseAt(x: number, y: number, radius: number): boolean {
    let bestD = radius, kind: 'b' | 'a' | null = null, bestId = -1;
    for (const b of this.barriers) {
      const d = distPointSegment(x, y, b.ax, b.ay, b.bx, b.by);
      if (d < bestD) { bestD = d; kind = 'b'; bestId = b.id; }
    }
    for (const a of this.arrows) {
      const d = Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - (a.x + a.dx * 40), y - (a.y + a.dy * 40)));
      if (d < bestD) { bestD = d; kind = 'a'; bestId = a.id; }
    }
    if (kind === 'b') {
      const i = this.barriers.findIndex((b) => b.id === bestId);
      this.grid.removeDynamic(this.barriers[i].cells);
      this.barriers.splice(i, 1);
      this.onToolsChanged();
      return true;
    }
    if (kind === 'a') {
      this.arrows.splice(this.arrows.findIndex((a) => a.id === bestId), 1);
      this.onToolsChanged(false);
      return true;
    }
    return false;
  }

  findBarrierNear(x: number, y: number, radius: number): Barrier | null {
    let best: Barrier | null = null, bd = radius;
    for (const b of this.barriers) {
      const d = distPointSegment(x, y, b.ax, b.ay, b.bx, b.by);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  findArrowNear(x: number, y: number, radius: number): Arrow | null {
    let best: Arrow | null = null, bd = radius;
    for (const a of this.arrows) {
      const d = Math.hypot(x - (a.x + a.dx * 20), y - (a.y + a.dy * 20));
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  private onToolsChanged(nav = true): void {
    if (nav) this.rebuildFields();
    this.toolsVersion++;
  }

  /** Copia las herramientas a otra simulación (Retry conserva el plan del jugador). */
  copyToolsTo(other: Simulation): void {
    for (const b of this.barriers) other.addBarrier(b.ax, b.ay, b.bx, b.by);
    for (const a of this.arrows) other.addArrow(a.x, a.y, a.x + a.dx * 40, a.y + a.dy * 40);
  }
}
