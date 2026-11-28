import { Application, Container, Graphics } from 'pixi.js';
import type { LevelDef } from '../levels/types';
import { DT, Simulation } from '../simulation/simulation';
import { CELL } from '../navigation/grid';
import { ARROW_MIN_DRAG, BARRIER_MAX, type ToolKind } from '../tools/tools';
import { AgentRenderer } from '../render/agents';
import { buildEnvironment } from '../render/environment';
import { GateBadges, ToolRenderer, type Preview } from '../render/overlays';
import { PAL } from '../render/palette';
import { K, px, py, screenToWorld, setCenterX } from '../render/projection';
import { Hud } from '../ui/hud';
import { getBest, submitScore } from '../persistence/storage';

type Drag =
  | { kind: 'newBarrier'; ax: number; ay: number; bx: number; by: number; valid: boolean }
  | { kind: 'moveBarrier'; id: number; sx: number; sy: number; o: [number, number, number, number]; ax: number; ay: number; bx: number; by: number; valid: boolean }
  | { kind: 'newArrow'; ax: number; ay: number; ex: number; ey: number }
  | { kind: 'moveArrow'; id: number; sx: number; sy: number; ox: number; oy: number; x: number; y: number };

export class Game {
  readonly app = new Application();
  private world = new Container();
  private groundLayer = new Container();
  private floorLayer = new Container();
  private actors = new Container();
  private foreground = new Container();
  private lightLayer = new Container();
  private uiLayer = new Container();
  private planLayer = new Graphics();
  private debugLayer = new Graphics();

  private level!: LevelDef;
  sim!: Simulation;
  private agents!: AgentRenderer;
  private tools!: ToolRenderer;
  private badges!: GateBadges;
  readonly hud = new Hud();

  private tool: ToolKind | null = null;
  private speed = 1;
  private acc = 0;
  private drag: Drag | null = null;
  private pointerId: number | null = null;
  private resultShown = false;
  private elapsed = 0;
  private scale = 1;
  private debug = false;
  private debugText: HTMLDivElement | null = null;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 0;
  private debugVersion = -1;
  private groundRes = 0;

  async init(stage: HTMLElement, debug: boolean): Promise<void> {
    this.debug = debug;
    await this.app.init({
      resizeTo: stage,
      background: PAL.bg,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: 'webgl',
      powerPreference: 'high-performance',
    });
    stage.appendChild(this.app.canvas);
    this.actors.sortableChildren = true;
    this.world.addChild(this.groundLayer, this.planLayer, this.floorLayer, this.actors, this.foreground, this.lightLayer, this.uiLayer, this.debugLayer);
    this.app.stage.addChild(this.world);

    this.bindInput(this.app.canvas);
    this.app.renderer.on('resize', () => this.layout());
    new ResizeObserver(() => { this.app.resize(); this.layout(); }).observe(stage);
    window.addEventListener('orientationchange', () => setTimeout(() => this.layout(), 250));
    this.app.ticker.add((t) => this.frame(t.deltaMS / 1000));
    if (debug) {
      this.debugText = document.createElement('div');
      this.debugText.id = 'debug';
      document.getElementById('app')!.appendChild(this.debugText);
    }
  }

  // ------------------------------------------------------------------
  // Nivel / ronda
  // ------------------------------------------------------------------
  loadLevel(level: LevelDef, seed: number): void {
    this.level = level;
    setCenterX(level.worldSize.width / 2);
    this.groundLayer.cacheAsTexture(false);
    this.groundRes = 0;
    this.groundLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.foreground.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.actors.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.lightLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.uiLayer.removeChildren();
    const env = buildEnvironment(level);
    this.groundLayer.addChild(env.ground);
    for (const p of env.props) this.actors.addChild(p);
    this.foreground.addChild(env.foreground);
    this.lightLayer.addChild(env.light);
    this.badges = new GateBadges(level);
    this.uiLayer.addChild(this.badges.container);
    this.startRound(seed, null);
    this.layout();
  }

