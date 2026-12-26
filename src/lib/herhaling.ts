import { newId, nu } from './ids';
import { kopieVraag, vakkenVan, vraagProblemen } from './questions';
import { MIN_ANTWOORDEN } from './statistiek';
import type { Sessie, Vraag, Vragenset } from './types';

/** Vanaf dit percentage juist hoeft een vraag niet meer herhaald te worden. */
const GEKEND = 70;
const MAX_VRAGEN = 20;

/** Zelfde inhoud (los van het id): een kopie uit een vorige herhalingsset en het origineel. */
const inhoud = (v: Vraag) => JSON.stringify({ ...v, id: '' });

/**
 * De vragen die de klas nog niet kent, moeilijkste eerst. Enkel uit de eigen vragensets en in hun
 * huidige versie (verbeterd, met variabelen): gedeelde sets zijn van een ander, en de opgaven van
 * Graph Sniper of de kaarten van Murder Mystery horen bij geen enkele set.
 */
export function teHerhalen(sessies: readonly Sessie[], sets: readonly Vragenset[]): Vraag[] {
  const eigen = new Map(sets.flatMap((s) => s.vragen).map((v) => [v.id, v]));
  const telling = new Map<string, { vraag: Vraag; juist: number; totaal: number }>();
  for (const b of sessies.flatMap((s) => s.beurten)) {
    const vraag = eigen.get(b.vraagId);
    if (!vraag) continue;
    const sleutel = inhoud(vraag);
    const t = telling.get(sleutel) ?? { vraag, juist: 0, totaal: 0 };
    t.totaal++;
    if (b.juist) t.juist++;
    telling.set(sleutel, t);
  }
  return [...telling.values()]
    .filter((t) => t.totaal >= MIN_ANTWOORDEN && (t.juist / t.totaal) * 100 < GEKEND && vraagProblemen(t.vraag).length === 0)
    .sort((a, b) => a.juist / a.totaal - b.juist / b.totaal || b.totaal - a.totaal)
    .slice(0, MAX_VRAGEN)
    .map((t) => t.vraag);
}

/** Een nieuwe vragenset met kopieën van deze vragen; vakken, jaren en uren van de sets waar ze uit komen. */
export function herhalingsset(titel: string, vragen: readonly Vraag[], sets: readonly Vragenset[]): Vragenset {
  const bron = sets.filter((s) => s.vragen.some((v) => vragen.some((w) => w.id === v.id)));
  const vakken = [...new Set(bron.flatMap(vakkenVan))];
  const samen = (k: 'jaren' | 'uren') => (bron.every((s) => s[k]) ? { [k]: [...new Set(bron.flatMap((s) => s[k]!))].sort() } : {});
  return {
    id: newId(),
    titel,
    beschrijving: '',
    vak: vakken[0] ?? 'wiskunde',
    vakken,
    ...samen('jaren'),
    ...samen('uren'),
    leerjaar: [...new Set(bron.map((s) => s.leerjaar).filter(Boolean))].join(', '),
    vragen: vragen.map(kopieVraag),
    aangemaakt: nu(),
    gewijzigd: nu(),
  };
}
