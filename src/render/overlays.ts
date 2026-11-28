import { Container, Graphics, Text } from 'pixi.js';
import type { LevelDef } from '../levels/types';
import { ARROW_RADIUS, BARRIER_HALF_THICK, type Barrier } from '../tools/tools';
import type { Simulation } from '../simulation/simulation';
import { PAL } from './palette';
import { K, px, py } from './projection';

// ======================================================================
// Barreras (objetos físicos ordenados por profundidad)
// ======================================================================
const PANEL_Z = 17;
const POST_Z = 20;

export function drawBarrierModule(g: Graphics, x0: number, y0: number, x1: number, y1: number, alpha: number, invalid: boolean, postStart: boolean, postEnd: boolean): void {
  const dx = x1 - x0, dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * 2, ny = (dx / l) * 2;
  const main = invalid ? PAL.invalid : PAL.barrier;
  const light = invalid ? 0xf07a7d : PAL.barrierLight;
  const dark = invalid ? 0xa83236 : PAL.barrierDark;
  const Pt = (x: number, y: number, z: number): [number, number] => [px(x, z), py(y, z)];
  // sombra en el suelo
  const s0 = Pt(x0 + 5, y0 + 4, 0), s1 = Pt(x1 + 5, y1 + 4, 0);
  g.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: 7, color: 0x3a2e22, alpha: 0.16 * alpha, cap: 'round' });
  // panel (cara frontal + trasera visibles según orientación => dibujamos la "lámina" con grosor)
  const a0 = Pt(x0 + nx, y0 + ny, 2), a1 = Pt(x1 + nx, y1 + ny, 2), b1 = Pt(x1 + nx, y1 + ny, PANEL_Z), b0 = Pt(x0 + nx, y0 + ny, PANEL_Z);
  const c0 = Pt(x0 - nx, y0 - ny, 2), c1 = Pt(x1 - nx, y1 - ny, 2), d1 = Pt(x1 - nx, y1 - ny, PANEL_Z), d0 = Pt(x0 - nx, y0 - ny, PANEL_Z);
  const frontIsN = ny > 0; // la cara con normal hacia +y mira a cámara
  const back = frontIsN ? [c0, c1, d1, d0] : [a0, a1, b1, b0];
  const front = frontIsN ? [a0, a1, b1, b0] : [c0, c1, d1, d0];
  g.poly(back.flat()).fill({ color: dark, alpha });
  g.poly(front.flat()).fill({ color: main, alpha });
  // panel interior más claro
  const t = 0.12;
  const lerp = (p: [number, number], q: [number, number], u: number): [number, number] => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
  const f0 = front[0], f1 = front[1], f2 = front[2], f3 = front[3];
  const i0 = lerp(lerp(f0, f1, t), lerp(f3, f2, t), 0.18);
  const i1 = lerp(lerp(f0, f1, 1 - t), lerp(f3, f2, 1 - t), 0.18);
  const i2 = lerp(lerp(f0, f1, 1 - t), lerp(f3, f2, 1 - t), 0.82);
  const i3 = lerp(lerp(f0, f1, t), lerp(f3, f2, t), 0.82);
  g.poly([...i0, ...i1, ...i2, ...i3]).fill({ color: light, alpha });
  // tapa superior
  g.poly([...b0, ...b1, ...d1, ...d0]).fill({ color: dark, alpha });
  // postes
  const post = (x: number, y: number) => {
    const p = Pt(x, y, 0), q = Pt(x, y, POST_Z);
    g.rect(p[0] - 2, q[1], 4, p[1] - q[1]).fill({ color: PAL.barrierPost, alpha });
    g.ellipse(q[0], q[1], 2.4, 1.4).fill({ color: 0x6a707a, alpha });
    g.ellipse(p[0] + 0.5, p[1], 3.4, 1.6).fill({ color: 0x2a2d33, alpha: 0.6 * alpha });
  };
  if (postStart) post(x0, y0);
  if (postEnd) post(x1, y1);
}

/** Divide la barrera en módulos (~28u) para un orden de profundidad correcto. */
export function barrierModules(ax: number, ay: number, bx: number, by: number): [number, number, number, number][] {
  const l = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.round(l / 28));
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    out.push([ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1]);
  }
  return out;
}

export class ToolRenderer {
  readonly floor = new Graphics();
  private barrierNodes: Graphics[] = [];
  private previewNodes: Graphics[] = [];
  private lastVersion = -1;

  constructor(private actors: Container, private sim: Simulation) {}