  /** Nueva ronda. `keepToolsFrom`: conserva el plan del jugador (Retry/Reset). */
  startRound(seed: number, keepToolsFrom: Simulation | null): void {
    if (this.agents) this.agents.destroy();
    if (this.tools) { this.tools.destroy(); }
    const sim = new Simulation(this.level, seed);
    if (keepToolsFrom) keepToolsFrom.copyToolsTo(sim);
    this.sim = sim;
    this.agents = new AgentRenderer(this.app.renderer, this.actors, sim);
    this.tools = new ToolRenderer(this.actors, sim);
    this.floorLayer.addChild(this.tools.floor);
    this.badges.reset();
    this.acc = 0;
    this.resultShown = false;
    this.drag = null;
    this.hud.hideResult();
    this.hud.setLevel(this.level, sim.correctExit);
    this.hud.setRunning(false);
    this.refreshToolbar();
    this.updateHint();
    this.drawPlanOverlay();
  }

  togglePlay(): void {
    const s = this.sim;
    if (s.phase === 'finished') return;
    if (s.phase === 'running') s.pause(); else s.play();
    this.hud.setRunning(s.phase === 'running');
    this.drawPlanOverlay();
    this.updateHint();
  }
  reset(): void {
    this.startRound(this.sim.seed, this.sim);
  }
  next(): void {
    this.startRound((this.sim.seed * 1103515245 + 12345) >>> 0, null);
  }
  cycleSpeed(): void {
    this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 4 : 1;
    this.hud.setSpeed(this.speed);
  }
  selectTool(t: ToolKind): void {
    this.tool = this.tool === t ? null : t;
    this.refreshToolbar();
    this.updateHint();
  }

  private refreshToolbar(): void {
    const b = this.level.toolBudget;
    this.hud.setTool(this.tool, { barrier: b.barriers - this.sim.barrierCount(), arrow: b.arrows - this.sim.arrowCount() });
  }
  private updateHint(): void {
    const ph = this.sim.phase;
    let h: string | null = null;
    if (this.tool === 'barrier') h = 'Arrastra para crear una barrera · arrastra una existente para moverla';
    else if (this.tool === 'arrow') h = 'Arrastra en la dirección que debe seguir la gente';
    else if (this.tool === 'erase') h = 'Toca una barrera o flecha para quitarla';
    else if (ph === 'ready') h = 'Planifica con barreras y flechas · luego pulsa ▶';
    else if (ph === 'paused') h = 'Pausa';
    this.hud.setHint(h);
  }

  // ------------------------------------------------------------------
  // Cámara
  // ------------------------------------------------------------------
  layout(): void {
    if (!this.level) return;
    const W = this.level.worldSize.width, H = this.level.worldSize.height;
    const vw = this.app.screen.width, vh = this.app.screen.height;
    const top = this.hud.top.getBoundingClientRect().bottom - 10;
    const bottom = vh - this.hud.toolbar.getBoundingClientRect().height + 6;
    const minX = -6, maxX = W + 6;
    const minY = py(0, 96), maxY = py(H) + 6;
    const aw = vw - 8, ah = Math.max(100, bottom - top);
    const s = Math.min(aw / (maxX - minX), ah / (maxY - minY));
    this.scale = s;
    this.world.scale.set(s);
    this.world.position.set((vw - (maxX - minX) * s) / 2 - minX * s, top + (ah - (maxY - minY) * s) / 2 - minY * s);
    // Suelo estático cacheado como textura a la resolución real de pantalla (rendimiento móvil).
    const res = Math.min(3, s * this.app.renderer.resolution * 1.1);
    if (Math.abs(res - this.groundRes) > 0.05) {
      this.groundRes = res;
      this.groundLayer.cacheAsTexture(false);
      this.groundLayer.cacheAsTexture({ resolution: res, antialias: true });
    }
    this.updateHint();
  }

