import { EXIT_IDS, type LevelDef } from '../levels/types';
import type { SimStats } from '../simulation/simulation';
import type { ToolKind } from '../tools/tools';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

export function fmtTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class Hud {
  readonly top = $('hud-top');
  readonly toolbar = $('toolbar');
  private hint = $('hint');
  private toast = $('toast');
  private toastTimer = 0;
  private last = { correct: -1, score: -1, wave: -1, time: -1, total: -1 };

  update(s: SimStats): void {
    const L = this.last;
    if (s.correct !== L.correct || s.total !== L.total) {
      $('st-correct').innerHTML = `${s.correct}<small>/${s.total}</small>`;
      if (L.correct >= 0 && s.correct > L.correct) this.bump('st-correct');
      L.correct = s.correct; L.total = s.total;
    }
    if (s.score !== L.score) {
      $('st-score').innerHTML = `${s.score.toFixed(1)}<small>/10</small>`;
      L.score = s.score;
    }
    if (s.wave !== L.wave) {
      $('st-wave').innerHTML = `${s.wave}<small>/${s.waves}</small>`;
      L.wave = s.wave;
    }
    const t = Math.floor(s.time);
    if (t !== L.time) {
      $('st-time').textContent = fmtTime(t);
      L.time = t;
    }
  }

  private bump(id: string): void {
    const el = $(id).parentElement!;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  setLevel(level: LevelDef, correctExit: number): void {
    $('hud-level').textContent = level.name.toUpperCase();
    const e = level.exits[correctExit];
    $('obj-id').textContent = EXIT_IDS[correctExit];
    $('obj-id').style.background = hex(e.color);
    $('obj-dot').style.background = hex(e.color);
    this.last = { correct: -1, score: -1, wave: -1, time: -1, total: -1 };
  }

  setTool(tool: ToolKind | null, remaining: { barrier: number; arrow: number }): void {
    document.querySelectorAll<HTMLButtonElement>('.tool').forEach((b) => {
      const k = b.dataset.tool as ToolKind;
      b.classList.toggle('active', k === tool);
      if (k === 'barrier') b.classList.toggle('empty', remaining.barrier === 0);
      if (k === 'arrow') b.classList.toggle('empty', remaining.arrow === 0);
    });
    $('cnt-barrier').textContent = String(remaining.barrier);
    $('cnt-arrow').textContent = String(remaining.arrow);
  }

  setRunning(running: boolean): void {
    const b = $('btn-play');
    b.classList.toggle('running', running);
    b.innerHTML = running
      ? '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';
    b.setAttribute('aria-label', running ? 'Pausa' : 'Play');
  }

  setSpeed(x: number): void {
    $('btn-speed').textContent = 'x' + x;
  }

  setHint(text: string | null): void {
    this.hint.textContent = text ?? '';
    this.hint.classList.toggle('show', !!text);
    this.hint.style.top = `${this.top.getBoundingClientRect().bottom + 2}px`;
  }

  showToast(text: string, info = false): void {
    this.toast.textContent = text;
    this.toast.classList.toggle('info', info);
    this.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 1400);
  }

  showResult(level: LevelDef, s: SimStats, correctExit: number, best: number | null, record: boolean): void {
    $('r-score').textContent = s.score.toFixed(1);
    $('r-correct').textContent = String(s.correct);
    $('r-wrong').textContent = String(s.wrong);
    $('r-pending').textContent = String(s.pending);
    $('r-time').textContent = fmtTime(s.time);
    const stars = s.score >= 9 ? 3 : s.score >= 7 ? 2 : s.score >= 5 ? 1 : 0;
    $('r-stars').innerHTML = [0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
    $('r-gates').innerHTML = level.exits
      .map((e, i) => `<div class="${i === correctExit ? 'target' : ''}" style="background:${hex(e.color)}">${e.id} · ${s.perExit[i]}</div>`)
      .join('');
    $('r-best').textContent = record ? '¡Nuevo récord!' : best !== null ? `Mejor nota: ${best.toFixed(1)}` : '';
    $('result').classList.remove('hidden');
  }
  hideResult(): void {
    $('result').classList.add('hidden');
  }
}
