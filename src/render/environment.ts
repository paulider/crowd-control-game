import { Container, Graphics, Sprite, TilingSprite } from 'pixi.js';
import { Rng } from '../core/rng';
import type { LevelDef, Obstacle } from '../levels/types';
import { box, cylinder } from './draw';
import { PAL } from './palette';
import { K, poly, px, py } from './projection';
import {
  FOLIAGE, foliageTexture, glowTexture, hGradientTexture, lightingTexture, softShadowTexture,
  stoneNoiseTexture, vGradientTexture,
} from './textures';

export interface EnvLayers {
  ground: Container;
  props: Container[];
  foreground: Container;
  light: Container;
}

const STONE = { top: PAL.stoneTop, front: PAL.stoneFront, side: PAL.stoneSide };
const WALL = { top: PAL.wallTop, front: PAL.wallFace, side: PAL.stoneFront };
const FRAME = { top: 0x63666d, front: PAL.frame, side: PAL.frameDark };

const TOP_WALL_Z = 92;
const BOTTOM_WALL_Z = 22;
const SIDE_WALL_Z = 24;

type FolKind = keyof typeof FOLIAGE;

// ----------------------------------------------------------------------
// Helpers de sprites
// ----------------------------------------------------------------------
function shadow(c: Container, cx: number, cy: number, rx: number, ry: number, alpha = 0.8): void {
  const s = new Sprite(softShadowTexture());
  s.anchor.set(0.5);
  s.position.set(px(cx), py(cy));
  s.width = rx * 2;
  s.height = ry * 2 * K;
  s.alpha = alpha;
  c.addChild(s);
}

function foliage(c: Container, kind: FolKind, x: number, y: number, z: number, r: number, variant: number, alpha = 1): void {
  const s = new Sprite(foliageTexture(kind, variant % 4));
  s.anchor.set(0.5);
  s.position.set(px(x, z), py(y, z));
  const sc = r / 64;
  s.scale.set(sc * (variant % 2 ? -1 : 1), sc);
  s.alpha = alpha;
  c.addChild(s);
}

function bushes(c: Container, rng: Rng, kind: FolKind, cx: number, cy: number, z: number, w: number, h: number, count: number, rMin: number, rMax: number): void {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < count; i++) pts.push([cx + (rng.next() - 0.5) * w, cy + (rng.next() - 0.5) * h, rMin + rng.next() * (rMax - rMin)]);
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of pts) foliage(c, kind, x, y, z + r * 0.4, r, rng.int(4));
}

function tree(c: Container, shadows: Container, rng: Rng, kind: FolKind, cx: number, cy: number, baseZ: number, z: number, R: number): void {
  shadow(shadows, cx + R * 0.75, cy + R * 0.55, R * 1.35, R * 0.95, 0.85);
  const t = new Graphics();
  t.poly(poly([cx - 3, cy, baseZ], [cx + 3, cy, baseZ], [cx + 2, cy, z - R * 0.3], [cx - 2, cy, z - R * 0.3])).fill(PAL.trunk);
  t.poly(poly([cx + 0.5, cy, baseZ], [cx + 3, cy, baseZ], [cx + 2, cy, z - R * 0.3], [cx + 0.5, cy, z - R * 0.3])).fill(0x5b412c);
  c.addChild(t);
  const lobes: [number, number, number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng.next() * 0.5;
    lobes.push([cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R * 0.38, z - 6 + rng.next() * 8, R * (0.5 + rng.next() * 0.12)]);
  }
  lobes.sort((a, b) => a[1] - b[1]);
  for (const [x, y, zz, r] of lobes.slice(0, 3)) foliage(c, kind, x, y, zz, r, rng.int(4));
  foliage(c, kind, cx, cy, z + 6, R * 0.72, rng.int(4));
  for (const [x, y, zz, r] of lobes.slice(3)) foliage(c, kind, x, y, zz, r, rng.int(4));
  foliage(c, kind, cx - R * 0.12, cy - R * 0.1, z + 14, R * 0.42, rng.int(4));
}

