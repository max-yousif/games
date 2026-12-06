import { useEffect, useState } from 'react';
import { cloud } from '../live/config';
import type { Vragenset } from './types';

/** Een vragenset van een andere leerkracht die met jou deelt: zoeken en spelen, niet bewerken. */
export interface GedeeldeSet {
  set: Vragenset;
  /** Naam van de eigenaar (bv. maxyousif). */
  van: string;
}

const PAGINA = 200;
// Niet vaker opnieuw ophalen dan dit (bij terugkeer naar het tabblad).
const OPNIEUW_MS = 2 * 60_000;

/** De gedeelde sets zonder dubbels: niet wat je zelf al hebt (zelfde id) en geen voorbeeldsets. */
export function zonderEigen(gedeeld: readonly GedeeldeSet[], eigen: readonly Vragenset[]): GedeeldeSet[] {
  const ids = new Set(eigen.map((s) => s.id));
  return gedeeld.filter((g) => !g.set.voorbeeld && !ids.has(g.set.id));
}

async function haal(uid: string): Promise<GedeeldeSet[]> {
  const sb = await cloud()!.sb();
  const { data: delen, error } = await sb.from('leerkracht_delen').select('eigenaar').eq('lezer', uid);
  // Geen tabel (schema nog niet bijgewerkt) of offline: gewoon niets gedeeld.
  if (error || !delen?.length) return [];
  const eigenaars = (delen as { eigenaar: string }[]).map((d) => d.eigenaar);
  const { data: namen } = await sb.from('leerkrachten').select('uid, naam').in('uid', eigenaars);
  const naam = new Map(((namen ?? []) as { uid: string; naam: string }[]).map((n) => [n.uid, n.naam]));
  const uit: GedeeldeSet[] = [];
  for (let van = 0; ; van += PAGINA) {
    const { data, error: f } = await sb
      .from('leerkracht_items')
      .select('eigenaar, id, data')
      .eq('soort', 'set')
      .eq('verwijderd', false)
      .in('eigenaar', eigenaars)
      .order('eigenaar')
      .order('id')
      .range(van, van + PAGINA - 1);
    if (f) throw f;
    for (const r of data as { eigenaar: string; data: Vragenset | null }[]) if (r.data?.vragen) uit.push({ set: r.data, van: naam.get(r.eigenaar) ?? 'collega' });
    if (data.length < PAGINA) break;
  }
  return uit;
}

/**
 * Vragensets die andere leerkrachten met deze leerkracht delen. Enkel in het geheugen: ze horen niet
 * bij dit account en worden dus niet in deze browser of in de eigen cloud bewaard.
 */
export function useGedeeld(uid: string | null): GedeeldeSet[] {
  const [gedeeld, setGedeeld] = useState<GedeeldeSet[]>([]);
  useEffect(() => {
    setGedeeld([]);
    if (!uid || !cloud()) return;
    let actief = true;
    let laatste = 0;
    const ophalen = () => {
      if (Date.now() - laatste < OPNIEUW_MS) return;
      laatste = Date.now();
      haal(uid).then(
        (g) => actief && setGedeeld(g),
        () => {
          laatste = 0; // later opnieuw proberen
        },
      );
    };
    ophalen();
    const zichtbaar = () => document.visibilityState === 'visible' && ophalen();
    document.addEventListener('visibilitychange', zichtbaar);
    return () => {
      actief = false;
      document.removeEventListener('visibilitychange', zichtbaar);
    };
  }, [uid]);
  return gedeeld;
}
