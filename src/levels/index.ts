import type { LevelDef } from './types';
import { PLAZA_01 } from './plaza01';

export interface LevelEntry {
  id: string;
  name: string;
  subtitle: string;
  def?: LevelDef;
}

/** Selector preparado para crecer (M5). */
export const LEVELS: LevelEntry[] = [
  { id: 'plaza_01', name: 'Plaza', subtitle: '4 portales · 400 personas', def: PLAZA_01 },
  { id: 'estacion', name: 'Estación', subtitle: 'Próximamente' },
  { id: 'aeropuerto', name: 'Aeropuerto', subtitle: 'Próximamente' },
  { id: 'museo', name: 'Museo', subtitle: 'Próximamente' },
];
