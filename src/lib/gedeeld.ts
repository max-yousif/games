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

// In het geheugen (niet in de browseropslag: ze horen niet bij dit account), per account.
const cache = new Map<string, { tijd: number; sets: GedeeldeSet[] }>();

/**
 * Vragensets die andere leerkrachten met deze leerkracht delen. Enkel in het geheugen: ze horen niet
 * bij dit account en worden dus niet in deze browser of in de eigen cloud bewaard. Hoogstens om de
 * 2 minuten opnieuw opgehaald (ook bij het wisselen van pagina), en niet zolang `actief` false is.
 */
export function useGedeeld(uid: string | null, actief = true): GedeeldeSet[] {
  const [gedeeld, setGedeeld] = useState<GedeeldeSet[]>(() => (uid ? (cache.get(uid)?.sets ?? []) : []));
  useEffect(() => {
    if (!uid || !cloud()) {
      setGedeeld([]);
      return;
    }
    setGedeeld(cache.get(uid)?.sets ?? []);
    if (!actief) return;
    let bezig = true;
    const ophalen = () => {
      const c = cache.get(uid);
      if (c && Date.now() - c.tijd < OPNIEUW_MS) return;
      cache.set(uid, { tijd: Date.now(), sets: c?.sets ?? [] });
      haal(uid).then(
        (sets) => {
          cache.set(uid, { tijd: Date.now(), sets });
          if (bezig) setGedeeld(sets);
        },
        () => cache.set(uid, { tijd: 0, sets: c?.sets ?? [] }), // later opnieuw proberen
      );
    };
    ophalen();
    const zichtbaar = () => document.visibilityState === 'visible' && ophalen();
    document.addEventListener('visibilitychange', zichtbaar);
    return () => {
      bezig = false;
      document.removeEventListener('visibilitychange', zichtbaar);
    };
  }, [uid, actief]);
  return gedeeld;
}
