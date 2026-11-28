import { describe, expect, it } from 'vitest';
import { PLAZA_01 } from '../src/levels/plaza01';
import { Simulation, SIM_HZ } from '../src/simulation/simulation';
import { validateLevel } from '../src/levels/validate';

function run(sim: Simulation): ReturnType<Simulation['stats']> {
  sim.play();
  let guard = 0;
  while (sim.phase === 'running' && guard++ < SIM_HZ * 400) sim.step();
  return sim.stats();
}

const fixed = { ...PLAZA_01, objective: { kind: 'correct_exit' as const, exitId: 'A' as const } };

describe('Plaza 01 — nivel', () => {
  it('geometría válida: spawns alcanzan las 4 salidas', () => {
    const r = validateLevel(PLAZA_01);
    expect(r.errors).toEqual([]);
  });
});

describe('Plaza 01 — simulación sin herramientas', () => {
  const sim = new Simulation(fixed, 12345);
  const s = run(sim);
  it('todos los agentes se resuelven antes del límite', () => {
    expect(s.pending).toBe(0);
    expect(s.correct + s.wrong).toBe(400);
  });
  it('reparto ~25 % por puerta', () => {
    for (const n of s.perExit) expect(n).toBeGreaterThan(80), expect(n).toBeLessThan(120);
  });
  it('score coherente (≈2.5) y sin dobles conteos', () => {
    expect(s.score).toBe(Math.round((s.correct / 400) * 100) / 10);
    expect(s.perExit.reduce((a, b) => a + b, 0)).toBe(400);
    expect(s.score).toBeGreaterThan(1.8);
    expect(s.score).toBeLessThan(3.2);
  });
  it('sin atascos permanentes (>5 s)', () => {
    expect(s.stuckOver5s).toBeLessThanOrEqual(4);
  });
  it('ronda entre 1 y 4 minutos', () => {
    expect(s.time).toBeGreaterThan(60);
    expect(s.time).toBeLessThan(240);
  });
});

describe('Reproducibilidad', () => {
  it('misma semilla => mismo resultado', () => {
    const a = run(new Simulation(fixed, 777));
    const b = run(new Simulation(fixed, 777));
    expect(a.perExit).toEqual(b.perExit);
    expect(a.time).toBeCloseTo(b.time, 5);
  });
});

describe('Herramientas', () => {
  it('barrera: recalcula rutas y nadie la atraviesa', () => {
    const sim = new Simulation(fixed, 99);
    const b = sim.addBarrier(430, 330, 560, 260);
    expect(b).not.toBeNull();
    const s = run(sim);
    expect(s.pending).toBe(0);
    expect(s.stuckOver5s).toBeLessThanOrEqual(4);
  });

  it('sellar una salida: los agentes se redirigen a otra alcanzable (sin atascos)', () => {
    const sim = new Simulation(fixed, 2024);
    expect(sim.addBarrier(414, 104, 612, 104)).not.toBeNull();
    const s = run(sim);
    expect(s.pending).toBe(0);
    expect(s.perExit[1]).toBe(0);
    expect(s.stuckOver5s).toBeLessThanOrEqual(4);
  });

  it('barrera que bloquea un portal es inválida', () => {
    const sim = new Simulation(fixed, 1);
    expect(sim.validateBarrier(40, 60, 150, 60).ok).toBe(false);
  });

  it('barrera fuera del escenario es inválida', () => {
    const sim = new Simulation(fixed, 1);
    expect(sim.validateBarrier(-40, 300, 100, 300).ok).toBe(false);
  });

  it('presupuesto: máximo 3 barreras y 3 flechas', () => {
    const sim = new Simulation(fixed, 1);
    expect(sim.addBarrier(250, 300, 310, 300)).not.toBeNull();
    expect(sim.addBarrier(250, 820, 310, 820)).not.toBeNull();
    expect(sim.addBarrier(450, 820, 510, 820)).not.toBeNull();
    expect(sim.addBarrier(450, 300, 510, 300)).toBeNull();
    expect(sim.addArrow(160, 450, 160, 410)).not.toBeNull();
    expect(sim.addArrow(480, 450, 480, 410)).not.toBeNull();
    expect(sim.addArrow(320, 700, 320, 660)).not.toBeNull();
    expect(sim.addArrow(320, 330, 320, 290)).toBeNull();
    expect(sim.eraseAt(280, 300, 30)).toBe(true);
    expect(sim.barrierCount()).toBe(2);
  });

  it('flechas hacia A mejoran la nota de forma medible', () => {
    const base = run(new Simulation(fixed, 4242));
    const sim = new Simulation(fixed, 4242);
    sim.addArrow(150, 470, 115, 430); // izquierda -> arriba-izquierda
    sim.addArrow(485, 400, 430, 370); // derecha -> izquierda
    sim.addArrow(320, 720, 260, 690); // abajo -> izquierda/arriba
    const s = run(sim);
    expect(s.pending).toBe(0);
    expect(s.score).toBeGreaterThan(base.score + 1.0);
  });

  it('flecha en 8 orientaciones cambia la distribución', () => {
    const base = run(new Simulation(fixed, 5)).perExit;
    let changed = 0;
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const sim = new Simulation(fixed, 5);
      sim.addArrow(320, 330, 320 + Math.cos(ang) * 40, 330 + Math.sin(ang) * 40);
      const s = run(sim);
      expect(s.pending).toBe(0);
      const diff = s.perExit.reduce((acc, v, i) => acc + Math.abs(v - base[i]), 0);
      if (diff >= 10) changed++;
    }
    expect(changed).toBeGreaterThanOrEqual(6);
  });
});

describe('Retry', () => {
  it('10 reintentos no acumulan estado', () => {
    let prev: number[] | null = null;
    for (let k = 0; k < 10; k++) {
      const sim = new Simulation(fixed, 31337);
      const s = run(sim);
      expect(s.correct + s.wrong).toBe(400);
      expect(sim.arrivals.length).toBeLessThanOrEqual(256);
      if (prev) expect(s.perExit).toEqual(prev);
      prev = s.perExit;
    }
  });
});
