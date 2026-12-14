import { SPEL_INFO } from './spellen';
import type { SpelType } from './types';

/** Laatst gestarte spellen (in deze browser): voor "Opnieuw" op de startpagina en bovenaan stap 1. */
export const RECENT = 'games.v1.recent';
const MAX = 8;

export interface Opnieuw {
  spel: SpelType;
  /** De vragensets (leeg bij Graph Sniper). */
  sets: string[];
  /** '' = zonder klas. */
  klas: string;
}

const isOpnieuw = (x: unknown): x is Opnieuw =>
  !!x &&
  typeof x === 'object' &&
  typeof (x as Opnieuw).spel === 'string' &&
  typeof (x as Opnieuw).klas === 'string' &&
  Array.isArray((x as Opnieuw).sets) &&
  (x as Opnieuw).sets.every((s) => typeof s === 'string');

const zelfde = (a: Opnieuw, b: Opnieuw) => a.spel === b.spel && a.klas === b.klas && a.sets.join(',') === b.sets.join(',');

/** Nieuwste eerst. */
export function leesRecent(): Opnieuw[] {
  try {
    const ruw = JSON.parse(localStorage.getItem(RECENT) ?? '[]') as unknown;
    return Array.isArray(ruw) ? ruw.filter(isOpnieuw).map(({ spel, sets, klas }) => ({ spel, sets, klas })) : [];
  } catch {
    return [];
  }
}

export function bewaarRecent(o: Opnieuw): void {
  try {
    const lijst = [o, ...leesRecent().filter((x) => !zelfde(x, o))].slice(0, MAX);
    localStorage.setItem(RECENT, JSON.stringify(lijst));
  } catch {
    // geen opslag: dan is er geen "Opnieuw"
  }
}

/** De laatst gespeelde spellen, elk één keer. */
export function recenteSpellen(lijst: Opnieuw[], max = 3): SpelType[] {
  return [...new Set(lijst.map((o) => o.spel))].slice(0, max);
}

/** Bestaan het spel, de klas en de vragensets nog? */
export function kanOpnieuw(o: Opnieuw, sets: { id: string }[], klassen: { id: string }[]): boolean {
  if (!Object.hasOwn(SPEL_INFO, o.spel)) return false;
  if (o.klas !== '' && !klassen.some((k) => k.id === o.klas)) return false;
  if (o.spel === 'grafiekjacht') return true;
  return o.sets.length > 0 && o.sets.every((id) => sets.some((s) => s.id === id));
}
