import { Container, Graphics, Renderer, Sprite, Texture } from 'pixi.js';
import { AgentState, Simulation } from '../simulation/simulation';
import { HAIRS, PANTS, SHIRTS, SKINS } from './palette';
import { K } from './projection';

const VARIANTS = 24;
const FRAMES = 4;
const TEX_RES = 4;
const AGENT_SCALE = 1.15;

interface Look {
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  bag: boolean;
  long: boolean;
}

/** Dibuja un peatón (vista 3/4 cenital). Origen en los pies. */
function drawPerson(g: Graphics, look: Look, frame: number, back: boolean): void {
  const swing = [0, 1.6, 0, -1.6][frame];
  // sombra
  g.ellipse(0.8, 0.4, 5.2, 2.4).fill({ color: 0x2a2018, alpha: 0.28 });
  // piernas
  g.roundRect(-3.2 + swing * 0.25, -8.5, 2.6, 8.2 + (swing > 0 ? -0.6 : 0), 1).fill(look.pants);
  g.roundRect(0.6 - swing * 0.25, -8.5, 2.6, 8.2 + (swing < 0 ? -0.6 : 0), 1).fill(look.pants);
  g.roundRect(-3.3 + swing * 0.25, -1.2, 2.8, 1.4, 0.6).fill(0x1d1f24);
  g.roundRect(0.5 - swing * 0.25, -1.2, 2.8, 1.4, 0.6).fill(0x1d1f24);
  // brazos
  g.roundRect(-5.3, -15.5 - swing * 0.35, 2.1, 7, 1).fill(look.shirt);
  g.roundRect(3.2, -15.5 + swing * 0.35, 2.1, 7, 1).fill(look.shirt);
  g.circle(-4.25, -8.4 - swing * 0.35, 1.05).fill(look.skin);
  g.circle(4.25, -8.4 + swing * 0.35, 1.05).fill(look.skin);
  // torso
  g.roundRect(-3.6, -16.5, 7.2, 9, 2.2).fill(look.shirt);
  g.roundRect(-3.6, -16.5, 7.2, 2.2, 1.2).fill({ color: 0xffffff, alpha: 0.18 });
  g.rect(1.6, -15, 2, 7.5).fill({ color: 0x000000, alpha: 0.08 });
  if (look.bag) {
    if (back) g.roundRect(-2.8, -15.5, 5.6, 6, 1.5).fill(0x3b3f46);
    else g.rect(-3.6, -16, 1, 8).fill({ color: 0x2b2d31, alpha: 0.7 });
  }
  // cabeza
  g.circle(0, -19.6, 3.3).fill(look.skin);
  if (back) {
    g.circle(0, -19.9, 3.4).fill(look.hair);
    if (look.long) g.roundRect(-3.2, -20, 6.4, 5.5, 2).fill(look.hair);
  } else {
    g.ellipse(0, -21.2, 3.4, 2.3).fill(look.hair);
    if (look.long) { g.roundRect(-3.6, -21, 1.6, 5, 0.8).fill(look.hair); g.roundRect(2, -21, 1.6, 5, 0.8).fill(look.hair); }
  }
  g.circle(-1, -21, 1.1).fill({ color: 0xffffff, alpha: 0.16 });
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
      s.anchor.set(0.5, 0.9);
      s.visible = false;
      this.sprites.push(s);
      layer.addChild(s);
    }
  }

  private buildTextures(): Texture[] {
    const out: Texture[] = [];
    const rng = (n: number) => { n = (n * 2654435761) >>> 0; return n / 4294967296; };
    for (let v = 0; v < VARIANTS; v++) {
      const look: Look = {
        shirt: SHIRTS[Math.floor(rng(v * 7 + 1) * SHIRTS.length)],
        pants: PANTS[Math.floor(rng(v * 7 + 2) * PANTS.length)],
        skin: SKINS[Math.floor(rng(v * 7 + 3) * SKINS.length)],
        hair: HAIRS[Math.floor(rng(v * 7 + 4) * HAIRS.length)],
        bag: rng(v * 7 + 5) < 0.4,
        long: rng(v * 7 + 6) < 0.35,
      };
      for (let back = 0; back < 2; back++) {
        for (let f = 0; f < FRAMES; f++) {
          const g = new Graphics();
          drawPerson(g, look, f, back === 1);
          // marco fijo para que el anchor sea estable
          g.rect(-7, -25, 14, 28).fill({ color: 0, alpha: 0.001 });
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