  private toWorld(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.app.canvas.getBoundingClientRect();
    const sx = (clientX - r.left - this.world.position.x) / this.scale;
    const sy = (clientY - r.top - this.world.position.y) / this.scale;
    return screenToWorld(sx, sy);
  }

  // ------------------------------------------------------------------
  // Entrada táctil / ratón
  // ------------------------------------------------------------------
  private bindInput(el: HTMLCanvasElement): void {
    el.addEventListener('pointerdown', (e) => this.onDown(e));
    el.addEventListener('pointermove', (e) => this.onMove(e));
    el.addEventListener('pointerup', (e) => this.onUp(e, false));
    el.addEventListener('pointercancel', (e) => this.onUp(e, true));
    el.addEventListener('lostpointercapture', (e) => { if (e.pointerId === this.pointerId) this.onUp(e, true); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }

  private hitRadius(): number {
    return Math.max(22, 30 / this.scale);
  }

  private onDown(e: PointerEvent): void {
    if (this.pointerId !== null || this.sim.phase === 'finished') return;
    e.preventDefault();
    const p = this.toWorld(e.clientX, e.clientY);
    if (!this.tool) {
      // atajo: tocar un objeto del jugador selecciona su herramienta y permite moverlo
      if (this.sim.findBarrierNear(p.x, p.y, this.hitRadius())) this.tool = 'barrier';
      else if (this.sim.findArrowNear(p.x, p.y, this.hitRadius())) this.tool = 'arrow';
      else { this.hud.showToast('Elige Barrera o Flecha', true); return; }
      this.refreshToolbar();
      this.updateHint();
    }
    this.pointerId = e.pointerId;
    try { this.app.canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
    const b = this.level.toolBudget;
    if (this.tool === 'erase') {
      if (this.sim.eraseAt(p.x, p.y, this.hitRadius())) this.refreshToolbar();
      this.pointerId = null;
      return;
    }
    if (this.tool === 'barrier') {
      const near = this.sim.findBarrierNear(p.x, p.y, this.hitRadius() * 0.8);
      if (near) {
        this.drag = { kind: 'moveBarrier', id: near.id, sx: p.x, sy: p.y, o: [near.ax, near.ay, near.bx, near.by], ax: near.ax, ay: near.ay, bx: near.bx, by: near.by, valid: true };
      } else if (this.sim.barrierCount() >= b.barriers) {
        this.hud.showToast('Sin barreras: borra o mueve una');
        this.pointerId = null;
      } else {
        this.drag = { kind: 'newBarrier', ax: p.x, ay: p.y, bx: p.x, by: p.y, valid: false };
      }
    } else if (this.tool === 'arrow') {
      const near = this.sim.findArrowNear(p.x, p.y, this.hitRadius());
      if (near) {
        this.drag = { kind: 'moveArrow', id: near.id, sx: p.x, sy: p.y, ox: near.x, oy: near.y, x: near.x, y: near.y };
      } else if (this.sim.arrowCount() >= b.arrows) {
        this.hud.showToast('Sin flechas: borra o mueve una');
        this.pointerId = null;
      } else {
        this.drag = { kind: 'newArrow', ax: p.x, ay: p.y, ex: p.x, ey: p.y };
      }
    }
  }

  private onMove(e: PointerEvent): void {
    if (e.pointerId !== this.pointerId || !this.drag) return;
    e.preventDefault();
    const p = this.toWorld(e.clientX, e.clientY);
    const d = this.drag;
    if (d.kind === 'newBarrier') {
      d.bx = p.x; d.by = p.y;
      const v = this.sim.validateBarrier(d.ax, d.ay, d.bx, d.by);
      d.bx = v.bx; d.by = v.by; d.valid = v.ok;
      if (!v.ok && Math.hypot(d.bx - d.ax, d.by - d.ay) > 30) this.hud.setHint(v.reason ?? null);
      else this.hud.setHint(`Longitud ${Math.round(Math.hypot(d.bx - d.ax, d.by - d.ay))} / ${BARRIER_MAX}`);
    } else if (d.kind === 'moveBarrier') {
      const dx = p.x - d.sx, dy = p.y - d.sy;
      d.ax = d.o[0] + dx; d.ay = d.o[1] + dy; d.bx = d.o[2] + dx; d.by = d.o[3] + dy;
      const v = this.sim.validateBarrier(d.ax, d.ay, d.bx, d.by, d.id);
      d.valid = v.ok;
      this.hud.setHint(v.ok ? 'Suelta para recolocar' : v.reason ?? null);
    } else if (d.kind === 'newArrow') {
      d.ex = p.x; d.ey = p.y;
    } else if (d.kind === 'moveArrow') {
      d.x = d.ox + p.x - d.sx; d.y = d.oy + p.y - d.sy;
    }
  }

  private onUp(e: PointerEvent, cancel: boolean): void {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    const d = this.drag;
    this.drag = null;
    if (!d || cancel) { this.updateHint(); return; }
    if (d.kind === 'newBarrier') {
      if (Math.hypot(d.bx - d.ax, d.by - d.ay) < 12) this.hud.showToast('Arrastra para dibujar la barrera', true);
      else if (!d.valid || !this.sim.addBarrier(d.ax, d.ay, d.bx, d.by)) this.hud.showToast(this.sim.validateBarrier(d.ax, d.ay, d.bx, d.by).reason ?? 'Posición no válida');
    } else if (d.kind === 'moveBarrier') {
      if (!this.sim.moveBarrier(d.id, d.ax, d.ay, d.bx, d.by) && Math.hypot(d.ax - d.o[0], d.ay - d.o[1]) > 4) this.hud.showToast('No se puede mover ahí');
    } else if (d.kind === 'newArrow') {
      const l = Math.hypot(d.ex - d.ax, d.ey - d.ay);
      if (l < ARROW_MIN_DRAG) this.hud.showToast('Arrastra para orientar la flecha', true);
      else if (!this.sim.addArrow(d.ax, d.ay, d.ex, d.ey)) this.hud.showToast(this.sim.validateArrow(d.ax, d.ay, d.ex - d.ax, d.ey - d.ay).reason ?? 'Posición no válida');
    } else if (d.kind === 'moveArrow') {
      if (Math.hypot(d.x - d.ox, d.y - d.oy) > 3 && !this.sim.moveArrow(d.id, d.x, d.y)) this.hud.showToast('No se puede mover ahí');
    }
    this.refreshToolbar();
    this.updateHint();
  }

  private currentPreview(): Preview | null {
    const d = this.drag;
    if (!d) return null;
    if (d.kind === 'newBarrier') {
      if (Math.hypot(d.bx - d.ax, d.by - d.ay) < 6) return null;
      return { kind: 'barrier', ax: d.ax, ay: d.ay, bx: d.bx, by: d.by, valid: d.valid };
    }
    if (d.kind === 'moveBarrier') return { kind: 'barrier', ax: d.ax, ay: d.ay, bx: d.bx, by: d.by, valid: d.valid };
    if (d.kind === 'newArrow') {
      const dx = d.ex - d.ax, dy = d.ey - d.ay, l = Math.hypot(dx, dy);
      if (l < 6) return null;
      const ux = dx / l, uy = dy / l;
      return { kind: 'arrow', ax: d.ax, ay: d.ay, dx: ux, dy: uy, valid: l >= ARROW_MIN_DRAG && this.sim.validateArrow(d.ax, d.ay, ux, uy).ok, hint: this.sim.bestExitForDirection(d.ax, d.ay, ux, uy, -1) };
    }
    const a = this.sim.arrows.find((q) => q.id === d.id);
    if (!a) return null;
    return { kind: 'arrow', ax: d.x, ay: d.y, dx: a.dx, dy: a.dy, valid: this.sim.validateArrow(d.x, d.y, a.dx, a.dy).ok, hint: this.sim.bestExitForDirection(d.x, d.y, a.dx, a.dy, -1) };
  }

  // ------------------------------------------------------------------
  // Bucle
  // ------------------------------------------------------------------
  private frame(dt: number): void {
    dt = Math.min(dt, 0.1);
    this.elapsed += dt;
    const sim = this.sim;
    if (!sim) return;
    if (sim.phase === 'running') {
      this.acc += dt * this.speed;
      let steps = 0;
      while (this.acc >= DT && steps < 16) {
        this.agents.snapshot();
        sim.step();
        this.acc -= DT;
        steps++;
        if (sim.phase !== 'running') break;
      }
      if (steps === 16) this.acc = 0;
    }
    const alpha = sim.phase === 'running' ? Math.min(1, this.acc / DT) : 1;
    this.agents.update(alpha, this.debug);
    const preview = this.currentPreview();
    const movingArrow = this.drag?.kind === 'moveArrow' ? this.drag.id : -1;
    this.tools.sync(movingArrow, this.tool === 'arrow', preview, this.elapsed, this.level.exits.map((e) => e.color));
    this.badges.update(sim, this.elapsed);
    const st = sim.stats();
    this.hud.update(st);

    if (sim.phase === 'finished' && !this.resultShown) {
      this.resultShown = true;
      this.hud.setRunning(false);
      const record = submitScore(this.level.id, st.score);
      setTimeout(() => this.hud.showResult(this.level, st, sim.correctExit, getBest(this.level.id), record), 450);
    }

    if (this.debug) this.drawDebug(st);
  }

  /** Zonas de llegada de la multitud (solo en planificación). */
  private drawPlanOverlay(): void {
    const g = this.planLayer;
    g.clear();
    if (this.sim.phase !== 'ready') return;
    for (const z of this.level.spawnZones) {
      // huellas de la multitud que va a llegar
      for (let yy = z.y + 14; yy < z.y + z.h - 6; yy += 22) {
        for (let xx = z.x + 14 + ((yy / 22) % 2) * 11; xx < z.x + z.w - 6; xx += 22) {
          g.ellipse(px(xx), py(yy), 3.2, 2.2).fill({ color: 0x203149, alpha: 0.2 });
        }
      }
    }
  }

  private drawDebug(st: ReturnType<Simulation['stats']>): void {
    this.fpsAcc += this.app.ticker.deltaMS / 1000;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) { this.fps = this.fpsFrames / this.fpsAcc; this.fpsAcc = 0; this.fpsFrames = 0; }
    if (this.debugText) {
      this.debugText.style.top = `${this.hud.top.getBoundingClientRect().bottom + 4}px`;
      this.debugText.textContent = `fps ${this.fps.toFixed(0)} · seed ${this.sim.seed}\nactivos ${st.active} · spawn ${st.spawned}/${st.total}\nstuck>2s ${st.stuckOver2s} · >5s ${st.stuckOver5s} · rec ${st.recoveries}\nescala ${this.scale.toFixed(2)}`;
    }
    if (this.debugVersion === this.sim.grid.version) return;
    this.debugVersion = this.sim.grid.version;
    const g = this.debugLayer;
    g.clear();
    const grid = this.sim.grid;
    const f = this.sim.fields[this.sim.correctExit];
    for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
      const i = r * grid.cols + c;
      const x = c * CELL, y = r * CELL;
      if (grid.blocked[i]) g.rect(x, y * K, CELL, CELL * K).fill({ color: grid.staticBlocked[i] ? 0xff0000 : 0xff8800, alpha: 0.25 });
      else if (r % 2 === 0 && c % 2 === 0 && isFinite(f.dist[i])) {
        const cx = x + CELL / 2, cy = (y + CELL / 2) * K;
        g.moveTo(cx, cy).lineTo(cx + f.dirX[i] * 6, cy + f.dirY[i] * 6 * K).stroke({ width: 1, color: 0x0044ff, alpha: 0.5 });
      }
    }
  }
}
