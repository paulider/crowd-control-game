import { Container, Graphics } from 'pixi.js';
import { Rng } from '../core/rng';
import type { LevelDef, Obstacle } from '../levels/types';
import { box, bushCluster, canopy, cylinder, groundShadow } from './draw';
import { PAL } from './palette';
import { K, poly, px, py } from './projection';

export interface EnvLayers {
  ground: Container;
  props: Container[]; // ordenados por zIndex dentro de la capa de actores
  foreground: Container;
}

const STONE = { top: PAL.stoneTop, front: PAL.stoneFront, side: PAL.stoneSide };
const WALL = { top: PAL.wallTop, front: PAL.wallFace, side: PAL.stoneFront };
const FRAME = { top: 0x5c5f66, front: PAL.frame, side: PAL.frameDark };

const TOP_WALL_Z = 92;
const BOTTOM_WALL_Z = 22;
const SIDE_WALL_Z = 24;

export function buildEnvironment(level: LevelDef): EnvLayers {
  const rng = new Rng(20261128);
  const W = level.worldSize.width, H = level.worldSize.height;
  const WD = level.wallDepth, SW = level.sideWall;

  const ground = new Container();
  const g = new Graphics();
  ground.addChild(g);
  const props: Container[] = [];
  const fg = new Container();
  const fgG = new Graphics();
  fg.addChild(fgG);

  // ---------- entorno exterior ----------
  g.rect(-1600, -600, W + 3200, H * K + 1200).fill(0xcdbfa8);
  for (let x = -1600; x < W + 1600; x += 36) g.rect(x, -600, 1, H * K + 1200).fill({ color: 0xbfb199, alpha: 0.45 });

  // ---------- pavimento de losas ----------
  const tileW = 48, tileH = 30;
  for (let y = WD, row = 0; y < H - WD; y += tileH, row++) {
    const off = row % 2 ? tileW / 2 : 0;
    for (let x = SW - off; x < W - SW; x += tileW) {
      const x0 = Math.max(SW, x), x1 = Math.min(W - SW, x + tileW);
      const y1 = Math.min(H - WD, y + tileH);
      const r = rng.next();
      const col = r < 0.45 ? PAL.paveA : r < 0.8 ? PAL.paveB : PAL.paveC;
      g.poly(poly([x0, y, 0], [x1, y, 0], [x1, y1, 0], [x0, y1, 0])).fill(col);
    }
  }
  for (let y = WD; y <= H - WD; y += tileH) g.rect(SW, py(y) - 0.4, W - 2 * SW, 0.8).fill({ color: PAL.grout, alpha: 0.9 });
  for (let y = WD, row = 0; y < H - WD; y += tileH, row++) {
    const off = row % 2 ? tileW / 2 : 0;
    for (let x = SW - off; x < W - SW; x += tileW) if (x > SW) g.rect(x - 0.4, py(y), 0.8, tileH * K).fill({ color: PAL.grout, alpha: 0.9 });
  }

  // ---------- anillo radial alrededor del olivo ----------
  const olive = level.obstacles.find((o) => o.visual === 'olive');
  if (olive && olive.kind === 'circle') {
    const { x: ox, y: oy } = olive;
    const RING = 162;
    g.ellipse(ox, py(oy), RING, RING * K).fill(PAL.ring);
    for (let r = RING; r > olive.r; r -= 16) {
      g.ellipse(ox, py(oy), r, r * K).stroke({ width: 0.9, color: PAL.grout, alpha: 0.95 });
    }
    for (let a = 0; a < 360; a += 12) {
      const t = (a * Math.PI) / 180;
      g.moveTo(ox + Math.cos(t) * olive.r, py(oy + Math.sin(t) * olive.r))
        .lineTo(ox + Math.cos(t) * RING, py(oy + Math.sin(t) * RING))
        .stroke({ width: 0.7, color: PAL.grout, alpha: 0.7 });
    }
    g.ellipse(ox, py(oy), RING, RING * K).stroke({ width: 2, color: PAL.stoneFront, alpha: 0.9 });
  }

  // ---------- suelo de portales (luz de color) ----------
  for (const e of level.exits) {
    const cx = (e.x0 + e.x1) / 2, w = e.x1 - e.x0;
    if (e.side === 'top') {
      g.poly(poly([e.x0, 0, 0], [e.x1, 0, 0], [e.x1, WD, 0], [e.x0, WD, 0])).fill({ color: e.color, alpha: 0.75 });
      g.ellipse(cx, py(WD + 14), w * 0.75, 30 * K).fill({ color: e.color, alpha: 0.16 });
      g.ellipse(cx, py(WD + 6), w * 0.55, 18 * K).fill({ color: e.color, alpha: 0.18 });
    } else {
      g.poly(poly([e.x0, H - WD, 0], [e.x1, H - WD, 0], [e.x1, H + 30, 0], [e.x0, H + 30, 0])).fill({ color: e.color, alpha: 0.75 });
      g.ellipse(cx, py(H - WD - 14), w * 0.75, 30 * K).fill({ color: e.color, alpha: 0.16 });
      g.ellipse(cx, py(H - WD - 6), w * 0.55, 18 * K).fill({ color: e.color, alpha: 0.18 });
    }
    // franjas de paso
    for (let i = 0; i < 4; i++) {
      const yy = e.side === 'top' ? 8 + i * 10 : H - WD + 6 + i * 10;
      g.poly(poly([e.x0 + 14, yy, 0], [e.x1 - 14, yy, 0], [e.x1 - 14, yy + 4, 0], [e.x0 + 14, yy + 4, 0])).fill({ color: 0xffffff, alpha: 0.35 });
    }
  }

  // ---------- muro superior: fachada ----------
  const topSegs = level.obstacles.filter((o) => o.kind === 'rect' && o.visual === 'wall' && o.y === 0) as Extract<Obstacle, { kind: 'rect' }>[];
  // fondo de los portales superiores (interior iluminado)
  for (const e of level.exits.filter((q) => q.side === 'top')) {
    g.poly(poly([e.x0, 0, 0], [e.x1, 0, 0], [e.x1, 0, 74], [e.x0, 0, 74])).fill(e.color);
    g.poly(poly([e.x0, 0, 0], [e.x1, 0, 0], [e.x1, 0, 30], [e.x0, 0, 30])).fill({ color: 0xffffff, alpha: 0.28 });
  }
  for (const s of topSegs) {
    box(g, s.x, -30, s.w, s.h + 30, 0, TOP_WALL_Z, WALL);
    // hiladas de piedra
    for (let z = 14; z < TOP_WALL_Z; z += 14) {
      g.poly(poly([s.x, s.h, z], [s.x + s.w, s.h, z], [s.x + s.w, s.h, z + 0.9], [s.x, s.h, z + 0.9])).fill({ color: PAL.wallLine, alpha: 0.8 });
    }
    for (let x = s.x + 22; x < s.x + s.w - 4; x += 44) {
      for (let z = 0, k = 0; z < TOP_WALL_Z - 14; z += 14, k++) {
        const xx = x + (k % 2 ? 22 : 0);
        if (xx >= s.x + s.w - 2) continue;
        g.poly(poly([xx, s.h, z], [xx + 0.9, s.h, z], [xx + 0.9, s.h, z + 14], [xx, s.h, z + 14])).fill({ color: PAL.wallLine, alpha: 0.6 });
      }
    }
    // cornisa
    box(g, s.x - 2, s.h - 6, s.w + 4, 8, TOP_WALL_Z - 6, TOP_WALL_Z + 2, { top: 0xf2ede4, front: 0xd2c9ba, side: 0xc2b8a8 });
  }
  // jardineras sobre la cubierta + copas al fondo
  bushCluster(g, rng, 24, -8, TOP_WALL_Z + 2, 40, 20, [PAL.leafA, PAL.leafD, PAL.leafC], 5, 7, 11);
  bushCluster(g, rng, W - 24, -8, TOP_WALL_Z + 2, 40, 20, [PAL.leafA, PAL.leafD, PAL.leafC], 5, 7, 11);
  bushCluster(g, rng, W * 0.3, -6, TOP_WALL_Z + 2, W * 0.14, 16, [PAL.leafA, PAL.leafD, PAL.leafC], 7, 6, 10);
  bushCluster(g, rng, W * 0.72, -6, TOP_WALL_Z + 2, W * 0.14, 16, [PAL.leafA, PAL.leafD, PAL.leafC], 7, 6, 10);
  canopy(g, rng, -14, -20, TOP_WALL_Z + 30, 44, [PAL.leafA, PAL.leafD, PAL.leafC]);
  canopy(g, rng, W + 14, -20, TOP_WALL_Z + 30, 44, [PAL.leafA, PAL.leafD, PAL.leafC]);

  // marcos interiores y apliques de los portales superiores
  for (const e of level.exits.filter((q) => q.side === 'top')) {
    // jambas interiores visibles
    g.poly(poly([e.x0, 0, 0], [e.x0, WD, 0], [e.x0, WD, 74], [e.x0, 0, 74])).fill(PAL.frameDark);
    g.poly(poly([e.x1, 0, 0], [e.x1, WD, 0], [e.x1, WD, 74], [e.x1, 0, 74])).fill(PAL.frameDark);
    // marco frontal
    box(g, e.x0 - 10, WD - 6, 10, 6, 0, TOP_WALL_Z - 6, FRAME);
    box(g, e.x1, WD - 6, 10, 6, 0, TOP_WALL_Z - 6, FRAME);
    // apliques cálidos
    for (const xx of [e.x0 - 26, e.x1 + 20]) {
      g.poly(poly([xx, WD, 34], [xx + 5, WD, 34], [xx + 5, WD, 58], [xx, WD, 58])).fill(PAL.warmLight);
      g.ellipse(px(xx + 2.5), py(WD, 46), 9, 14).fill({ color: PAL.warmLight, alpha: 0.18 });
    }
  }

  // ---------- muros laterales ----------
  for (const s of level.obstacles) {
    if (s.kind !== 'rect' || s.visual !== 'wall' || s.y !== WD) continue;
    box(g, s.x, s.y, s.w, s.h, 0, SIDE_WALL_Z, STONE);
    bushCluster(g, rng, s.x + s.w / 2, s.y + s.h / 2, SIDE_WALL_Z, s.w * 0.7, s.h, [PAL.leafA, PAL.leafD, PAL.leafC], 34, 6, 10);
  }

  // ---------- props ----------
  for (const o of level.obstacles) {
    if (o.visual === 'wall') continue;
    const c = new Container();
    const pg = new Graphics();
    c.addChild(pg);
    let z = 0;
    if (o.kind === 'rect') {
      z = o.y + o.h;
      groundShadow(g, o.x + o.w / 2 + 6, o.y + o.h / 2 + 4, o.w * 0.62, o.h * 0.62);
      drawRectProp(pg, g, rng, o);
    } else if (o.kind === 'circle') {
      z = o.y + (o.visual === 'olive' ? o.r : o.r);
      drawCircleProp(pg, g, rng, o);
    }
    c.zIndex = z;
    props.push(c);
  }

  // ---------- portales superiores: dintel (delante de los agentes que entran) ----------
  for (const e of level.exits.filter((q) => q.side === 'top')) {
    const c = new Container();
    const lg = new Graphics();
    c.addChild(lg);
    box(lg, e.x0 - 10, WD - 8, e.x1 - e.x0 + 20, 8, 74, TOP_WALL_Z - 6, FRAME);
    lg.poly(poly([e.x0, WD, 72], [e.x1, WD, 72], [e.x1, WD, 75], [e.x0, WD, 75])).fill({ color: e.color, alpha: 0.9 });
    c.zIndex = WD + 0.5;
    props.push(c);
  }

  // ---------- muro inferior (primer plano) ----------
  const botSegs = level.obstacles.filter((o) => o.kind === 'rect' && o.visual === 'wall' && o.y === H - WD) as Extract<Obstacle, { kind: 'rect' }>[];
  for (const s of botSegs) {
    box(fgG, s.x, s.y, s.w, s.h + 40, 0, BOTTOM_WALL_Z, STONE);
    bushCluster(fgG, rng, s.x + s.w / 2, s.y + 22, BOTTOM_WALL_Z, Math.max(10, s.w - 26), 26, [PAL.leafA, PAL.leafD, PAL.leafC], Math.max(3, Math.floor(s.w / 9)), 6, 11);
  }
  for (const e of level.exits.filter((q) => q.side === 'bottom')) {
    box(fgG, e.x0 - 14, H - WD - 4, 14, WD + 44, 0, 74, WALL);
    box(fgG, e.x1, H - WD - 4, 14, WD + 44, 0, 74, WALL);
    box(fgG, e.x0 - 14, H - WD - 4, e.x1 - e.x0 + 28, 14, 60, 76, FRAME);
    fgG.poly(poly([e.x0, H - WD + 10, 58], [e.x1, H - WD + 10, 58], [e.x1, H - WD + 10, 61], [e.x0, H - WD + 10, 61])).fill({ color: e.color, alpha: 0.95 });
    for (const xx of [e.x0 - 9, e.x1 + 4]) {
      fgG.poly(poly([xx, H - WD + 10, 24], [xx + 5, H - WD + 10, 24], [xx + 5, H - WD + 10, 46], [xx, H - WD + 10, 46])).fill(PAL.warmLight);
    }
  }

  return { ground, props, foreground: fg };
}

