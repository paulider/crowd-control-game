const PREFIX = 'crowdcontrol.v1.';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* modo privado / sin almacenamiento: ignorar */
  }
}

export function getBest(levelId: string): number | null {
  return read<number | null>('best.' + levelId, null);
}
/** Devuelve true si es un nuevo récord. */
export function submitScore(levelId: string, score: number): boolean {
  const prev = getBest(levelId);
  if (prev === null || score > prev) {
    write('best.' + levelId, score);
    return true;
  }
  return false;
}
export function getOption<T>(name: string, fallback: T): T {
  return read('opt.' + name, fallback);
}
export function setOption(name: string, v: unknown): void {
  write('opt.' + name, v);
}
