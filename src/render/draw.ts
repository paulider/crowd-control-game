import { Graphics } from 'pixi.js';
import { Rng } from '../core/rng';
import { K, poly, px, py } from './projection';

export interface BoxColors {
  top: number;
  front: number;
  side: number;
}

/** Caja extruida en planta (x,y,w,h) de z0 a z1. */
export function box(g: Graphics, x: number, y: number, w: number, h: number, z0: number, z1: number, c: BoxColors, alpha = 1): void {
  g.poly(poly([x, y, z0], [x, y + h, z0], [x, y + h, z1], [x, y, z1])).fill({ color: c.side, alpha });
  g.poly(poly([x + w, y, z0], [x + w, y + h, z0], [x + w, y + h, z1], [x + w, y, z1])).fill({ color: c.side, alpha });
  g.poly(poly([x, y + h, z0], [x + w, y + h, z0], [x + w, y + h, z1], [x, y + h, z1])).fill({ color: c.front, alpha });
  g.poly(poly([x, y, z1], [x + w, y, z1], [x + w, y + h, z1], [x, y + h, z1])).fill({ color: c.top, alpha });
}

/** Cilindro vertical. */
export function cylinder(g: Graphics, cx: number, cy: number, r: number, z0: number, z1: number, side: number, top: number): void {
  const bx = px(cx, z0), by = py(cy, z0);
  const tx = px(cx, z1), ty = py(cy, z1);
  g.ellipse(bx, by, r, r * K).fill(side);
  g.poly([bx - r, by, tx - r, ty, tx + r, ty, bx + r, by]).fill(side);
  g.ellipse(tx, ty, r, r * K).fill(top);
}

/** Sombra suave proyectada al suelo (sol arriba-izquierda, como la referencia). */
export function groundShadow(g: Graphics, cx: number, cy: number, rx: number, ry: number, alpha = 0.14): void {
  g.ellipse(px(cx + rx * 0.25), py(cy + ry * 0.35), rx, ry * K).fill({ color: 0x3a2e22, alpha });
}

/** Mata/arbusto: grupo de círculos con luces y sombras. */
export function bushCluster(g: Graphics, rng: Rng, cx: number, cy: number, z: number, w: number, h: number, colors: number[], count: number, rMin: number, rMax: number): void {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    pts.push([cx + (rng.next() - 0.5) * w, cy + (rng.next() - 0.5) * h, rMin + rng.next() * (rMax - rMin)]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of pts) {
    const sx = px(x, z), sy = py(y, z);
    g.circle(sx + r * 0.15, sy + r * 0.25, r).fill(colors[2] ?? colors[0]);
    g.circle(sx, sy, r * 0.92).fill(colors[0]);
    g.circle(sx - r * 0.28, sy - r * 0.3, r * 0.5).fill(colors[1]);
  }
}

/** Copa de árbol: blob de círculos. */
export function canopy(g: Graphics, rng: Rng, cx: number, cy: number, z: number, R: number, cols: number[], alpha = 1): void {
  const sx = px(cx, z), sy = py(cy, z);
  g.circle(sx + R * 0.12, sy + R * 0.18, R).fill({ color: cols[2], alpha });
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = rng.next() * R * 0.55;
    const r = R * (0.38 + rng.next() * 0.22);
    g.circle(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.85, r).fill({ color: cols[0], alpha });
  }
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.05 + rng.next() * 0.7);
    const d = rng.next() * R * 0.55;
    const r = R * (0.16 + rng.next() * 0.16);
    g.circle(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.85, r).fill({ color: cols[1], alpha });
  }
  if (cols[3] !== undefined) {
    for (let i = 0; i < 10; i++) {
      const a = rng.next() * Math.PI * 2;
      const d = rng.next() * R * 0.8;
      g.circle(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.85, 1.6 + rng.next() * 1.8).fill({ color: cols[3], alpha });
    }
  }
}