  sync(selectedArrowId: number, showRadii: boolean, preview: Preview | null, time: number, colors: number[]): void {
    if (this.sim.toolsVersion !== this.lastVersion) {
      this.lastVersion = this.sim.toolsVersion;
      for (const n of this.barrierNodes) n.destroy();
      this.barrierNodes = [];
      for (const b of this.sim.barriers) this.addBarrierNodes(b, this.barrierNodes, 1, false);
    }
    for (const n of this.previewNodes) n.destroy();
    this.previewNodes = [];
    if (preview?.kind === 'barrier') {
      this.addBarrierNodes({ id: -1, ax: preview.ax, ay: preview.ay, bx: preview.bx, by: preview.by, cells: [] }, this.previewNodes, 0.72, !preview.valid);
    }

    const g = this.floor;
    g.clear();
    for (const a of this.sim.arrows) {
      const col = a.hintExit >= 0 ? colors[a.hintExit] : 0x9fe8ff;
      if (showRadii || a.id === selectedArrowId) this.drawRadius(g, a.x, a.y, col, a.id === selectedArrowId ? 0.5 : 0.22);
      this.drawArrow(g, a.x, a.y, a.dx, a.dy, col, 1, time);
    }
    if (preview?.kind === 'arrow') {
      const col = !preview.valid ? PAL.invalid : preview.hint >= 0 ? colors[preview.hint] : 0x9fe8ff;
      this.drawRadius(g, preview.ax, preview.ay, col, 0.45);
      this.drawArrow(g, preview.ax, preview.ay, preview.dx, preview.dy, col, 0.85, time);
    }
    if (preview?.kind === 'barrier') {
      // longitud / validez
      const mx = (preview.ax + preview.bx) / 2, my = (preview.ay + preview.by) / 2;
      g.circle(px(mx), py(my), 3).fill({ color: preview.valid ? 0xffffff : PAL.invalid, alpha: 0.8 });
    }
  }

  private addBarrierNodes(b: Barrier, into: Graphics[], alpha: number, invalid: boolean): void {
    const mods = barrierModules(b.ax, b.ay, b.bx, b.by);
    mods.forEach(([x0, y0, x1, y1], i) => {
      const g = new Graphics();
      drawBarrierModule(g, x0, y0, x1, y1, alpha, invalid, true, i === mods.length - 1);
      g.zIndex = Math.max(y0, y1) + BARRIER_HALF_THICK * 0.5;
      this.actors.addChild(g);
      into.push(g);
    });
  }

  private drawRadius(g: Graphics, x: number, y: number, col: number, alpha: number): void {
    g.ellipse(px(x), py(y), ARROW_RADIUS, ARROW_RADIUS * K).fill({ color: col, alpha: alpha * 0.22 });
    g.ellipse(px(x), py(y), ARROW_RADIUS, ARROW_RADIUS * K).stroke({ width: 1.6, color: col, alpha: alpha * 1.4 });
  }

  /** Flecha pintada en el suelo (franja de color + chevrons blancos), como la referencia. */
  private drawArrow(g: Graphics, x: number, y: number, dx: number, dy: number, col: number, alpha: number, time: number): void {
    const nx = -dy, ny = dx;
    const back = 38, fwd = 52, hw = 17;
    const S = (wx: number, wy: number): [number, number] => [px(wx), py(wy)];
    const p0 = S(x - dx * back + nx * hw, y - dy * back + ny * hw);
    const p1 = S(x + dx * fwd + nx * hw, y + dy * fwd + ny * hw);
    const tip = S(x + dx * (fwd + 24), y + dy * (fwd + 24));
    const h0 = S(x + dx * fwd + nx * hw * 1.7, y + dy * fwd + ny * hw * 1.7);
    const h1 = S(x + dx * fwd - nx * hw * 1.7, y + dy * fwd - ny * hw * 1.7);
    const p2 = S(x + dx * fwd - nx * hw, y + dy * fwd - ny * hw);
    const p3 = S(x - dx * back - nx * hw, y - dy * back - ny * hw);
    const outline = [...p0, ...p1, ...h0, ...tip, ...h1, ...p2, ...p3];
    g.poly(outline).stroke({ width: 10, color: col, alpha: 0.22 * alpha, join: 'round' });
    g.poly(outline).fill({ color: col, alpha: 0.78 * alpha });
    g.poly(outline).stroke({ width: 2.4, color: 0xffffff, alpha: 0.85 * alpha, join: 'round' });
    // chevrons animados
    const phase = (time * 0.9) % 1;
    for (let k = 0; k < 3; k++) {
      const u = -back + 14 + (k + phase) * 24;
      if (u > fwd + 6) continue;
      const c = { x: x + dx * u, y: y + dy * u };
      const a = S(c.x - dx * 6 + nx * 9, c.y - dy * 6 + ny * 9);
      const m = S(c.x + dx * 4, c.y + dy * 4);
      const b = S(c.x - dx * 6 - nx * 9, c.y - dy * 6 - ny * 9);
      const fade = Math.min(1, (u + back) / 14, (fwd + 6 - u) / 12);
      g.moveTo(a[0], a[1]).lineTo(m[0], m[1]).lineTo(b[0], b[1]).stroke({ width: 3.6, color: 0xffffff, alpha: 0.92 * alpha * fade, cap: 'round', join: 'round' });
    }
  }

