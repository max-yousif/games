import type { Vraag } from '../lib/types';
import { ACTIE_BASIS, vraagIndex } from './codekraker';
import { automatischJuist, oplossingVan } from './logic';
import type { Beoordeling, LiveAntwoord } from './types';

/**
 * Kwadratentoren: elke leerling klimt in eigen tempo met een eigen blokpoppetje. Juist = één platform
 * hoger en een munt; fout = twee platformen terug, maar nooit onder het laatste checkpoint. De
 * checkpoints liggen op de kwadraten (1, 4, 9, 16 ...): wie er voor het eerst komt, krijgt k wortels
 * bij k² (de munten heten wortels). Met wortels koop je kleren en titels voor je poppetje.
 *
 * Vragen hebben nummers 0, 1, 2 ... (per leerling een eigen volgorde), aankopen nummers vanaf
 * ACTIE_BASIS. Alles is opnieuw te berekenen uit de nagekeken antwoorden, op het bord en op de laptop.
 */

export const TERUG_BIJ_FOUT = 2;

/** Het hoogste checkpoint (kwadraat) tot en met platform h; 0 = de grond. */
export const checkpointOnder = (h: number) => (h < 1 ? 0 : Math.floor(Math.sqrt(h)) ** 2);
/** Het volgende checkpoint boven platform h. */
export const volgendCheckpoint = (h: number) => (Math.floor(Math.sqrt(Math.max(0, h))) + 1) ** 2;
export const isCheckpoint = (h: number) => h > 0 && Number.isInteger(Math.sqrt(h));

export type Plek = 'hoed' | 'gezicht' | 'shirt' | 'voorwerp' | 'huisdier' | 'spoor' | 'dans' | 'titel';
export interface Item {
  id: string;
  plek: Plek;
  naam: string;
  /** Prijs in wortels. */
  prijs: number;
  /** Pas te koop vanaf dit checkpoint. */
  vanaf?: number;
  /** Titels: de tekst onder je naam. */
  tekst?: string;
  /** Titels: het icoontje in de winkel (anders het eerste woord van de tekst). */
  icoon?: string;
}