// ----------------------------------------------------------------------
export function buildEnvironment(level: LevelDef): EnvLayers {
  const rng = new Rng(20261128);
  const W = level.worldSize.width, H = level.worldSize.height;
  const WD = level.wallDepth, SW = level.sideWall;

  const ground = new Container();
  const gPave = new Graphics();
  const shadowsC = new Container();
  const glowC = new Container();
  const gArch = new Graphics();
  const decoC = new Container();
  ground.addChild(gPave);

  // ---------- exterior ----------
  gPave.rect(-1600, -600, W + 3200, H * K + 1200).fill(0xcdbfa8);
  for (let x = -1600; x < W + 1600; x += 36) gPave.rect(x, -600, 1, H * K + 1200).fill({ color: 0xbfb199, alpha: 0.45 });

  // ---------- pavimento de losas con bisel ----------
  const tileW = 48, tileH = 30;
  for (let y = WD, row = 0; y < H - WD; y += tileH, row++) {
    const off = row % 2 ? tileW / 2 : 0;
    for (let x = SW - off; x < W - SW; x += tileW) {
      const x0 = Math.max(SW, x), x1 = Math.min(W - SW, x + tileW);
      const y1 = Math.min(H - WD, y + tileH);
      const r = rng.next();
      const col = r < 0.4 ? PAL.paveA : r < 0.75 ? PAL.paveB : r < 0.93 ? PAL.paveC : 0xe5d9c4;
      gPave.rect(x0, py(y), x1 - x0, (y1 - y) * K).fill(col);
      gPave.rect(x0, py(y), x1 - x0, 1.1).fill({ color: 0xffffff, alpha: 0.45 });
      gPave.rect(x0, py(y1) - 1.2, x1 - x0, 1.2).fill({ color: 0xb8a88f, alpha: 0.55 });
      gPave.rect(x1 - 0.9, py(y), 0.9, (y1 - y) * K).fill({ color: 0xb8a88f, alpha: 0.5 });
    }
  }
  const noise = new TilingSprite({ texture: stoneNoiseTexture(), width: W - 2 * SW, height: (H - 2 * WD) * K });
  noise.position.set(SW, py(WD));
  noise.alpha = 0.9;
  ground.addChild(noise);

  // ---------- anillo radial alrededor del olivo ----------
  const olive = level.obstacles.find((o) => o.visual === 'olive');
  const ringG = new Graphics();
  if (olive && olive.kind === 'circle') {
    const { x: ox, y: oy } = olive;
    const RING = 162;
    ringG.ellipse(ox, py(oy), RING + 4, (RING + 4) * K).fill(PAL.stoneFront);
    ringG.ellipse(ox, py(oy), RING, RING * K).fill(0xe3d7c3);
    for (let r = RING; r > olive.r; r -= 16) {
      ringG.ellipse(ox, py(oy), r, r * K).stroke({ width: 1, color: 0xb8a88f, alpha: 0.75 });
      ringG.ellipse(ox, py(oy) + 1, r - 1, (r - 1) * K).stroke({ width: 0.8, color: 0xffffff, alpha: 0.35 });
    }
    for (let a = 0; a < 360; a += 10) {
      const t = (a * Math.PI) / 180;
      ringG.moveTo(ox + Math.cos(t) * olive.r, py(oy + Math.sin(t) * olive.r)).lineTo(ox + Math.cos(t) * RING, py(oy + Math.sin(t) * RING)).stroke({ width: 0.8, color: 0xb8a88f, alpha: 0.6 });
    }
  }
  ground.addChild(ringG);

  // ---------- suelo de portales ----------
  const portalFloor = new Graphics();
  for (const e of level.exits) {
    const y0 = e.side === 'top' ? 0 : H - WD, y1 = e.side === 'top' ? WD : H + 30;
    portalFloor.poly(poly([e.x0, y0, 0], [e.x1, y0, 0], [e.x1, y1, 0], [e.x0, y1, 0])).fill(e.color);
    for (let i = 0; i < 4; i++) {
      const yy = e.side === 'top' ? 8 + i * 10 : H - WD + 6 + i * 10;
      portalFloor.poly(poly([e.x0 + 14, yy, 0], [e.x1 - 14, yy, 0], [e.x1 - 14, yy + 4, 0], [e.x0 + 14, yy + 4, 0])).fill({ color: 0xffffff, alpha: 0.5 });
    }
    const cx = (e.x0 + e.x1) / 2, w = e.x1 - e.x0;
    const gl = new Sprite(glowTexture(e.color));
    gl.anchor.set(0.5);
    gl.position.set(px(cx), py(e.side === 'top' ? WD + 8 : H - WD - 8));
    gl.width = w * 2.1;
    gl.height = 90 * K;
    gl.alpha = 0.55;
    glowC.addChild(gl);
  }
  ground.addChild(portalFloor, shadowsC, glowC);

  // ---------- sombras de muros (sol arriba-izquierda) ----------
  const wallSh = new Sprite(vGradientTexture('wallsh', [[0, 0x3a2a1a, 0.34], [0.5, 0x3a2a1a, 0.12], [1, 0x3a2a1a, 0]]));
  wallSh.position.set(SW, py(WD)); wallSh.width = W - 2 * SW; wallSh.height = 46 * K;
  shadowsC.addChild(wallSh);
  const leftSh = new Sprite(hGradientTexture('lsh', [[0, 0x3a2a1a, 0.3], [1, 0x3a2a1a, 0]]));
  leftSh.position.set(SW, py(WD)); leftSh.width = 30; leftSh.height = (H - 2 * WD) * K;
  shadowsC.addChild(leftSh);
  const rightAo = new Sprite(hGradientTexture('rao', [[0, 0x3a2a1a, 0], [1, 0x3a2a1a, 0.16]]));
  rightAo.position.set(W - SW - 14, py(WD)); rightAo.width = 14; rightAo.height = (H - 2 * WD) * K;
  shadowsC.addChild(rightAo);
  const botAo = new Sprite(vGradientTexture('bao', [[0, 0x3a2a1a, 0], [1, 0x3a2a1a, 0.18]]));
  botAo.position.set(SW, py(H - WD - 16)); botAo.width = W - 2 * SW; botAo.height = 16 * K;
  shadowsC.addChild(botAo);
  if (olive && olive.kind === 'circle') shadow(shadowsC, olive.x + 30, olive.y + 26, olive.r + 46, olive.r + 30, 0.75);

  ground.addChild(gArch, decoC);

  // ---------- fachada superior ----------
  const topSegs = level.obstacles.filter((o) => o.kind === 'rect' && o.visual === 'wall' && o.y === 0) as Extract<Obstacle, { kind: 'rect' }>[];
  for (const e of level.exits.filter((q) => q.side === 'top')) {
    gArch.poly(poly([e.x0, 0, 0], [e.x1, 0, 0], [e.x1, 0, 74], [e.x0, 0, 74])).fill(e.color);
    const grad = new Sprite(vGradientTexture('pin', [[0, 0x000000, 0.25], [0.6, 0xffffff, 0.0], [1, 0xffffff, 0.55]]));
    grad.position.set(px(e.x0, 74), py(0, 74));
    grad.width = e.x1 - e.x0;
    grad.height = 74 * 0.8;
    decoC.addChild(grad);
  }
  const cafe = level.obstacles.find((o) => o.visual === 'cafe') as Extract<Obstacle, { kind: 'rect' }> | undefined;
  for (const s of topSegs) {
    box(gArch, s.x, -30, s.w, s.h + 30, 0, TOP_WALL_Z, WALL);
    gArch.poly(poly([s.x, s.h, 0], [s.x + s.w, s.h, 0], [s.x + s.w, s.h, 8], [s.x, s.h, 8])).fill(0xc9bfae);
    for (let z = 22, k = 0; z < TOP_WALL_Z - 8; z += 13, k++) {
      gArch.poly(poly([s.x, s.h, z], [s.x + s.w, s.h, z], [s.x + s.w, s.h, z + 0.8], [s.x, s.h, z + 0.8])).fill({ color: PAL.wallLine, alpha: 0.7 });
      for (let x = s.x + 10 + (k % 2) * 20; x < s.x + s.w - 4; x += 40) {
        gArch.poly(poly([x, s.h, z - 13], [x + 0.8, s.h, z - 13], [x + 0.8, s.h, z], [x, s.h, z])).fill({ color: PAL.wallLine, alpha: 0.5 });
      }
    }
    for (let x = s.x + 26; x < s.x + s.w - 30; x += 58) {
      if (cafe && x + 22 > cafe.x && x < cafe.x + cafe.w) continue;
      gArch.poly(poly([x - 2, s.h, 48], [x + 24, s.h, 48], [x + 24, s.h, 84], [x - 2, s.h, 84])).fill(0xc2b6a3);
      gArch.poly(poly([x, s.h, 50], [x + 22, s.h, 50], [x + 22, s.h, 82], [x, s.h, 82])).fill(0x4d5964);
      gArch.poly(poly([x + 2, s.h, 52], [x + 20, s.h, 52], [x + 20, s.h, 72], [x + 2, s.h, 72])).fill({ color: PAL.warmLight, alpha: 0.75 });
      gArch.poly(poly([x + 10.5, s.h, 50], [x + 11.5, s.h, 50], [x + 11.5, s.h, 82], [x + 10.5, s.h, 82])).fill(0x3b4148);
      gArch.poly(poly([x - 4, s.h + 3, 46], [x + 26, s.h + 3, 46], [x + 26, s.h + 3, 49], [x - 4, s.h + 3, 49])).fill(0xd8cfbf);
    }
    box(gArch, s.x - 2, s.h - 6, s.w + 4, 8, TOP_WALL_Z - 6, TOP_WALL_Z + 2, { top: 0xf4efe6, front: 0xd2c9ba, side: 0xc2b8a8 });
  }
  bushes(decoC, rng, 'bush', W * 0.3, -8, TOP_WALL_Z + 2, W * 0.16, 18, 9, 7, 10);
  bushes(decoC, rng, 'flowers', W * 0.72, -8, TOP_WALL_Z + 2, W * 0.16, 18, 9, 7, 10);
  bushes(decoC, rng, 'bush', 22, -8, TOP_WALL_Z + 2, 34, 18, 4, 8, 11);
  bushes(decoC, rng, 'bush', W - 22, -8, TOP_WALL_Z + 2, 34, 18, 4, 8, 11);
  foliage(decoC, 'green', -12, -22, TOP_WALL_Z + 34, 48, 1);
  foliage(decoC, 'green', W + 12, -22, TOP_WALL_Z + 34, 48, 2);

  for (const e of level.exits.filter((q) => q.side === 'top')) {
    gArch.poly(poly([e.x0, 0, 0], [e.x0, WD, 0], [e.x0, WD, 74], [e.x0, 0, 74])).fill(PAL.frameDark);
    gArch.poly(poly([e.x1, 0, 0], [e.x1, WD, 0], [e.x1, WD, 74], [e.x1, 0, 74])).fill(PAL.frameDark);
    box(gArch, e.x0 - 12, WD - 7, 12, 7, 0, TOP_WALL_Z - 6, FRAME);
    box(gArch, e.x1, WD - 7, 12, 7, 0, TOP_WALL_Z - 6, FRAME);
    gArch.poly(poly([e.x0 - 1.5, WD, 0], [e.x0, WD, 0], [e.x0, WD, 74], [e.x0 - 1.5, WD, 74])).fill({ color: e.color, alpha: 0.9 });
    gArch.poly(poly([e.x1, WD, 0], [e.x1 + 1.5, WD, 0], [e.x1 + 1.5, WD, 74], [e.x1, WD, 74])).fill({ color: e.color, alpha: 0.9 });
    for (const xx of [e.x0 - 28, e.x1 + 22]) {
      const gl = new Sprite(glowTexture(PAL.warmLight));
      gl.anchor.set(0.5); gl.position.set(px(xx + 3), py(WD, 46)); gl.width = 34; gl.height = 46; gl.alpha = 0.55;
      decoC.addChild(gl);
      const lamp = new Graphics();
      lamp.poly(poly([xx, WD, 34], [xx + 6, WD, 34], [xx + 6, WD, 58], [xx, WD, 58])).fill(0xfff1c9);
      lamp.poly(poly([xx - 1, WD, 33], [xx + 7, WD, 33], [xx + 7, WD, 35], [xx - 1, WD, 35])).fill(PAL.frameDark);
      decoC.addChild(lamp);
    }
  }

  // ---------- muros laterales con seto ----------
  for (const s of level.obstacles) {
    if (s.kind !== 'rect' || s.visual !== 'wall' || s.y !== WD) continue;
    box(gArch, s.x, s.y, s.w, s.h, 0, SIDE_WALL_Z, STONE);
    for (let y = s.y + 4; y < s.y + s.h; y += 13) {
      foliage(decoC, rng.next() < 0.15 ? 'flowers' : 'bush', s.x + s.w / 2 + (rng.next() - 0.5) * 6, y, SIDE_WALL_Z + 6, 10 + rng.next() * 3, rng.int(4));
    }
  }

  // ---------- props ----------
  const props: Container[] = [];
  for (const o of level.obstacles) {
    if (o.visual === 'wall') continue;
    const c = new Container();
    if (o.kind === 'rect') {
      c.zIndex = o.y + o.h;
      if (o.visual !== 'cafe') shadow(shadowsC, o.x + o.w / 2 + 8, o.y + o.h / 2 + 6, o.w * 0.75, o.h * 0.75, 0.7);
      drawRectProp(c, shadowsC, gPave, gArch, rng, o);
    } else if (o.kind === 'circle') {
      c.zIndex = o.y + o.r;
      drawCircleProp(c, shadowsC, glowC, rng, o);
    }
    props.push(c);
  }

  // ---------- dinteles superiores (delante de quien entra) ----------
  for (const e of level.exits.filter((q) => q.side === 'top')) {
    const c = new Container();
    const lg = new Graphics();
    box(lg, e.x0 - 12, WD - 9, e.x1 - e.x0 + 24, 9, 74, TOP_WALL_Z - 4, FRAME);
    lg.poly(poly([e.x0 - 12, WD, TOP_WALL_Z - 5], [e.x1 + 12, WD, TOP_WALL_Z - 5], [e.x1 + 12, WD, TOP_WALL_Z - 4], [e.x0 - 12, WD, TOP_WALL_Z - 4])).fill({ color: 0xffffff, alpha: 0.25 });
    lg.poly(poly([e.x0, WD, 71], [e.x1, WD, 71], [e.x1, WD, 75], [e.x0, WD, 75])).fill(e.color);
    c.addChild(lg);
    c.zIndex = WD + 0.5;
    props.push(c);
  }

  // ---------- muro inferior (primer plano) ----------
  const fg = new Container();
  const fgG = new Graphics();
  const fgDeco = new Container();
  fg.addChild(fgG, fgDeco);
  const botSegs = level.obstacles.filter((o) => o.kind === 'rect' && o.visual === 'wall' && o.y === H - WD) as Extract<Obstacle, { kind: 'rect' }>[];
  for (const s of botSegs) {
    box(fgG, s.x, s.y, s.w, s.h + 40, 0, BOTTOM_WALL_Z, STONE);
    fgG.poly(poly([s.x, s.y, BOTTOM_WALL_Z], [s.x + s.w, s.y, BOTTOM_WALL_Z], [s.x + s.w, s.y, BOTTOM_WALL_Z - 1], [s.x, s.y, BOTTOM_WALL_Z - 1])).fill({ color: 0xffffff, alpha: 0.5 });
    const n = Math.max(2, Math.floor(s.w / 13));
    for (let i = 0; i < n; i++) {
      foliage(fgDeco, rng.next() < 0.2 ? 'flowers' : 'bush', s.x + 8 + ((s.w - 16) * (i + 0.5)) / n + (rng.next() - 0.5) * 5, s.y + 14 + rng.next() * 14, BOTTOM_WALL_Z + 6, 10 + rng.next() * 3, rng.int(4));
    }
  }
  for (const e of level.exits.filter((q) => q.side === 'bottom')) {
    box(fgG, e.x0 - 14, H - WD - 4, 14, WD + 44, 0, 74, WALL);
    box(fgG, e.x1, H - WD - 4, 14, WD + 44, 0, 74, WALL);
    box(fgG, e.x0 - 14, H - WD - 4, e.x1 - e.x0 + 28, 14, 60, 78, FRAME);
    fgG.poly(poly([e.x0, H - WD + 10, 57], [e.x1, H - WD + 10, 57], [e.x1, H - WD + 10, 61], [e.x0, H - WD + 10, 61])).fill(e.color);
    fgG.poly(poly([e.x0 - 1.5, H - WD - 4, 0], [e.x0, H - WD - 4, 0], [e.x0, H - WD - 4, 60], [e.x0 - 1.5, H - WD - 4, 60])).fill({ color: e.color, alpha: 0.9 });
    fgG.poly(poly([e.x1, H - WD - 4, 0], [e.x1 + 1.5, H - WD - 4, 0], [e.x1 + 1.5, H - WD - 4, 60], [e.x1, H - WD - 4, 60])).fill({ color: e.color, alpha: 0.9 });
    for (const xx of [e.x0 - 10, e.x1 + 4]) {
      fgG.poly(poly([xx, H - WD - 4, 26], [xx + 6, H - WD - 4, 26], [xx + 6, H - WD - 4, 46], [xx, H - WD - 4, 46])).fill(0xfff1c9);
      const gl = new Sprite(glowTexture(PAL.warmLight));
      gl.anchor.set(0.5); gl.position.set(px(xx + 3), py(H - WD - 4, 36)); gl.width = 30; gl.height = 40; gl.alpha = 0.5;
      fgDeco.addChild(gl);
    }
  }

  // ---------- iluminación global ----------
  const light = new Container();
  const ls = new Sprite(lightingTexture());
  ls.position.set(-12, py(0, 110));
  ls.width = W + 24;
  ls.height = py(H) + 14 - py(0, 110);
  light.addChild(ls);

  return { ground, props, foreground: fg, light };
}