function drawRectProp(pg: Graphics, ground: Graphics, rng: Rng, o: Extract<Obstacle, { kind: 'rect' }>): void {
  const { x, y, w, h } = o;
  switch (o.visual) {
    case 'planter': {
      box(pg, x, y, w, h, 0, 16, STONE);
      pg.poly(poly([x + 3, y + 3, 16], [x + w - 3, y + 3, 16], [x + w - 3, y + h - 3, 16], [x + 3, y + h - 3, 16])).fill(PAL.soil);
      bushCluster(pg, rng, x + w / 2, y + h / 2, 18, w - 10, h - 8, [PAL.leafA, PAL.leafD, PAL.leafC], Math.max(5, Math.floor((w * h) / 260)), 6, 10);
      if (w * h > 3000) bushCluster(pg, rng, x + w / 2, y + h / 2, 26, w - 20, h - 16, [PAL.lavender, 0xb9a7e6, PAL.lavenderD], 5, 3, 5);
      break;
    }
    case 'treePlanter':
    case 'blossomPlanter': {
      box(pg, x, y, w, h, 0, 16, STONE);
      pg.poly(poly([x + 3, y + 3, 16], [x + w - 3, y + 3, 16], [x + w - 3, y + h - 3, 16], [x + 3, y + h - 3, 16])).fill(PAL.soil);
      bushCluster(pg, rng, x + w / 2, y + h / 2, 18, w - 10, h - 8, [PAL.leafA, PAL.leafD, PAL.leafC], 6, 5, 8);
      const cx = x + w / 2, cy = y + h / 2;
      groundShadow(ground, cx + 26, cy + 18, 46, 34, 0.13);
      pg.poly(poly([cx - 2.5, cy, 16], [cx + 2.5, cy, 16], [cx + 2, cy, 62], [cx - 2, cy, 62])).fill(PAL.trunk);
      const cols = o.visual === 'blossomPlanter' ? [PAL.blossomA, PAL.blossomC, PAL.blossomB, 0xffffff] : [PAL.leafA, PAL.leafD, PAL.leafC];
      canopy(pg, rng, cx, cy, 78, o.visual === 'blossomPlanter' ? 34 : 38, cols);
      break;
    }
    case 'cafe': {
      // terraza
      ground.poly(poly([x, y, 0], [x + w, y, 0], [x + w, y + h, 0], [x, y + h, 0])).fill(0xd8ccb6);
      for (let yy = y + 8; yy < y + h; yy += 12) ground.rect(px(x), py(yy), w, 0.7).fill({ color: 0xc6b89f, alpha: 0.9 });
      // escaparate en la fachada
      ground.poly(poly([x + 8, y, 6], [x + w - 8, y, 6], [x + w - 8, y, 64], [x + 8, y, 64])).fill(PAL.glass);
      ground.poly(poly([x + 10, y, 8], [x + w - 10, y, 8], [x + w - 10, y, 56], [x + 10, y, 56])).fill({ color: PAL.warmLight, alpha: 0.55 });
      for (let xx = x + 8; xx <= x + w - 8; xx += (w - 16) / 5) ground.poly(poly([xx - 1, y, 6], [xx + 1, y, 6], [xx + 1, y, 64], [xx - 1, y, 64])).fill(PAL.frameDark);
      ground.poly(poly([x + 4, y, 64], [x + w - 4, y, 64], [x + w - 4, y, 72], [x + 4, y, 72])).fill(0x6b4a33);
      // mesas y sillas
      const tables: [number, number][] = [];
      for (let ty = y + 18; ty < y + h - 26; ty += 26) for (let tx = x + 24; tx < x + w - 14; tx += 38) tables.push([tx + (ty % 2 ? 10 : 0), ty]);
      for (const [tx, ty] of tables) {
        for (const [dx, dy] of [[-8, 0], [8, 0], [0, -7], [0, 7]]) box(pg, tx + dx - 2.5, ty + dy - 2.5, 5, 5, 0, 7, { top: 0x5a4636, front: 0x45352a, side: 0x3c2e24 });
        cylinder(pg, tx, ty, 6, 0, 11, 0x8a6a4c, 0xa0805f);
      }
      // jardinera frontal
      box(pg, x, y + h - 12, w, 12, 0, 16, STONE);
      bushCluster(pg, rng, x + w / 2, y + h - 6, 18, w - 8, 8, [PAL.leafA, PAL.leafD, PAL.leafC], 16, 5, 8);
      // sombrillas
      for (const [ux, uy] of [[x + 48, y + 38], [x + w / 2 + 6, y + 56], [x + w - 46, y + 36]] as [number, number][]) {
        pg.poly(poly([ux - 1, uy, 0], [ux + 1, uy, 0], [ux + 1, uy, 56], [ux - 1, uy, 56])).fill(PAL.metal);
        const sx = px(ux, 58), sy = py(uy, 58);
        const pts: number[] = [];
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; pts.push(sx + Math.cos(a) * 30, sy + Math.sin(a) * 30 * K); }
        pg.poly(pts).fill(PAL.umbrella);
        for (let k = 0; k < 8; k += 2) {
          const a0 = (k / 8) * Math.PI * 2 + Math.PI / 8, a1 = ((k + 1) / 8) * Math.PI * 2 + Math.PI / 8;
          pg.poly([sx, sy - 4, sx + Math.cos(a0) * 30, sy + Math.sin(a0) * 30 * K, sx + Math.cos(a1) * 30, sy + Math.sin(a1) * 30 * K]).fill(PAL.umbrellaShade);
        }
        pg.circle(sx, sy - 4, 2).fill(PAL.metal);
      }
      break;
    }
    case 'bench':
    case 'benchV': {
      box(pg, x + 3, y + 3, w - 6, h - 6, 0, 6, { top: PAL.metal, front: PAL.metal, side: 0x2c3036 });
      box(pg, x, y, w, h, 6, 10, { top: PAL.wood, front: PAL.woodDark, side: PAL.woodDark });
      if (o.visual === 'benchV') for (let yy = y + 6; yy < y + h; yy += 6) pg.rect(px(x, 10), py(yy, 10), w, 0.8).fill({ color: PAL.woodDark, alpha: 0.8 });
      else for (let xx = x + 6; xx < x + w; xx += 6) pg.rect(px(xx, 10), py(y, 10), 0.8, h * K).fill({ color: PAL.woodDark, alpha: 0.8 });
      break;
    }
    case 'bin': {
      cylinder(pg, x + w / 2, y + h / 2, w / 2 - 2, 0, 18, 0x5b6068, 0x6d737c);
      pg.ellipse(px(x + w / 2, 18), py(y + h / 2, 18), w / 2 - 5, (w / 2 - 5) * K).fill(0x2a2d33);
      break;
    }
    default:
      box(pg, x, y, w, h, 0, 14, STONE);
  }
}

