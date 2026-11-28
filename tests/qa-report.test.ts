import { it } from 'vitest';
import { PLAZA_01 } from '../src/levels/plaza01';
import { Simulation } from '../src/simulation/simulation';
import { validateLevel } from '../src/levels/validate';
const fixed = { ...PLAZA_01, objective: { kind: 'correct_exit' as const, exitId: 'A' as const } };
function run(sim: Simulation) { sim.play(); let g=0; while (sim.phase==='running' && g++<30*400) sim.step(); return sim.stats(); }
it('report', () => {
  console.log('validate', JSON.stringify(validateLevel(PLAZA_01)));
  for (const seed of [1,2,3,12345]) { const t0=performance.now(); const s=run(new Simulation(fixed, seed)); console.log('seed',seed, 'ms',(performance.now()-t0).toFixed(0), JSON.stringify(s)); }
  const sim = new Simulation(fixed, 4242);
  sim.addArrow(150, 470, 115, 430); sim.addArrow(485, 400, 430, 370); sim.addArrow(320, 720, 260, 690);
  console.log('arrows', sim.arrows.map(a=>a.hintExit), JSON.stringify(run(sim)));
});
