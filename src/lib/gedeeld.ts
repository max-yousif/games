import type { SupabaseClient } from '@supabase/supabase-js';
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

/** Wat al opgehaald werd, per set (eigenaar:id), met het tijdstip van de laatste wijziging. */
export type Versies = Map<string, { bijgewerkt: string; set: Vragenset }>;

type Rij = { eigenaar: string; id: string; bijgewerkt: string; data?: Vragenset | null };

/**
 * De gedeelde sets ophalen: eerst een lichte lijst (id en laatste wijziging), dan enkel de inhoud
 * van wat nieuw of gewijzigd is (met covers kan een set groot zijn).
 */
export async function haalGedeeld(sb: SupabaseClient, uid: string, vorige: Versies): Promise<{ sets: GedeeldeSet[]; versies: Versies }> {
  const { data: delen, error } = await sb.from('leerkracht_delen').select('eigenaar').eq('lezer', uid);
  // Geen tabel (schema nog niet bijgewerkt) of offline: gewoon niets gedeeld.
  if (error || !delen?.length) return { sets: [], versies: new Map() };
  const eigenaars = (delen as { eigenaar: string }[]).map((d) => d.eigenaar);
  const { data: namen } = await sb.from('leerkrachten').select('uid, naam').in('uid', eigenaars);
  const naam = new Map(((namen ?? []) as { uid: string; naam: string }[]).map((n) => [n.uid, n.naam]));
  const sleutel = (r: Pick<Rij, 'eigenaar' | 'id'>) => `${r.eigenaar}:${r.id}`;

  const lijst: Rij[] = [];
  for (let van = 0; ; van += PAGINA) {
    const { data, error: f } = await sb
      .from('leerkracht_items')
      .select('eigenaar, id, bijgewerkt')
      .eq('soort', 'set')
      .eq('verwijderd', false)
      .in('eigenaar', eigenaars)
      .order('eigenaar')
      .order('id')
      .range(van, van + PAGINA - 1);
    if (f) throw f;
    lijst.push(...(data as Rij[]));
    if (data.length < PAGINA) break;
  }

  const nieuw = lijst.filter((r) => vorige.get(sleutel(r))?.bijgewerkt !== r.bijgewerkt);
  const opgehaald = new Map<string, Rij>();
  for (let i = 0; i < nieuw.length; i += 50) {
    const { data, error: f } = await sb
      .from('leerkracht_items')
      .select('eigenaar, id, bijgewerkt, data')
      .eq('soort', 'set')
      .in('eigenaar', eigenaars)
      .in('id', nieuw.slice(i, i + 50).map((r) => r.id));
    if (f) throw f;
    for (const r of data as Rij[]) opgehaald.set(sleutel(r), r);
  }

  const versies: Versies = new Map();
  for (const r of lijst) {
    const k = sleutel(r);
    const vers = opgehaald.get(k);
    if (vers?.data?.vragen) versies.set(k, { bijgewerkt: vers.bijgewerkt, set: vers.data });
    else if (!vers && vorige.has(k)) versies.set(k, vorige.get(k)!);
  }
  const sets = lijst.flatMap((r) => {
    const v = versies.get(sleutel(r));
    return v ? [{ set: v.set, van: naam.get(r.eigenaar) ?? 'collega' }] : [];
  });
  return { sets, versies };
}

// In het geheugen (niet in de browseropslag: ze horen niet bij dit account), per account.
const cache = new Map<string, { tijd: number; sets: GedeeldeSet[]; versies: Versies }>();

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
      const vorige = { sets: c?.sets ?? [], versies: c?.versies ?? new Map() };
      cache.set(uid, { tijd: Date.now(), ...vorige });
      void cloud()!
        .sb()
        .then((sb) => haalGedeeld(sb, uid, vorige.versies))
        .then(
          ({ sets, versies }) => {
            cache.set(uid, { tijd: Date.now(), sets, versies });
            if (bezig) setGedeeld(sets);
          },
          () => cache.set(uid, { tijd: 0, ...vorige }), // later opnieuw proberen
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