// ----------------------------------------------------------------------
function planterBox(g: Graphics, x: number, y: number, w: number, h: number, z: number): void {
  box(g, x, y, w, h, 0, z, STONE);
  g.poly(poly([x, y + h, z], [x + w, y + h, z], [x + w, y + h, z - 1.2], [x, y + h, z - 1.2])).fill({ color: 0xffffff, alpha: 0.55 });
  g.poly(poly([x + 3, y + 3, z], [x + w - 3, y + 3, z], [x + w - 3, y + h - 3, z], [x + 3, y + h - 3, z])).fill(PAL.soil);
}

function drawRectProp(c: Container, shadows: Container, gPave: Graphics, gArch: Graphics, rng: Rng, o: Extract<Obstacle, { kind: 'rect' }>): void {
  const { x, y, w, h } = o;
  const pg = new Graphics();
  c.addChild(pg);
  switch (o.visual) {
    case 'planter': {
      planterBox(pg, x, y, w, h, 16);
      const big = w * h > 3000;
      bushes(c, rng, big ? 'flowers' : 'bush', x + w / 2, y + h / 2, 16, w - 12, h - 10, Math.max(5, Math.floor((w * h) / 240)), 8, 12);
      if (big) bushes(c, rng, 'lavender', x + w / 2, y + h / 2 + 4, 20, w - 24, h - 20, 4, 7, 9);
      break;
    }
    case 'treePlanter':
    case 'blossomPlanter': {
      planterBox(pg, x, y, w, h, 16);
      bushes(c, rng, 'bush', x + w / 2, y + h / 2, 16, w - 10, h - 8, 5, 7, 9);
      const blossom = o.visual === 'blossomPlanter';
      tree(c, shadows, rng, blossom ? 'blossom' : 'green', x + w / 2, y + h / 2, 16, 84, blossom ? 38 : 44);
      break;
    }
    case 'cafe': {
      gPave.rect(x, py(y), w, h * K).fill(0xd6c8af);
      for (let yy = y + 10; yy < y + h; yy += 12) gPave.rect(x, py(yy), w, 0.8).fill({ color: 0xbfae92, alpha: 0.9 });
      gArch.poly(poly([x + 6, y, 4], [x + w - 6, y, 4], [x + w - 6, y, 68], [x + 6, y, 68])).fill(0x3b4148);
      gArch.poly(poly([x + 9, y, 7], [x + w - 9, y, 7], [x + w - 9, y, 60], [x + 9, y, 60])).fill(0x6c5a45);
      gArch.poly(poly([x + 9, y, 7], [x + w - 9, y, 7], [x + w - 9, y, 60], [x + 9, y, 60])).fill({ color: PAL.warmLight, alpha: 0.7 });
      for (let k = 0; k <= 5; k++) {
        const xx = x + 9 + ((w - 18) * k) / 5;
        gArch.poly(poly([xx - 1, y, 7], [xx + 1, y, 7], [xx + 1, y, 60], [xx - 1, y, 60])).fill(0x3b4148);
      }
      gArch.poly(poly([x + 2, y, 62], [x + w - 2, y, 62], [x + w - 2, y, 74], [x + 2, y, 74])).fill(0x5a3f2c);
      for (let k = 0; k < 9; k++) {
        const xx = x + 4 + ((w - 8) * k) / 9;
        gArch.poly(poly([xx, y + 6, 58], [xx + (w - 8) / 18, y + 6, 58], [xx + (w - 8) / 18, y, 66], [xx, y, 66])).fill(k % 2 ? 0xf4efe6 : 0x2f5d50);
      }
      const tables: [number, number][] = [];
      for (let ty = y + 20; ty < y + h - 24; ty += 26) for (let tx = x + 24; tx < x + w - 14; tx += 38) tables.push([tx + (ty % 2 ? 10 : 0), ty]);
      for (const [tx, ty] of tables) {
        shadow(shadows, tx + 4, ty + 3, 12, 9, 0.6);
        for (const [dx, dy] of [[-8, 0], [8, 0], [0, -7], [0, 7]]) box(pg, tx + dx - 2.5, ty + dy - 2.5, 5, 5, 0, 8, { top: 0x5a4636, front: 0x45352a, side: 0x3c2e24 });
        cylinder(pg, tx, ty, 6, 0, 11, 0x8a6a4c, 0xb08e6c);
      }
      planterBox(pg, x, y + h - 12, w, 12, 16);
      bushes(c, rng, 'flowers', x + w / 2, y + h - 6, 16, w - 8, 6, 15, 7, 9);
      const umb = new Graphics();
      c.addChild(umb);
      for (const [ux, uy] of [[x + 46, y + 38], [x + w / 2 + 6, y + 56], [x + w - 44, y + 36]] as [number, number][]) {
        shadow(shadows, ux + 18, uy + 14, 36, 26, 0.55);
        umb.poly(poly([ux - 1, uy, 0], [ux + 1, uy, 0], [ux + 1, uy, 56], [ux - 1, uy, 56])).fill(PAL.metal);
        const sx = px(ux, 58), sy = py(uy, 58);
        const N = 10, R = 31;
        for (let k = 0; k < N; k++) {
          const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
          const mid = (a0 + a1) / 2;
          const lit = -(Math.cos(mid) * 0.6 + Math.sin(mid) * 0.8);
          const col = lit > 0.3 ? 0xffffff : lit > -0.3 ? 0xf1ede5 : 0xd8d1c3;
          umb.poly([sx, sy - 5, sx + Math.cos(a0) * R, sy + Math.sin(a0) * R * K, sx + Math.cos(a1) * R, sy + Math.sin(a1) * R * K]).fill(col);
        }
        const rim: number[] = [];
        for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI * 2; rim.push(sx + Math.cos(a) * R, sy + Math.sin(a) * R * K); }
        umb.poly(rim, false).stroke({ width: 1, color: 0xc9c0b0, alpha: 0.8 });
        umb.circle(sx, sy - 5, 2).fill(PAL.metal);
      }
      break;
    }
    case 'bench':
    case 'benchV': {
      box(pg, x + 3, y + 3, w - 6, h - 6, 0, 6, { top: PAL.metal, front: PAL.metal, side: 0x2c3036 });
      box(pg, x, y, w, h, 6, 10, { top: PAL.wood, front: PAL.woodDark, side: PAL.woodDark });
      if (o.visual === 'benchV') {
        for (let yy = y + 6; yy < y + h; yy += 6) pg.rect(px(x, 10), py(yy, 10), w, 0.9).fill({ color: PAL.woodDark, alpha: 0.85 });
        box(pg, o.x < 320 ? x : x + w - 4, y, 4, h, 10, 22, { top: 0xd99a5a, front: PAL.woodDark, side: PAL.woodDark });
      } else for (let xx = x + 6; xx < x + w; xx += 6) pg.rect(px(xx, 10), py(y, 10), 0.9, h * K).fill({ color: PAL.woodDark, alpha: 0.85 });
      break;
    }
    case 'bin': {
      cylinder(pg, x + w / 2, y + h / 2, w / 2 - 2, 0, 18, 0x50555d, 0x6d737c);
      pg.ellipse(px(x + w / 2, 18), py(y + h / 2, 18), w / 2 - 5, (w / 2 - 5) * K).fill(0x2a2d33);
      break;
    }
    default:
      box(pg, x, y, w, h, 0, 14, STONE);
  }
}