/** De winkel (eigen ontwerpen, met grapjes uit de wiskunde- en informaticales). */
export const WINKEL: Item[] = [
  { id: 'hoed-pi', plek: 'hoed', naam: 'π-hoed', prijs: 3 },
  { id: 'hoed-laurier', plek: 'hoed', naam: 'Laurierkrans van Pythagoras', prijs: 5, vanaf: 25 },
  { id: 'hoed-kroon', plek: 'hoed', naam: 'Maximaal-kroon', prijs: 16, vanaf: 16 },
  { id: 'gezicht-sinus', plek: 'gezicht', naam: 'Sinusglimlach', prijs: 2 },
  { id: 'gezicht-sigma', plek: 'gezicht', naam: 'Σ-blik', prijs: 4 },
  { id: 'gezicht-oneindig', plek: 'gezicht', naam: '∞-bril', prijs: 8 },
  { id: 'shirt-print', plek: 'shirt', naam: 'print("Hello, World!")', prijs: 1 },
  { id: 'shirt-pythagoras', plek: 'shirt', naam: 'a² + b² = c²', prijs: 5 },
  { id: 'shirt-sinus', plek: 'shirt', naam: 'Sinusgolf', prijs: 2 },
  { id: 'shirt-67', plek: 'shirt', naam: '√4489', prijs: 6 },
  { id: 'shirt-gonio', plek: 'shirt', naam: 'sin²x + cos²x = 1', prijs: 4 },
  { id: 'shirt-euler', plek: 'shirt', naam: 'e^(iπ) + 1 = 0', prijs: 9, vanaf: 16 },
  { id: 'shirt-absolute', plek: 'shirt', naam: 'ABSOLUTE YOUSIF', prijs: 10, vanaf: 16 },
  { id: 'voorwerp-rekenmachine', plek: 'voorwerp', naam: 'Rekenmachine (brengt geluk)', prijs: 7 },
  { id: 'huisdier-muis', plek: 'huisdier', naam: 'Computermuisje', prijs: 3 },
  { id: 'huisdier-rubik', plek: 'huisdier', naam: 'Rubikskubus', prijs: 6 },
  { id: 'huisdier-boom', plek: 'huisdier', naam: 'Pythagorasboompje', prijs: 9, vanaf: 25 },
  { id: 'huisdier-python', plek: 'huisdier', naam: 'Python', prijs: 4 },
  { id: 'huisdier-bug', plek: 'huisdier', naam: 'Bugje', prijs: 2 },
  { id: 'spoor-sinus', plek: 'spoor', naam: 'Sinusgolf', prijs: 5 },
  { id: 'spoor-fibonacci', plek: 'spoor', naam: 'Fibonacci-spiraal', prijs: 8 },
  { id: 'spoor-pi', plek: 'spoor', naam: 'π-cijfers', prijs: 3 },
  { id: 'spoor-matrix', plek: 'spoor', naam: 'Matrix-regen', prijs: 13 },
  { id: 'dans-sinus', plek: 'dans', naam: 'Sinusdans', prijs: 3 },
  { id: 'dans-dab', plek: 'dans', naam: 'Dab', prijs: 4 },
  { id: 'dans-rondje', plek: 'dans', naam: 'Rondje van 360°', prijs: 5 },
  { id: 'dans-absolute', plek: 'dans', naam: 'ABSOLUTE', prijs: 8, vanaf: 16 },
  { id: 'titel-snap', plek: 'titel', naam: 'Ik snap het niet', prijs: 2, tekst: '🤔 Ik snap het niet' },
  { id: 'titel-kennen', plek: 'titel', naam: 'Moeten we dat kennen?', prijs: 2, tekst: '📝 Moeten we dat kennen?' },
  { id: 'titel-nul', plek: 'titel', naam: 'Bro deelt door 0', prijs: 3, tekst: 'Bro deelt door 0 💀', icoon: '💀' },
  { id: 'titel-strijdig', plek: 'titel', naam: 'Strijdig!', prijs: 2, tekst: '↯' },
  { id: 'titel-sigma', plek: 'titel', naam: 'Sigma', prijs: 3, tekst: 'Σ Sigma' },
  { id: 'titel-qed', plek: 'titel', naam: 'QED', prijs: 4, tekst: '∎ QED' },
  { id: 'titel-aura', plek: 'titel', naam: 'Aura', prijs: 7, tekst: '✨ Aura +√1000' },
  { id: 'titel-demax', plek: 'titel', naam: 'De max', prijs: 9, vanaf: 9, tekst: '😎 De max' },
  { id: 'titel-maximaal', plek: 'titel', naam: 'Maximaal', prijs: 16, vanaf: 36, tekst: '👑 Maximaal' },
];
export const itemVan = (id: string) => WINKEL.find((i) => i.id === id);
/** De titel onder de naam (of niets). */
export const titelVan = (d: Uitrusting) => (d.titel ? itemVan(d.titel)?.tekst : undefined);

export type Uitrusting = Partial<Record<Plek, string>>;

export interface KoopActie {
  soort: 'koop';
  item: string;
}
export function leesKoop(tekst: string): KoopActie | null {
  try {
    const a = JSON.parse(tekst) as KoopActie;
    return a?.soort === 'koop' && typeof a.item === 'string' ? a : null;
  } catch {
    return null;
  }
}

export interface Klimmer {
  hoogte: number;
  /** Hoogste platform ooit (bepaalt het checkpoint). */
  hoogste: number;
  munten: number;
  juist: number;
  fout: number;
  bezit: string[];
  draagt: Uitrusting;
  /** Laatste gebeurtenis (voor de animatie). */
  laatste?: { soort: 'sprong' | 'val' | 'checkpoint'; van: number; naar: number; nr: number };
}

export const nieuweKlimmer = (): Klimmer => ({ hoogte: 0, hoogste: 0, munten: 0, juist: 0, fout: 0, bezit: [], draagt: {} });

/** Een vraag beantwoord: de nieuwe toestand. */
export function klim(k: Klimmer, juist: boolean, nr = 0): Klimmer {
  if (juist) {
    const naar = k.hoogte + 1;
    const nieuwCheckpoint = isCheckpoint(naar) && naar > k.hoogste;
    return {
      ...k,
      hoogte: naar,
      hoogste: Math.max(k.hoogste, naar),
      munten: k.munten + 1 + (nieuwCheckpoint ? Math.sqrt(naar) : 0),
      juist: k.juist + 1,
      laatste: { soort: nieuwCheckpoint ? 'checkpoint' : 'sprong', van: k.hoogte, naar, nr },
    };
  }
  const naar = Math.max(checkpointOnder(k.hoogste), k.hoogte - TERUG_BIJ_FOUT);
  return { ...k, hoogte: naar, fout: k.fout + 1, laatste: { soort: 'val', van: k.hoogte, naar, nr } };
}

