import { schermNaam } from './logic';
import type { LiveAntwoord, LiveSpeler, StandRij } from './types';

/**
 * Laatste overblijver: een live quiz met levens. Wie een vraag fout of niet beantwoordt, verliest
 * een leven; zonder levens ben je uitgeschakeld (je mag nog oefenen, maar het telt niet meer).
 * Zouden alle overblijvers tegelijk uitgeschakeld worden, dan blijven ze allemaal in het spel met
 * één leven: er is altijd een winnaar. Het spel stopt als er nog één overblijver is.
 */

export interface OverblijverInstellingen {
  versie: 1;
  levens: number;
}

export const LEVENS_KEUZES = [1, 2, 3, 4, 5] as const;

export interface Overblijver {
  id: string;
  naam: string;
  levens: number;
  /** Na welke vraag (index in de volgorde) uitgeschakeld, of null. */
  uitNa: number | null;
  juist: number;
  /** Totale antwoordtijd van de juiste antwoorden (bij gelijke stand: sneller is beter). */
  tijdMs: number;
  /** Leven(s) verloren met de laatste afgewerkte vraag. */
  verloren: boolean;
}

/**
 * De toestand na de vragen 0 … tot (zonder tot): enkel de vragen die al nagekeken zijn tellen.
 * Een leerling zonder antwoord op een afgewerkte vraag verliest ook een leven.
 */
export function overblijvers(spelers: readonly LiveSpeler[], antwoorden: readonly LiveAntwoord[], tot: number, levens: number): Overblijver[] {
  const st = new Map<string, Overblijver>(spelers.map((s) => [s.id, { id: s.id, naam: schermNaam(s), levens, uitNa: null, juist: 0, tijdMs: 0, verloren: false }]));
  const perVraag = new Map<number, Map<string, LiveAntwoord>>();
  for (const a of antwoorden) {
    if (a.vraagNr < 0 || a.vraagNr >= tot) continue;
    const m = perVraag.get(a.vraagNr) ?? new Map<string, LiveAntwoord>();
    m.set(a.spelerId, a);
    perVraag.set(a.vraagNr, m);
  }
  for (let nr = 0; nr < tot; nr++) {
    const gegeven = perVraag.get(nr) ?? new Map<string, LiveAntwoord>();
    const levend = [...st.values()].filter((o) => o.levens > 0);
    for (const o of st.values()) o.verloren = false;
    const fout: Overblijver[] = [];
    for (const o of levend) {
      const a = gegeven.get(o.id);
      if (a?.juist) {
        o.juist++;
        o.tijdMs += a.tijdMs;
      } else fout.push(o);
    }
    // Iedereen die nog meedeed zou uit zijn: dan blijft iedereen, met één leven.
    const allemaalUit = levend.length > 0 && levend.every((o) => fout.includes(o) && o.levens === 1);
    if (allemaalUit) continue;
    for (const o of fout) {
      o.levens--;
      o.verloren = true;
      if (o.levens === 0) o.uitNa = nr;
    }
  }
  return [...st.values()].sort(
    (a, b) => b.levens - a.levens || (b.uitNa ?? Infinity) - (a.uitNa ?? Infinity) || b.juist - a.juist || a.tijdMs - b.tijdMs || a.naam.localeCompare(b.naam, 'nl'),
  );
}

/** Hoeveel er nog meedoen. */
export const aantalLevend = (o: readonly Overblijver[]) => o.filter((x) => x.levens > 0).length;

/** Gedaan als er nog één overblijver is (bij meer dan één speler). */
export const isGedaan = (o: readonly Overblijver[]) => o.length > 1 && aantalLevend(o) <= 1;

/**
 * De stand voor de laptops en de eindstand: punten = levens (gelijke levens: wie later uitviel of
 * meer juist had, staat hoger; de volgorde is die van overblijvers).
 */
export function overblijverStand(o: readonly Overblijver[]): StandRij[] {
  return o.map((x, i) => ({ id: x.id, naam: x.naam, punten: o.length - i, juist: x.juist, levens: x.levens }));
}
