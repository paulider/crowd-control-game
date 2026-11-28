import { Texture } from 'pixi.js';
import { Rng } from '../core/rng';

/** Texturas procedurales dibujadas con Canvas 2D (gradientes, follaje, sombras suaves). */
const cache = new Map<string, Texture>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
function mix(a: number, b: number, t: number): number {
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

function cached(key: string, make: () => HTMLCanvasElement): Texture {
  let t = cache.get(key);
  if (!t) {
    t = Texture.from(make());
    t.source.scaleMode = 'linear';
    cache.set(key, t);
  }
  return t;
}

export interface FoliagePalette {
  dark: number;
  mid: number;
  light: number;
  hi: number;
  /** Puntos de flor opcionales. */
  bloom?: number[];
}

export const FOLIAGE: Record<string, FoliagePalette> = {
  green: { dark: 0x3f6b22, mid: 0x5e8e2e, light: 0x82b13f, hi: 0xb5d86a },
  bush: { dark: 0x3c6a26, mid: 0x5a8c34, light: 0x7eb14a, hi: 0xa9d26b },
  olive: { dark: 0x56663a, mid: 0x7a8b51, light: 0x9fb072, hi: 0xc9d3a0 },
  blossom: { dark: 0xb5578d, mid: 0xd77eae, light: 0xeda6c9, hi: 0xfbd9ea, bloom: [0xffffff, 0xffe6f2] },
  lavender: { dark: 0x4f6d33, mid: 0x6d8f45, light: 0x8eb25a, hi: 0xb6d184, bloom: [0x8f75d1, 0xa48ae0, 0x7a5fc0] },
  flowers: { dark: 0x3c6a26, mid: 0x5a8c34, light: 0x7eb14a, hi: 0xa9d26b, bloom: [0xe9679b, 0xf4a3c2, 0xffffff] },
};

/** Bola de follaje: cientos de hojas sombreadas con luz desde arriba-izquierda. */
export function foliageTexture(kind: keyof typeof FOLIAGE, variant: number): Texture {
  return cached(`fol:${kind}:${variant}`, () => {
    const pal = FOLIAGE[kind];
    const R = 64, S = R * 2 + 24;
    const [c, ctx] = canvas(S, S);
    const rng = new Rng(9001 + variant * 131 + kind.length * 17);
    const cx = S / 2, cy = S / 2;
    // masa base con gradiente
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, css(pal.light));
    g.addColorStop(0.55, css(pal.mid));
    g.addColorStop(1, css(pal.dark));
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 18) {
      const r = R * (0.86 + rng.next() * 0.1);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.fill();
    // hojas
    const leaves: [number, number, number, number][] = [];
    for (let i = 0; i < 420; i++) {
      const a = rng.next() * Math.PI * 2;
      const d = Math.sqrt(rng.next()) * R * 0.98;
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      const n = d / R;
      const light = (-(x * 0.6 + y * 0.8) / R) * 0.8 + (1 - n * n) * 0.45 + (rng.next() - 0.5) * 0.35;
      leaves.push([x, y, light, rng.next() * Math.PI]);
    }
    leaves.sort((p, q) => p[2] - q[2]);
    for (const [x, y, l, rot] of leaves) {
      const col = l > 0.75 ? pal.hi : l > 0.3 ? mix(pal.mid, pal.light, Math.min(1, (l - 0.3) / 0.45)) : l > -0.2 ? mix(pal.dark, pal.mid, (l + 0.2) / 0.5) : pal.dark;
      ctx.fillStyle = css(col);
      ctx.beginPath();
      ctx.ellipse(cx + x, cy + y, R * 0.105, R * 0.055, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    // flores
    if (pal.bloom) {
      for (let i = 0; i < 70; i++) {
        const a = rng.next() * Math.PI * 2, d = Math.sqrt(rng.next()) * R * 0.9;
        ctx.fillStyle = css(pal.bloom[rng.int(pal.bloom.length)], 0.95);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d - 2, R * (0.035 + rng.next() * 0.03), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // oclusión en la parte inferior derecha
    const o = ctx.createRadialGradient(cx + R * 0.45, cy + R * 0.55, R * 0.2, cx + R * 0.3, cy + R * 0.35, R * 1.05);
    o.addColorStop(0, 'rgba(20,30,10,0.32)');
    o.addColorStop(1, 'rgba(20,30,10,0)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = o;
    ctx.fillRect(0, 0, S, S);
    return c;
  });
}

/** Sombra suave elíptica (se escala al tamaño deseado). */
export function softShadowTexture(): Texture {
  return cached('shadow', () => {
    const S = 128;
    const [c, ctx] = canvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(40,28,18,0.55)');
    g.addColorStop(0.55, 'rgba(40,28,18,0.32)');
    g.addColorStop(1, 'rgba(40,28,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return c;
  });
}

/** Gradiente lineal vertical (de arriba a abajo). */
export function vGradientTexture(key: string, stops: [number, number, number][]): Texture {
  return cached('vg:' + key, () => {
    const [c, ctx] = canvas(4, 128);
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    for (const [o, col, a] of stops) g.addColorStop(o, css(col, a));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    return c;
  });
}
/** Gradiente lineal horizontal (de izquierda a derecha). */
export function hGradientTexture(key: string, stops: [number, number, number][]): Texture {
  return cached('hg:' + key, () => {
    const [c, ctx] = canvas(128, 4);
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    for (const [o, col, a] of stops) g.addColorStop(o, css(col, a));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 4);
    return c;
  });
}

/** Resplandor radial de color. */
export function glowTexture(color: number): Texture {
  return cached('glow:' + color, () => {
    const S = 128;
    const [c, ctx] = canvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, css(color, 0.9));
    g.addColorStop(0.4, css(color, 0.45));
    g.addColorStop(1, css(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return c;
  });
}

/** Textura de grano de piedra para el pavimento (mosaico). */
export function stoneNoiseTexture(): Texture {
  return cached('noise', () => {
    const S = 128;
    const [c, ctx] = canvas(S, S);
    const rng = new Rng(77);
    for (let i = 0; i < 2200; i++) {
      const v = rng.next();
      ctx.fillStyle = v < 0.5 ? `rgba(120,100,70,${0.05 + rng.next() * 0.08})` : `rgba(255,255,255,${0.06 + rng.next() * 0.1})`;
      const s = 0.6 + rng.next() * 1.6;
      ctx.fillRect(rng.next() * S, rng.next() * S, s, s);
    }
    return c;
  });
}

/** Iluminación global: sol cálido arriba-izquierda + viñeta suave. */
export function lightingTexture(): Texture {
  return cached('light', () => {
    const W = 256, H = 400;
    const [c, ctx] = canvas(W, H);
    const sun = ctx.createRadialGradient(W * 0.1, H * 0.05, 10, W * 0.25, H * 0.2, H * 0.9);
    sun.addColorStop(0, 'rgba(255,214,150,0.22)');
    sun.addColorStop(0.5, 'rgba(255,214,150,0.07)');
    sun.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
    v.addColorStop(0, 'rgba(30,24,40,0)');
    v.addColorStop(1, 'rgba(30,24,40,0.26)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    return c;
  });
}