function drawCircleProp(c: Container, shadows: Container, glows: Container, rng: Rng, o: Extract<Obstacle, { kind: 'circle' }>): void {
  const { x, y, r } = o;
  const pg = new Graphics();
  c.addChild(pg);
  if (o.visual === 'lamp') {
    shadow(shadows, x + 14, y + 8, 9, 5, 0.8);
    const gl = new Sprite(glowTexture(PAL.warmLight));
    gl.anchor.set(0.5); gl.position.set(px(x), py(y)); gl.width = 70; gl.height = 70 * K; gl.alpha = 0.35;
    glows.addChild(gl);
    cylinder(pg, x, y, 4.5, 0, 5, PAL.metal, 0x5a6068);
    pg.poly(poly([x - 1.6, y, 0], [x + 1.6, y, 0], [x + 1.6, y, 80], [x - 1.6, y, 80])).fill(PAL.metal);
    pg.poly(poly([x - 1.6, y, 0], [x - 0.4, y, 0], [x - 0.4, y, 80], [x - 1.6, y, 80])).fill(0x6a717a);
    cylinder(pg, x, y, 11, 79, 83, 0x2f343b, 0xe4e7ea);
    pg.ellipse(px(x, 79), py(y, 79) + 1, 8, 3).fill({ color: 0xfff1c9, alpha: 0.95 });
    return;
  }
  if (o.visual === 'olive') {
    cylinder(pg, x, y, r, 0, 18, PAL.stoneFront, PAL.stoneTop);
    pg.ellipse(px(x, 18), py(y, 18), r, r * K).stroke({ width: 1.2, color: 0xffffff, alpha: 0.6 });
    pg.ellipse(px(x, 18), py(y, 18), r - 10, (r - 10) * K).fill(PAL.soil);
    for (const [a0, a1] of [[25, 80], [100, 155], [205, 250], [290, 335]]) {
      const top: number[] = [], front: number[] = [];
      for (let a = a0; a <= a1; a += 5) { const t = (a * Math.PI) / 180; top.push(px(x + Math.cos(t) * (r + 1), 20), py(y + Math.sin(t) * (r + 1), 20)); }
      for (let a = a1; a >= a0; a -= 5) { const t = (a * Math.PI) / 180; top.push(px(x + Math.cos(t) * (r - 9), 20), py(y + Math.sin(t) * (r - 9), 20)); }
      if (a0 < 180) {
        for (let a = a0; a <= a1; a += 5) { const t = (a * Math.PI) / 180; front.push(px(x + Math.cos(t) * (r + 1), 20), py(y + Math.sin(t) * (r + 1), 20)); }
        for (let a = a1; a >= a0; a -= 5) { const t = (a * Math.PI) / 180; front.push(px(x + Math.cos(t) * (r + 1), 15), py(y + Math.sin(t) * (r + 1), 15)); }
        pg.poly(front).fill(PAL.woodDark);
      }
      pg.poly(top).fill(PAL.wood);
      for (let a = a0 + 4; a < a1; a += 6) {
        const t = (a * Math.PI) / 180;
        pg.moveTo(px(x + Math.cos(t) * (r + 1), 20), py(y + Math.sin(t) * (r + 1), 20)).lineTo(px(x + Math.cos(t) * (r - 9), 20), py(y + Math.sin(t) * (r - 9), 20)).stroke({ width: 0.7, color: PAL.woodDark, alpha: 0.6 });
      }
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + rng.next() * 0.2, d = r - 22;
      foliage(c, 'lavender', x + Math.cos(a) * d, y + Math.sin(a) * d, 24, 10 + rng.next() * 3, rng.int(4));
    }
    const tg = new Graphics();
    tg.poly(poly([x - 9, y + 4, 18], [x + 8, y + 4, 18], [x + 5, y, 46], [x + 13, y, 64], [x + 4, y, 66], [x - 1, y, 52], [x - 10, y, 66], [x - 15, y, 62], [x - 5, y, 44])).fill(PAL.trunk);
    tg.poly(poly([x + 1, y + 4, 18], [x + 8, y + 4, 18], [x + 5, y, 46], [x + 13, y, 64], [x + 7, y, 65], [x + 2, y, 48])).fill(0x5b412c);
    c.addChild(tg);
    const R = 66;
    const lobes: [number, number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      lobes.push([x + Math.cos(a) * R * 0.5, y - 8 + Math.sin(a) * R * 0.42, R * (0.42 + rng.next() * 0.1)]);
    }
    lobes.sort((a, b) => a[1] - b[1]);
    for (const [lx, ly, lr] of lobes.slice(0, 4)) foliage(c, 'olive', lx, ly, 84, lr, rng.int(4), 0.97);
    foliage(c, 'olive', x, y - 8, 92, R * 0.66, 1, 0.97);
    for (const [lx, ly, lr] of lobes.slice(4)) foliage(c, 'olive', lx, ly, 84, lr, rng.int(4), 0.97);
    foliage(c, 'olive', x - 10, y - 16, 104, R * 0.36, 2, 0.97);
  }
}