/** Een aankoop (of iets dat je al hebt opnieuw aandoen): null als het niet kan. */
export function koop(k: Klimmer, id: string): Klimmer | null {
  const item = itemVan(id);
  if (!item) return null;
  if (k.bezit.includes(id)) return { ...k, draagt: { ...k.draagt, [item.plek]: k.draagt[item.plek] === id ? undefined : id } };
  if (k.munten < item.prijs || (item.vanaf && k.hoogste < item.vanaf)) return null;
  return { ...k, munten: k.munten - item.prijs, bezit: [...k.bezit, id], draagt: { ...k.draagt, [item.plek]: id } };
}

/** De toestand van één leerling uit de nagekeken antwoorden (vragen en aankopen, in volgorde). */
export function klimmerUit(antwoorden: readonly LiveAntwoord[]): Klimmer {
  let k = nieuweKlimmer();
  for (const a of [...antwoorden].filter((x) => x.juist !== null).sort((x, y) => x.tijdMs - y.tijdMs || x.vraagNr - y.vraagNr)) {
    if (a.vraagNr < ACTIE_BASIS) k = klim(k, !!a.juist, a.vraagNr);
    else if (a.juist) {
      const actie = leesKoop(a.antwoord);
      if (actie) k = koop(k, actie.item) ?? k;
    }
  }
  return k;
}

/**
 * Nieuwe antwoorden nakijken: vragen automatisch (fout = met het juiste antwoord), aankopen enkel als
 * er genoeg munten zijn op dat moment.
 */
export function kwadraatBeoordelingen(vragen: readonly Vraag[], antwoorden: readonly LiveAntwoord[]): Beoordeling[] {
  const items: Beoordeling[] = [];
  const perSpeler = new Map<string, LiveAntwoord[]>();
  for (const a of antwoorden) {
    const lijst = perSpeler.get(a.spelerId);
    if (lijst) lijst.push(a);
    else perSpeler.set(a.spelerId, [a]);
  }
  for (const [spelerId, lijst] of perSpeler) {
    if (!lijst.some((a) => a.juist === null)) continue;
    let k = nieuweKlimmer();
    for (const a of [...lijst].sort((x, y) => x.tijdMs - y.tijdMs || x.vraagNr - y.vraagNr)) {
      if (a.vraagNr < ACTIE_BASIS) {
        let juist = a.juist;
        if (juist === null) {
          const v = vragen[vraagIndex(spelerId, a.vraagNr, vragen.length)];
          juist = !!v && automatischJuist(v, a.antwoord);
          items.push({ id: a.id, juist, punten: juist ? 1 : 0, beloning: !juist && v ? JSON.stringify({ j: oplossingVan(v).antwoord }) : null });
        }
        k = klim(k, juist);
      } else {
        const actie = leesKoop(a.antwoord);
        const na = actie && (a.juist === null || a.juist) ? koop(k, actie.item) : null;
        if (a.juist === null) items.push({ id: a.id, juist: !!na, punten: 0 });
        if (na && (a.juist === null || a.juist)) k = na;
      }
    }
  }
  return items;
}

/** Rangschikking: hoogste platform, bij gelijkstand minder fouten (niet wie sneller was). */
export function rangschik<T extends { k: Klimmer; naam: string }>(lijst: readonly T[]): T[] {
  return [...lijst].sort((a, b) => b.k.hoogte - a.k.hoogte || a.k.fout - b.k.fout || b.k.juist - a.k.juist || a.naam.localeCompare(b.naam));
}

/** Het juiste antwoord bij een fout antwoord (in de beloning). */
export function juistBij(a: LiveAntwoord): string | null {
  if (!a.beloning) return null;
  try {
    return (JSON.parse(a.beloning) as { j?: string }).j ?? null;
  } catch {
    return null;
  }
}

/** Een standaarduiterlijk per leerling (huidskleur en shirt), zodat niet iedereen hetzelfde is. */
const HUID = ['#f6d1a7', '#e8b98a', '#c68a5c', '#9b6640', '#6e4529', '#ffd966'];
const SHIRT = ['#3b82f6', '#f97316', '#14b8a6', '#ec4899', '#84cc16', '#a855f7', '#ef4444', '#0ea5e9'];
export function basisUiterlijk(spelerId: string): { huid: string; shirt: string } {
  let h = 0;
  for (const c of spelerId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { huid: HUID[h % HUID.length], shirt: SHIRT[(h >>> 3) % SHIRT.length] };
}
