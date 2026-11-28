import 'pixi.js/unsafe-eval'; // evita eval/new Function (CSP estrictas)
import './ui/style.css';
import { Game } from './core/game';
import { LEVELS } from './levels';
import { getBest } from './persistence/storage';
import type { ToolKind } from './tools/tools';

const params = new URLSearchParams(location.search);
const debug = params.has('debug');
const $ = (id: string) => document.getElementById(id)!;

async function main(): Promise<void> {
  const game = new Game();
  await game.init($('stage'), debug);
  (window as unknown as { game: Game }).game = game;

  let selected = LEVELS[0];
  const list = $('level-list');
  const renderLevels = () => {
    list.innerHTML = '';
    for (const lv of LEVELS) {
      const b = document.createElement('button');
      const best = lv.def ? getBest(lv.id) : null;
      b.className = `level${lv === selected ? ' sel' : ''}${lv.def ? '' : ' locked'}`;
      b.innerHTML = `<b>${lv.name}</b><span>${lv.subtitle}</span>${best !== null ? `<span class="best-mini">Récord ${best.toFixed(1)}</span>` : ''}`;
      b.disabled = !lv.def;
      b.onclick = () => { selected = lv; renderLevels(); };
      list.appendChild(b);
    }
  };
  renderLevels();
  $('version').textContent = `build ${__BUILD__}`;

  const seed = params.has('seed') ? Number(params.get('seed')) >>> 0 : (Date.now() & 0x7fffffff);
  let loadedId = '';
  const start = () => {
    if (!selected.def) return;
    $('menu').classList.add('hidden');
    if (loadedId !== selected.id) {
      game.loadLevel(selected.def, seed);
      loadedId = selected.id;
    }
    game.layout();
  };
  $('btn-start').onclick = start;
  $('btn-menu').onclick = () => {
    if (game.sim?.phase === 'running') game.togglePlay();
    renderLevels();
    $('menu').classList.remove('hidden');
  };
  document.querySelectorAll<HTMLButtonElement>('.tool').forEach((b) => (b.onclick = () => game.selectTool(b.dataset.tool as ToolKind)));
  $('btn-play').onclick = () => game.togglePlay();
  $('btn-reset').onclick = () => game.reset();
  $('btn-speed').onclick = () => game.cycleSpeed();
  $('btn-retry').onclick = () => game.reset();
  $('btn-next').onclick = () => game.next();

  // Teclado (escritorio)
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') { e.preventDefault(); game.togglePlay(); }
    else if (e.key === '1') game.selectTool('barrier');
    else if (e.key === '2') game.selectTool('arrow');
    else if (e.key === '3') game.selectTool('erase');
    else if (e.key.toLowerCase() === 'r') game.reset();
  });

  // Fondo del nivel visible detrás del menú desde el inicio
  game.loadLevel(selected.def!, seed);
  loadedId = selected.id;
  if (params.has('play')) start();
}

main().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;inset:auto 8px 8px;color:#fff;background:#b04a4d;padding:8px;border-radius:8px;font:12px monospace;white-space:pre-wrap;z-index:99">${String(err)}</pre>`);
});