  destroy(): void {
    for (const n of this.barrierNodes) n.destroy();
    for (const n of this.previewNodes) n.destroy();
    this.floor.destroy();
  }
}

export type Preview =
  | { kind: 'barrier'; ax: number; ay: number; bx: number; by: number; valid: boolean }
  | { kind: 'arrow'; ax: number; ay: number; dx: number; dy: number; valid: boolean; hint: number };

// ======================================================================
// Insignias de portal + efectos de llegada
// ======================================================================
export class GateBadges {
  readonly container = new Container();
  private badges: { root: Container; ring: Graphics; count: Text; base: number }[] = [];
  private fx = new Graphics();
  private lastArrival = 0;
  private bursts: { x: number; y: number; t: number; col: number; ok: boolean }[] = [];

  constructor(private level: LevelDef) {
    this.container.addChild(this.fx);
    const H = level.worldSize.height, WD = level.wallDepth;
    for (const e of level.exits) {
      const cx = (e.x0 + e.x1) / 2;
      const root = new Container();
      const ring = new Graphics();
      const g = new Graphics();
      g.circle(0, 2, 15).fill({ color: 0x000000, alpha: 0.22 });
      g.circle(0, 0, 15).fill(e.color);
      g.circle(0, 0, 15).stroke({ width: 3, color: 0xffffff });
      const t = new Text({ text: e.id, style: { fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', fontWeight: '900', fontSize: 18, fill: 0xffffff, stroke: { color: 0x203149, width: 3 } } });
      t.anchor.set(0.5);
      t.resolution = 3;
      const count = new Text({ text: '0', style: { fontFamily: 'system-ui, -apple-system, sans-serif', fontWeight: '800', fontSize: 11, fill: 0x203149 } });
      count.anchor.set(0.5);
      count.resolution = 3;
      const pill = new Graphics();
      pill.roundRect(-14, 17, 28, 14, 7).fill({ color: 0xffffff, alpha: 0.92 });
      count.position.set(0, 24);
      root.addChild(ring, g, t, pill, count);
      const y = e.side === 'top' ? py(WD, 112) : py(H - WD, 96);
      root.position.set(px(cx, e.side === 'top' ? 112 : 96), y);
      this.container.addChild(root);
      this.badges.push({ root, ring, count, base: 1 });
    }
  }

  update(sim: Simulation, time: number): void {
    const correct = sim.correctExit;
    this.badges.forEach((b, i) => {
      const isObj = i === correct;
      const pulse = isObj ? 1 + Math.sin(time * 4) * 0.06 : 1;
      b.root.scale.set((isObj ? 1.28 : 0.92) * pulse);
      b.root.alpha = isObj ? 1 : 0.82;
      b.count.text = String(sim.perExit[i]);
      b.ring.clear();
      if (isObj) {
        const r = 19 + ((time * 1.6) % 1) * 10;
        b.ring.circle(0, 0, r).stroke({ width: 3, color: 0xffffff, alpha: 1 - ((time * 1.6) % 1) });
        b.ring.circle(0, 0, 19).stroke({ width: 3, color: 0x9bd534 });
      }
    });
    // nuevos eventos de llegada
    const H = this.level.worldSize.height;
    for (const ev of sim.arrivals) {
      if (ev.t <= this.lastArrival) continue;
      const e = this.level.exits[ev.exit];
      this.bursts.push({ x: (e.x0 + e.x1) / 2, y: e.side === 'top' ? 26 : H - 26, t: ev.t, col: e.color, ok: ev.correct });
    }
    if (sim.arrivals.length) this.lastArrival = sim.arrivals[sim.arrivals.length - 1].t;
    this.bursts = this.bursts.filter((b) => sim.time - b.t < 0.7);
    if (this.bursts.length > 40) this.bursts.splice(0, this.bursts.length - 40);
    const g = this.fx;
    g.clear();
    for (const b of this.bursts) {
      const u = (sim.time - b.t) / 0.7;
      const r = (b.ok ? 18 : 12) + u * (b.ok ? 26 : 14);
      g.ellipse(px(b.x), py(b.y), r, r * K).stroke({ width: b.ok ? 3 : 2, color: b.ok ? b.col : 0xffffff, alpha: (1 - u) * (b.ok ? 0.85 : 0.35) });
    }
  }

  reset(): void {
    this.lastArrival = 0;
    this.bursts = [];
  }
}
