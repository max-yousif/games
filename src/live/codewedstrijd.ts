import type { TestUitslag } from '../lib/python';
import type { PythonTestgeval } from '../lib/types';
import { schermNaam } from './logic';
import type { LiveAntwoord, LiveSpeler, StandRij } from './types';

/**
 * Codewedstrijd: elke leerling schrijft in eigen tempo Python-functies; de laptop van de leerkracht
 * test elke inzending. Wie de meeste opdrachten oplost, wint; bij gelijkstand wie het eerst klaar was.
 */

export interface CodewedstrijdInstellingen {
  versie: 1;
}

/** Wat de leerling terugkrijgt: de zichtbare tests één per één, de verborgen enkel geteld. */
export interface CodeBeloning {
  fout?: string;
  /** Per zichtbare test (in de volgorde van de voorbeelden). */
  r: { ok: boolean; kreeg?: string; fout?: string }[];
  /** Verborgen tests: hoeveel geslaagd, van hoeveel. */
  v: { ok: number; van: number };
  /** Wat de code afdrukte (ingekort). */
  u?: string;
}

/** De uitslag van een inzending: juist als alle tests slagen. */
export function beoordeelCode(uitslag: TestUitslag, tests: readonly PythonTestgeval[]): { juist: boolean; beloning: string } {
  const res = uitslag.resultaten ?? [];
  const juist = !uitslag.fout && res.length === tests.length && res.every((r) => r.ok);
  const r = tests.flatMap((t, i) => (t.verborgen ? [] : [res[i] ?? { ok: false }]));
  const verborgen = tests.flatMap((t, i) => (t.verborgen ? [res[i]?.ok ?? false] : []));
  const b: CodeBeloning = { ...(uitslag.fout ? { fout: uitslag.fout.slice(0, 300) } : {}), r, v: { ok: verborgen.filter(Boolean).length, van: verborgen.length } };
  if (uitslag.uitvoer?.trim()) b.u = uitslag.uitvoer.slice(0, 500);
  return { juist, beloning: JSON.stringify(b) };
}

export function leesCodeBeloning(b: string | null | undefined): CodeBeloning | null {
  if (!b) return null;
  try {
    const x = JSON.parse(b) as CodeBeloning;
    return Array.isArray(x.r) && x.v ? x : null;
  } catch {
    return null;
  }
}

export interface Deelnemer {
  id: string;
  naam: string;
  /** Opgeloste opdrachten (nummer) met het moment (ms sinds de start). */
  opgelost: Map<number, number>;
  /** Opdrachten waarvoor al iets ingediend werd. */
  geprobeerd: Set<number>;
  pogingen: number;
  /** Wanneer de laatste opdracht opgelost werd (bij gelijkstand: wie het eerst klaar was). */
  klaarMs: number;
}

/** Iedereen met wat opgelost is, gerangschikt. */
export function codeStand(spelers: readonly LiveSpeler[], antwoorden: readonly LiveAntwoord[]): Deelnemer[] {
  const d = new Map<string, Deelnemer>(spelers.map((s) => [s.id, { id: s.id, naam: schermNaam(s), opgelost: new Map(), geprobeerd: new Set(), pogingen: 0, klaarMs: 0 }]));
  for (const a of antwoorden) {
    const x = d.get(a.spelerId);
    if (!x || a.vraagNr < 0) continue;
    x.geprobeerd.add(a.vraagNr);
    x.pogingen++;
    if (a.juist && !x.opgelost.has(a.vraagNr)) {
      x.opgelost.set(a.vraagNr, a.tijdMs);
      x.klaarMs = Math.max(x.klaarMs, a.tijdMs);
    }
  }
  return [...d.values()].sort((a, b) => b.opgelost.size - a.opgelost.size || a.klaarMs - b.klaarMs || a.naam.localeCompare(b.naam, 'nl'));
}

export function codeStandRijen(d: readonly Deelnemer[]): StandRij[] {
  return d.map((x) => ({ id: x.id, naam: x.naam, punten: x.opgelost.size, juist: x.opgelost.size, tijdMs: x.opgelost.size ? x.klaarMs : null }));
}

/** Voor de resultaten: per leerling en opdracht één antwoord (de oplossing, of de laatste poging). */
export function alsBeurten(antwoorden: readonly LiveAntwoord[]): LiveAntwoord[] {
  const per = new Map<string, LiveAntwoord>();
  for (const a of [...antwoorden].filter((x) => x.juist !== null).sort((x, y) => x.tijdMs - y.tijdMs)) {
    const k = `${a.spelerId}:${a.vraagNr}`;
    if (!per.get(k)?.juist) per.set(k, a);
  }
  return [...per.values()];
}
