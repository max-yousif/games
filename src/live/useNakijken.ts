import { useEffect, useRef, useState, type RefObject } from 'react';
import { LiveFout, type Beoordeling, type LiveBackend } from './types';

/**
 * Het bord kijkt nieuwe antwoorden na, één ronde tegelijk. Na elke ronde wordt opnieuw gekeken
 * (er kan intussen iets binnengekomen zijn); bij een fout een melding en na 3 seconden opnieuw.
 *
 * `maak` geeft wat nu na te kijken is (leeg: niets) en wordt opnieuw opgeroepen als een van de
 * `deps` verandert. `daarna` loopt na een gelukte ronde (bv. de stand doorsturen), met dezelfde
 * gegevens als `maak`.
 */
export function useNakijken(
  maak: () => Beoordeling[],
  deps: readonly unknown[],
  opties: {
    be: LiveBackend;
    sessieId: string;
    setFout: (fout: string | null) => void;
    /** Wat al beslist is (nog niet bevestigd door realtime). */
    beslist?: RefObject<Map<string, Beoordeling>>;
    daarna?: (items: Beoordeling[]) => Promise<void> | void;
    /** Na elke ronde (gelukt of niet), bv. om afgeleide gegevens opnieuw te berekenen. */
    naRonde?: () => void;
  },
): void {
  const bezig = useRef(false);
  const [ronde, setRonde] = useState(0);
  const laatste = useRef({ maak, opties });
  laatste.current = { maak, opties };
  useEffect(() => {
    if (bezig.current) return;
    const items = laatste.current.maak();
    if (!items.length) return;
    bezig.current = true;
    const { be, sessieId, setFout, beslist, daarna, naRonde } = laatste.current.opties;
    void (async () => {
      try {
        await be.beoordeel(sessieId, items);
        if (beslist) for (const i of items) beslist.current.set(i.id, i);
        await daarna?.(items);
        setFout(null);
      } catch (e) {
        setFout(e instanceof LiveFout ? e.message : 'Nakijken mislukt; nieuwe poging binnen enkele seconden.');
        await new Promise((r) => window.setTimeout(r, 3000));
      } finally {
        bezig.current = false;
        setRonde((r) => r + 1);
        naRonde?.();
      }
    })();
    // De afhankelijkheden komen van wie de hook gebruikt (maak en opties lezen altijd de laatste weergave).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, ronde]);
}

/** De antwoorden met wat het bord al besliste (realtime kan nog onderweg zijn). */
export function metBeslist<T extends { id: string; juist: boolean | null; punten: number; beloning: string | null }>(antwoorden: readonly T[], beslist: ReadonlyMap<string, Beoordeling>): T[] {
  return antwoorden.map((a) => {
    const b = a.juist === null ? beslist.get(a.id) : undefined;
    return b ? { ...a, juist: b.juist, punten: b.punten, beloning: b.beloning ?? null } : a;
  });
}

/** De antwoorden met deze beoordelingen erin verwerkt. */
export const metBeoordelingen = <T extends { id: string; juist: boolean | null; punten: number; beloning: string | null }>(antwoorden: readonly T[], items: readonly Beoordeling[]): T[] =>
  metBeslist(antwoorden, new Map(items.map((i) => [i.id, i])));
