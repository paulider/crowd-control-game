import { Container, Graphics, Renderer, Sprite, Texture } from 'pixi.js';
import { AgentState, Simulation } from '../simulation/simulation';
import { HAIRS, PANTS, SHIRTS, SKINS } from './palette';
import { K } from './projection';

const VARIANTS = 32;
const FRAMES = 4;
const TEX_RES = 4;
const AGENT_SCALE = 1.25;

interface Look {
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  shoes: number;
  bag: 0 | 1 | 2; // 0 nada, 1 mochila, 2 bandolera
  long: boolean;
  dress: boolean;
  cap: number; // 0 = sin gorra
}

const shade = (c: number, f: number) => {
  const r = Math.min(255, Math.max(0, ((c >> 16) & 255) * f));
  const g = Math.min(255, Math.max(0, ((c >> 8) & 255) * f));
  const b = Math.min(255, Math.max(0, (c & 255) * f));
  return (r << 16) | (g << 8) | b;
};

/** Peatón en vista 3/4 cenital, luz desde arriba-izquierda. Origen en los pies. */
function drawPerson(g: Graphics, L: Look, frame: number, back: boolean): void {
  const sw = [0, 1.7, 0, -1.7][frame];
  const bob = frame % 2 ? -0.4 : 0;
  // sombra suave proyectada hacia abajo-derecha
  g.ellipse(2.2, 0.8, 6.2, 2.6).fill({ color: 0x2a2018, alpha: 0.1 });
  g.ellipse(1.6, 0.6, 4.8, 2.1).fill({ color: 0x2a2018, alpha: 0.14 });
  g.ellipse(1.1, 0.4, 3.4, 1.5).fill({ color: 0x2a2018, alpha: 0.16 });
  // piernas
  const lx = -2.9 + sw * 0.3, rx = 0.5 - sw * 0.3;
  g.roundRect(lx, -9 + bob, 2.4, 8.6 - (sw > 0 ? 0.7 : 0), 1).fill(L.pants);
  g.roundRect(rx, -9 + bob, 2.4, 8.6 - (sw < 0 ? 0.7 : 0), 1).fill(shade(L.pants, 0.82));
  g.roundRect(lx - 0.2, -1.3 - (sw > 0 ? 0.7 : 0), 2.8, 1.5, 0.7).fill(L.shoes);
  g.roundRect(rx - 0.2, -1.3 - (sw < 0 ? 0.7 : 0), 2.8, 1.5, 0.7).fill(shade(L.shoes, 0.8));
  // mochila (detrás)
  if (L.bag === 1 && !back) g.roundRect(-3.2, -17.5 + bob, 6.4, 3, 1.2).fill(shade(0x3b3f46, 1.1));
  // brazos
  const ay = -16.6 + bob;
  g.roundRect(-5.4, ay - sw * 0.4, 2, 7.2, 1).fill(shade(L.shirt, 1.04));
  g.roundRect(3.4, ay + sw * 0.4, 2, 7.2, 1).fill(shade(L.shirt, 0.8));
  g.circle(-4.4, ay + 7.4 - sw * 0.4, 1.05).fill(L.skin);
  g.circle(4.4, ay + 7.4 + sw * 0.4, 1.05).fill(shade(L.skin, 0.85));
  // torso / vestido
  if (L.dress) {
    g.poly([-3.7, -17.4 + bob, 3.7, -17.4 + bob, 4.6, -6.6 + bob, -4.6, -6.6 + bob]).fill(L.shirt);
    g.poly([1.2, -17.4 + bob, 3.7, -17.4 + bob, 4.6, -6.6 + bob, 1.8, -6.6 + bob]).fill(shade(L.shirt, 0.82));
  } else {
    g.roundRect(-3.7, -17.6 + bob, 7.4, 9.4, 2.4).fill(L.shirt);
    g.roundRect(1.4, -17.2 + bob, 2.3, 8.8, 1.4).fill(shade(L.shirt, 0.8));
    g.rect(-3.7, -9.2 + bob, 7.4, 1.1).fill(shade(L.pants, 0.9));
  }
  g.roundRect(-3.3, -17.6 + bob, 4.2, 2, 1).fill({ color: 0xffffff, alpha: 0.22 });
  if (L.bag === 2) g.poly([-3.4, -17 + bob, -2.4, -17 + bob, 3.6, -10 + bob, 2.6, -10 + bob]).fill(0x3a2a20);
  if (L.bag === 1 && back) {
    g.roundRect(-3, -16.8 + bob, 6, 7, 1.8).fill(0x3b3f46);
    g.roundRect(-3, -16.8 + bob, 6, 2, 1).fill(0x50555d);
  }
  // cuello y cabeza
  g.rect(-1, -18.6 + bob, 2, 1.4).fill(shade(L.skin, 0.9));
  const hy = -21 + bob;
  g.circle(0, hy, 3.3).fill(L.skin);
  g.circle(1.1, hy + 0.6, 2.4).fill({ color: shade(L.skin, 0.85), alpha: 0.6 });
  if (back) {
    g.circle(0, hy - 0.2, 3.4).fill(L.hair);
    if (L.long) g.roundRect(-3.2, hy, 6.4, 5.4, 2).fill(L.hair);
  } else {
    g.ellipse(0, hy - 1.5, 3.45, 2.4).fill(L.hair);
    if (L.long) { g.roundRect(-3.7, hy - 1, 1.7, 5, 0.8).fill(L.hair); g.roundRect(2, hy - 1, 1.7, 5, 0.8).fill(L.hair); }
  }
  if (L.cap) {
    g.ellipse(0, hy - 1.9, 3.5, 2.2).fill(L.cap);
    if (!back) g.ellipse(0, hy - 0.3, 3, 1).fill(shade(L.cap, 0.75));
  }
  g.circle(-1.2, hy - 1.6, 1.1).fill({ color: 0xffffff, alpha: 0.22 });
}

