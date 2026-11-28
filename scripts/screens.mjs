// Capturas automáticas (Chrome headless, viewport iPhone) + simulación de gestos.
// Uso: node scripts/screens.mjs <url> <outDir>
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'qa/screens';
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(url + '?seed=12345', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/01_menu.png` });
await page.click('#btn-start');
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/02_plan.png` });

// mundo -> pantalla usando el estado del juego
const toScreen = (x, y) => page.evaluate(([x, y]) => {
  const g = window.game; const w = g.world ?? g['world'];
  const r = g.app.canvas.getBoundingClientRect();
  return { x: r.left + w.position.x + x * w.scale.x, y: r.top + w.position.y + y * 0.88 * w.scale.y };
}, [x, y]);
async function drag(a, b) {
  const p = await toScreen(...a), q = await toScreen(...b);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(p.x + ((q.x - p.x) * i) / 8, p.y + ((q.y - p.y) * i) / 8);
  await page.mouse.up();
}
await page.click('.tool[data-tool="barrier"]');
await drag([440, 300], [560, 250]);
await drag([200, 760], [300, 700]);
await page.click('.tool[data-tool="arrow"]');
await drag([150, 470], [118, 432]);
await drag([480, 400], [430, 372]);
await drag([320, 720], [265, 690]);
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/03_tools.png` });
const toolsState = await page.evaluate(() => ({ b: window.game.sim.barriers.length, a: window.game.sim.arrows.length }));

await page.click('.tool[data-tool="arrow"]'); // deseleccionar
await page.click('#btn-play');
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/04_play.png` });
await page.click('#btn-speed'); await page.click('#btn-speed'); // x4
await page.waitForTimeout(9000);
await page.screenshot({ path: `${out}/05_play_dense.png` });
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
await page.waitForFunction(() => window.game.sim.phase === 'finished', null, { timeout: 120000 });
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/06_result.png` });
const stats = await page.evaluate(() => window.game.sim.stats());

// escritorio
await page.setViewportSize({ width: 1280, height: 800 });
await page.click('#btn-retry');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/07_desktop.png` });

console.log(JSON.stringify({ toolsState, fpsHeadless: fps, stats, errors }, null, 1));
await browser.close();