function drawCircleProp(pg: Graphics, ground: Graphics, rng: Rng, o: Extract<Obstacle, { kind: 'circle' }>): void {
  const { x, y, r } = o;
  if (o.visual === 'lamp') {
    groundShadow(ground, x + 10, y + 6, 9, 5, 0.18);
    cylinder(pg, x, y, 4, 0, 4, PAL.metal, 0x50565e);
    pg.poly(poly([x - 1.4, y, 0], [x + 1.4, y, 0], [x + 1.4, y, 80], [x - 1.4, y, 80])).fill(PAL.metal);
    pg.ellipse(px(x, 80), py(y, 80) + 4, 16, 9).fill({ color: PAL.warmLight, alpha: 0.12 });
    cylinder(pg, x, y, 10, 80, 83, 0x2f343b, 0xd9dde2);
    return;
  }
  if (o.visual === 'olive') {
    groundShadow(ground, x + 22, y + 18, r + 30, r + 18, 0.16);
    // anillo de piedra
    cylinder(pg, x, y, r, 0, 18, PAL.stoneFront, PAL.stoneTop);
    pg.ellipse(px(x, 18), py(y, 18), r - 10, (r - 10) * K).fill(PAL.soil);
    // bancos curvos de madera sobre el borde
    for (const [a0, a1] of [[25, 80], [100, 155], [205, 250], [290, 335]]) {
      const pts: number[] = [];
      for (let a = a0; a <= a1; a += 5) { const t = (a * Math.PI) / 180; pts.push(px(x + Math.cos(t) * (r + 1), 20), py(y + Math.sin(t) * (r + 1), 20)); }
      for (let a = a1; a >= a0; a -= 5) { const t = (a * Math.PI) / 180; pts.push(px(x + Math.cos(t) * (r - 9), 20), py(y + Math.sin(t) * (r - 9), 20)); }
      pg.poly(pts).fill(PAL.wood);
      if (a0 < 180) {
        const f: number[] = [];
        for (let a = a0; a <= a1; a += 5) { const t = (a * Math.PI) / 180; f.push(px(x + Math.cos(t) * (r + 1), 20), py(y + Math.sin(t) * (r + 1), 20)); }
        for (let a = a1; a >= a0; a -= 5) { const t = (a * Math.PI) / 180; f.push(px(x + Math.cos(t) * (r + 1), 16), py(y + Math.sin(t) * (r + 1), 16)); }
        pg.poly(f).fill(PAL.woodDark);
      }
    }
    // lavanda
    for (let i = 0; i < 26; i++) {
      const a = rng.next() * Math.PI * 2, d = r - 22 + rng.next() * 8;
      bushCluster(pg, rng, x + Math.cos(a) * d, y + Math.sin(a) * d, 20, 6, 6, [PAL.lavender, 0xb9a7e6, PAL.lavenderD], 2, 3, 5);
    }
    bushCluster(pg, rng, x, y, 20, r, r * 0.8, [PAL.leafA, PAL.leafD, PAL.leafC], 12, 5, 8);
    // tronco retorcido
    pg.poly(poly([x - 8, y + 4, 18], [x + 7, y + 4, 18], [x + 4, y, 48], [x + 10, y, 62], [x + 3, y, 64], [x - 2, y, 50], [x - 9, y, 64], [x - 13, y, 60], [x - 4, y, 46])).fill(PAL.trunk);
    pg.poly(poly([x - 3, y + 4, 18], [x + 2, y + 4, 18], [x + 1, y, 44], [x - 2, y, 44])).fill(0x5e4430);
    canopy(pg, rng, x, y - 6, 92, 58, [PAL.oliveA, PAL.oliveB, PAL.oliveC], 0.94);
  }
}