export class AgentRenderer {
  readonly sprites: Sprite[] = [];
  private static atlas: Texture[] | null = null; // [variant][back][frame], compartido entre rondas
  private textures: Texture[];
  private prevX: Float32Array;
  private prevY: Float32Array;

  constructor(private renderer: Renderer, layer: Container, private sim: Simulation) {
    if (!AgentRenderer.atlas) AgentRenderer.atlas = this.buildTextures();
    this.textures = AgentRenderer.atlas;
    this.prevX = new Float32Array(sim.total);
    this.prevY = new Float32Array(sim.total);
    for (let i = 0; i < sim.total; i++) {
      const s = new Sprite(this.textures[0]);
      s.anchor.set(7 / 16, 26 / 29);
      s.visible = false;
      this.sprites.push(s);
      layer.addChild(s);
    }
  }

  private buildTextures(): Texture[] {
    const out: Texture[] = [];
    const rng = (n: number) => { n = (n * 2654435761) >>> 0; return n / 4294967296; };
    for (let v = 0; v < VARIANTS; v++) {
      const r = (k: number) => rng(v * 13 + k);
      const look: Look = {
        shirt: SHIRTS[Math.floor(r(1) * SHIRTS.length)],
        pants: PANTS[Math.floor(r(2) * PANTS.length)],
        skin: SKINS[Math.floor(r(3) * SKINS.length)],
        hair: HAIRS[Math.floor(r(4) * HAIRS.length)],
        shoes: r(9) < 0.4 ? 0xf2f2ef : r(9) < 0.7 ? 0x1d1f24 : 0x6b4a33,
        bag: r(5) < 0.3 ? 1 : r(5) < 0.45 ? 2 : 0,
        long: r(6) < 0.35,
        dress: r(7) < 0.14,
        cap: r(8) < 0.12 ? [0xc8473f, 0x2d3a55, 0xf2f2ef, 0xd9a441][Math.floor(r(10) * 4)] : 0,
      };
      for (let back = 0; back < 2; back++) {
        for (let f = 0; f < FRAMES; f++) {
          const g = new Graphics();
          drawPerson(g, look, f, back === 1);
          // marco fijo para que el anchor sea estable
          g.rect(-7, -26, 16, 29).fill({ color: 0, alpha: 0.001 });
          const tex = this.renderer.generateTexture({ target: g, resolution: TEX_RES, antialias: true });
          out.push(tex);
          g.destroy();
        }
      }
    }
    return out;
  }

  /** Guardar posiciones antes de cada paso fijo (interpolación). */
  snapshot(): void {
    this.prevX.set(this.sim.x);
    this.prevY.set(this.sim.y);
  }

  update(alpha: number, debugStuck: boolean): void {
    const sim = this.sim;
    for (let i = 0; i < sim.total; i++) {
      const s = this.sprites[i];
      const st = sim.state[i];
      if (st !== AgentState.Active) {
        s.visible = false;
        continue;
      }
      const x = this.prevX[i] + (sim.x[i] - this.prevX[i]) * alpha;
      const y = this.prevY[i] + (sim.y[i] - this.prevY[i]) * alpha;
      s.visible = true;
      s.position.set(x, y * K);
      s.zIndex = y;
      const vx = sim.vx[i], vy = sim.vy[i];
      const moving = vx * vx + vy * vy > 25;
      const frame = moving ? Math.floor(sim.walkPhase[i]) % FRAMES : 0;
      const back = vy < -Math.abs(vx) * 0.35 ? 1 : 0;
      const v = sim.variant[i] % VARIANTS;
      s.texture = this.textures[(v * 2 + back) * FRAMES + frame];
      s.scale.set(vx < -1 ? -AGENT_SCALE : AGENT_SCALE, AGENT_SCALE);
      const age = sim.time - sim.bornAt[i];
      s.alpha = age < 0.45 ? Math.max(0, age / 0.45) : 1;
      s.tint = debugStuck && sim.stuckT[i] >= 2 ? 0xff3030 : 0xffffff;
    }
  }

  destroy(): void {
    for (const s of this.sprites) s.destroy();
    this.sprites.length = 0;
  }
}
