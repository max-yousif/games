import type { Effect } from '../lib/geluid';
import type { Vraag } from '../lib/types';
import { ACTIE_BASIS, vraagIndex } from './codekraker';
import { automatischJuist, oplossingVan } from './logic';
import type { Beoordeling, LiveAntwoord } from './types';
import { vraagMetGetallen, zaadVan } from '../lib/variabelen';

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
/** Vanaf zoveel juiste antwoorden op rij: per juist antwoord een wortel extra. */
export const REEKS = 5;
/** Gouden minuten (ms sinds de start): na 15 en na 30 minuten; de leerkracht kan er zelf bij starten. */
export const GOUD_MS = 60_000;
export const AUTO_GOUD: readonly [number, number][] = [
  [15 * 60_000, 15 * 60_000 + GOUD_MS],
  [30 * 60_000, 30 * 60_000 + GOUD_MS],
];
/** Met een totale tijd (seconden): ook automatisch een gouden minuut in de laatste minuut. */
export const eindGoud = (timerSec: number | null | undefined): [number, number][] =>
  timerSec && timerSec * 1000 > GOUD_MS ? [[timerSec * 1000 - GOUD_MS, timerSec * 1000]] : [];
/** Is het een gouden minuut op dit moment (ms sinds de start)? */
export const isGoud = (tijdMs: number, extra: readonly [number, number][] = []) => [...AUTO_GOUD, ...extra].some(([van, tot]) => tijdMs >= van && tijdMs < tot);
/** De gouden minuut die nu loopt (of de volgende die al aangekondigd is), met het einde. */
export const goudNu = (tijdMs: number, extra: readonly [number, number][] = []) => [...AUTO_GOUD, ...extra].find(([van, tot]) => tijdMs >= van && tijdMs < tot) ?? null;

/** Het hoogste checkpoint (kwadraat) tot en met platform h; 0 = de grond. */
export const checkpointOnder = (h: number) => (h < 1 ? 0 : Math.floor(Math.sqrt(h)) ** 2);
/** Het volgende checkpoint boven platform h. */
export const volgendCheckpoint = (h: number) => (Math.floor(Math.sqrt(Math.max(0, h))) + 1) ** 2;
export const isCheckpoint = (h: number) => h > 0 && Number.isInteger(Math.sqrt(h));

export type Plek = 'haar' | 'haarkleur' | 'hoed' | 'gezicht' | 'shirt' | 'jas' | 'pols' | 'voorwerp' | 'huisdier' | 'spoor' | 'dans' | 'geluid' | 'titel';
export interface Item {
  id: string;
  plek: Plek;
  naam: string;
  /** Prijs in wortels. */
  prijs: number;
  /** Verschijnt in de winkel vanaf dit checkpoint (0 = meteen): zo niet te veel keuze bij de start. */
  toon: number;
  /** Pas te koop vanaf dit checkpoint (anders meteen als het verschijnt). */
  vanaf?: number;
  /** Titels: de tekst onder je naam. */
  tekst?: string;
  /** Titels en geluiden: het icoontje in de winkel. */
  icoon?: string;
}

/** De niveaus van de winkel: telkens een checkpoint (kwadraat) waarop er nieuwe spullen bijkomen. */
export const WINKEL_NIVEAUS = [0, 4, 9, 16, 25] as const;

/** De winkel (eigen ontwerpen, met grapjes uit de wiskunde- en informaticales). */
export const WINKEL: Item[] = [
  // Bij de start: gewone shirts, twee kapsels, de π-hoed, een glimlach en een titel.
  { id: 'shirt-rood', plek: 'shirt', naam: 'Rood shirt', prijs: 1, toon: 0 },
  { id: 'shirt-groen', plek: 'shirt', naam: 'Groen shirt', prijs: 1, toon: 0 },
  { id: 'shirt-geel', plek: 'shirt', naam: 'Geel shirt', prijs: 1, toon: 0 },
  { id: 'shirt-zwart', plek: 'shirt', naam: 'Zwart shirt', prijs: 1, toon: 0 },
  { id: 'shirt-wit', plek: 'shirt', naam: 'Wit shirt', prijs: 1, toon: 0 },
  { id: 'shirt-roze', plek: 'shirt', naam: 'Roze shirt', prijs: 1, toon: 0 },
  { id: 'haar-stekels', plek: 'haar', naam: 'Stekeltjes', prijs: 2, toon: 0 },
  { id: 'haar-kuif', plek: 'haar', naam: 'Kuif', prijs: 2, toon: 0 },
  { id: 'hoed-pi', plek: 'hoed', naam: 'π-hoed', prijs: 3, toon: 0 },
  { id: 'gezicht-sinus', plek: 'gezicht', naam: 'Sinusglimlach', prijs: 2, toon: 0 },
  { id: 'titel-strijdig', plek: 'titel', naam: 'Strijdig!', prijs: 2, toon: 0, tekst: '↯' },
  // Checkpoint 4 = 2².
  { id: 'haar-krullen', plek: 'haar', naam: 'Krullen', prijs: 3, toon: 4 },
  { id: 'haar-staart', plek: 'haar', naam: 'Paardenstaart', prijs: 3, toon: 4 },
  { id: 'haar-lang', plek: 'haar', naam: 'Lang haar', prijs: 3, toon: 4 },
  { id: 'haar-afro', plek: 'haar', naam: 'Afro', prijs: 4, toon: 4 },
  { id: 'haar-middensplit', plek: 'haar', naam: 'Blonde middensplit', prijs: 3, toon: 4 },
  { id: 'haarkleur-blond', plek: 'haarkleur', naam: 'Blond', prijs: 1, toon: 4 },
  { id: 'haarkleur-rood', plek: 'haarkleur', naam: 'Rood haar', prijs: 1, toon: 4 },
  { id: 'haarkleur-blauw', plek: 'haarkleur', naam: 'Blauw haar', prijs: 2, toon: 4 },
  { id: 'haarkleur-roze', plek: 'haarkleur', naam: 'Roze haar', prijs: 2, toon: 4 },
  { id: 'haarkleur-groen', plek: 'haarkleur', naam: 'Groen haar', prijs: 2, toon: 4 },
  { id: 'gezicht-sigma', plek: 'gezicht', naam: 'Σ-blik', prijs: 4, toon: 4 },
  { id: 'shirt-print', plek: 'shirt', naam: 'print("Hello, World!")', prijs: 1, toon: 4 },
  { id: 'shirt-pi', plek: 'shirt', naam: 'Groot π', prijs: 3, toon: 4 },
  { id: 'voorwerp-cadeau', plek: 'voorwerp', naam: 'Cadeautje', prijs: 4, toon: 4 },
  { id: 'shirt-sinus', plek: 'shirt', naam: 'Sinusgolf', prijs: 2, toon: 4 },
  { id: 'huisdier-bug', plek: 'huisdier', naam: 'Bugje', prijs: 2, toon: 4 },
  { id: 'huisdier-hond', plek: 'huisdier', naam: 'Hondje', prijs: 5, toon: 4 },
  { id: 'spoor-pi', plek: 'spoor', naam: 'π-cijfers', prijs: 3, toon: 4 },
  { id: 'titel-snap', plek: 'titel', naam: 'Ik snap het niet', prijs: 2, toon: 4, tekst: '🤔 Ik snap het niet' },
  { id: 'titel-kennen', plek: 'titel', naam: 'Moeten we dat kennen?', prijs: 2, toon: 4, tekst: '📝 Moeten we dat kennen?' },
  { id: 'titel-nul', plek: 'titel', naam: 'Bro deelt door 0', prijs: 3, toon: 4, tekst: 'Bro deelt door 0 💀', icoon: '💀' },
  { id: 'titel-sigma', plek: 'titel', naam: 'Sigma', prijs: 3, toon: 4, tekst: 'Σ Sigma' },
  // Checkpoint 9 = 3²: ook de checkpoint-geluiden (duur).
  { id: 'gezicht-oneindig', plek: 'gezicht', naam: '∞-bril', prijs: 8, toon: 9 },
  { id: 'shirt-pythagoras', plek: 'shirt', naam: 'a² + b² = c²', prijs: 5, toon: 9 },
  { id: 'shirt-gonio', plek: 'shirt', naam: 'sin²x + cos²x = 1', prijs: 4, toon: 9 },
  { id: 'shirt-67', plek: 'shirt', naam: '√4489', prijs: 6, toon: 9 },
  { id: 'jas-bodywarmer', plek: 'jas', naam: 'Bodywarmer', prijs: 6, toon: 9 },
  { id: 'pols-horloge', plek: 'pols', naam: 'Veel te duur horloge', prijs: 30, toon: 9 },
  { id: 'voorwerp-rekenmachine', plek: 'voorwerp', naam: 'Rekenmachine (brengt geluk)', prijs: 7, toon: 9 },
  { id: 'voorwerp-gitaar', plek: 'voorwerp', naam: 'Gitaar', prijs: 8, toon: 9 },
  { id: 'huisdier-muis', plek: 'huisdier', naam: 'Computermuisje', prijs: 3, toon: 9 },
  { id: 'huisdier-python', plek: 'huisdier', naam: 'Python', prijs: 4, toon: 9 },
  { id: 'spoor-sinus', plek: 'spoor', naam: 'Sinusgolf', prijs: 5, toon: 9 },
  { id: 'dans-sinus', plek: 'dans', naam: 'Sinusdans', prijs: 3, toon: 9 },
  { id: 'dans-dab', plek: 'dans', naam: 'Dab', prijs: 4, toon: 9 },
  { id: 'geluid-kwak', plek: 'geluid', naam: 'Kwak', prijs: 10, toon: 9, icoon: '🦆' },
  { id: 'geluid-trompet', plek: 'geluid', naam: 'Trompet', prijs: 12, toon: 9, icoon: '🎺' },
  { id: 'geluid-toeter', plek: 'geluid', naam: 'Toeter', prijs: 12, toon: 9, icoon: '📯' },
  { id: 'geluid-levelup', plek: 'geluid', naam: 'Level up', prijs: 14, toon: 9, icoon: '👾' },
  { id: 'geluid-roffel', plek: 'geluid', naam: 'Tromgeroffel', prijs: 16, toon: 9, icoon: '🥁' },
  { id: 'geluid-dundun', plek: 'geluid', naam: 'Dun-dun-DUN', prijs: 20, toon: 9, icoon: '🎬' },
  { id: 'titel-qed', plek: 'titel', naam: 'QED', prijs: 4, toon: 9, tekst: '∎ QED' },
  { id: 'titel-aura', plek: 'titel', naam: 'Aura', prijs: 7, toon: 9, tekst: '✨ Aura +√1000' },
  { id: 'titel-demax', plek: 'titel', naam: 'De max', prijs: 9, toon: 9, tekst: '😎 De max' },
  // Checkpoint 16 = 4².
  { id: 'hoed-kroon', plek: 'hoed', naam: 'Maximaal-kroon', prijs: 16, toon: 16 },
  { id: 'shirt-euler', plek: 'shirt', naam: 'e^(iπ) + 1 = 0', prijs: 9, toon: 16 },
  { id: 'shirt-absolute', plek: 'shirt', naam: 'ABSOLUTE YOUSIF', prijs: 10, toon: 16 },
  { id: 'hoed-mijter', plek: 'hoed', naam: 'Sinterklaasmijter met baard', prijs: 8, toon: 16 },
  { id: 'hoed-kerstmuts', plek: 'hoed', naam: 'Kerstmuts', prijs: 6, toon: 16 },
  { id: 'huisdier-rubik', plek: 'huisdier', naam: 'Rubikskubus', prijs: 6, toon: 16 },
  { id: 'spoor-fibonacci', plek: 'spoor', naam: 'Fibonacci-spiraal', prijs: 8, toon: 16 },
  { id: 'spoor-matrix', plek: 'spoor', naam: 'Matrix-regen', prijs: 13, toon: 16 },
  { id: 'dans-rondje', plek: 'dans', naam: 'Rondje van 360°', prijs: 5, toon: 16 },
  { id: 'dans-absolute', plek: 'dans', naam: 'ABSOLUTE', prijs: 8, toon: 16 },
  // Checkpoint 25 = 5² (de Maximaal-titel pas op 36).
  { id: 'hoed-laurier', plek: 'hoed', naam: 'Laurierkrans van Pythagoras', prijs: 5, toon: 25 },
  { id: 'huisdier-boom', plek: 'huisdier', naam: 'Pythagorasboompje', prijs: 9, toon: 25 },
  { id: 'titel-maximaal', plek: 'titel', naam: 'Maximaal', prijs: 16, toon: 25, vanaf: 36, tekst: '👑 Maximaal' },
];
/** Wat in de winkel staat voor wie al op dit (hoogste) platform kwam. */
export const zichtbaarVoor = (hoogste: number) => WINKEL.filter((i) => hoogste >= i.toon);
/** Het volgende niveau van de winkel (of null als alles al zichtbaar is). */
export const volgendNiveau = (hoogste: number) => WINKEL_NIVEAUS.find((n) => n > hoogste) ?? null;
/** Het niveau dat het laatst openging (de spullen daarvan zijn "nieuw"). */
export const huidigNiveau = (hoogste: number) => [...WINKEL_NIVEAUS].reverse().find((n) => n <= hoogste) ?? 0;
/** Vanaf welk checkpoint een item te koop is. */
export const koopbaarVanaf = (i: Item) => i.vanaf ?? i.toon;
export const itemVan = (id: string) => WINKEL.find((i) => i.id === id);
/** Het geluid bij een checkpoint (gekocht in de winkel). */
export const GELUID_EFFECT: Record<string, Effect> = {
  'geluid-kwak': 'kwak',
  'geluid-trompet': 'trompet',
  'geluid-toeter': 'toeter',
  'geluid-levelup': 'levelup',
  'geluid-roffel': 'roffel',
  'geluid-dundun': 'dundun',
};

/** De titel onder de naam (of niets). */
export const titelVan = (d: Uitrusting) => (d.titel ? itemVan(d.titel)?.tekst : undefined);

export type Uitrusting = Partial<Record<Plek, string>>;

export interface KoopActie {
  soort: 'koop';
  item: string;
}
/** Het spel verlaten (ander tabblad of programma, langer dan 5 s): WEG_STRAF platformen terug, als de leerkracht bevestigt. */
export const WEG_STRAF = 5;
export const WEG_ACTIE = JSON.stringify({ soort: 'weg' });
export const isWeg = (tekst: string) => tekst === WEG_ACTIE;
/** De straf voor het verlaten: WEG_STRAF platformen terug (ook onder het checkpoint) en de reeks kwijt. */
export const wegStraf = (k: Klimmer): Klimmer => ({ ...k, hoogte: Math.max(0, k.hoogte - WEG_STRAF), reeks: 0, weg: k.weg + 1 });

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
  /** Juiste antwoorden op rij (een fout zet ze op nul) en de langste reeks. */
  reeks: number;
  besteReeks: number;
  /** Hoe vaak de leerling het spel verliet (langer dan 5 s in een ander tabblad of programma). */
  weg: number;
  /** Laatste gebeurtenis (voor de animatie en de melding): ook hoeveel wortels het opleverde. */
  laatste?: { soort: 'sprong' | 'val' | 'checkpoint'; van: number; naar: number; nr: number; wortels: number; goud: boolean };
}

export const nieuweKlimmer = (): Klimmer => ({ hoogte: 0, hoogste: 0, munten: 0, juist: 0, fout: 0, bezit: [], draagt: {}, reeks: 0, besteReeks: 0, weg: 0 });

/**
 * Een vraag beantwoord: de nieuwe toestand. Juist: een platform hoger, 1 wortel, +1 bij een reeks
 * vanaf REEKS op rij, +k bij een nieuw checkpoint k²; in een gouden minuut alles dubbel. Fout: twee
 * platformen terug (niet onder het checkpoint) en elke tweede fout een wortel minder.
 */
export function klim(k: Klimmer, juist: boolean, nr = 0, goud = false): Klimmer {
  if (juist) {
    const naar = k.hoogte + 1;
    const nieuwCheckpoint = isCheckpoint(naar) && naar > k.hoogste;
    const reeks = k.reeks + 1;
    const wortels = (1 + (reeks >= REEKS ? 1 : 0) + (nieuwCheckpoint ? Math.sqrt(naar) : 0)) * (goud ? 2 : 1);
    return {
      ...k,
      hoogte: naar,
      hoogste: Math.max(k.hoogste, naar),
      munten: k.munten + wortels,
      juist: k.juist + 1,
      reeks,
      besteReeks: Math.max(k.besteReeks, reeks),
      laatste: { soort: nieuwCheckpoint ? 'checkpoint' : 'sprong', van: k.hoogte, naar, nr, wortels, goud },
    };
  }
  // Niet onder het checkpoint (wie er door een straf al onder staat, valt gewoon verder).
  const bodem = checkpointOnder(k.hoogste);
  const naar = k.hoogte < bodem ? Math.max(0, k.hoogte - TERUG_BIJ_FOUT) : Math.max(bodem, k.hoogte - TERUG_BIJ_FOUT);
  // Tegen gokken: elke tweede fout kost een wortel (nooit onder 0).
  const straf = (k.fout + 1) % 2 === 0 && k.munten > 0 ? 1 : 0;
  return { ...k, hoogte: naar, munten: k.munten - straf, fout: k.fout + 1, reeks: 0, laatste: { soort: 'val', van: k.hoogte, naar, nr, wortels: -straf, goud } };
}

/** Een aankoop (of iets dat je al hebt opnieuw aandoen): null als het niet kan. */
export function koop(k: Klimmer, id: string): Klimmer | null {
  const item = itemVan(id);
  if (!item) return null;
  if (k.bezit.includes(id)) return { ...k, draagt: { ...k.draagt, [item.plek]: k.draagt[item.plek] === id ? undefined : id } };
  if (k.munten < item.prijs || k.hoogste < koopbaarVanaf(item)) return null;
  return { ...k, munten: k.munten - item.prijs, bezit: [...k.bezit, id], draagt: { ...k.draagt, [item.plek]: id } };
}

/** De toestand van één leerling uit de nagekeken antwoorden (vragen en aankopen, in volgorde); goud = de extra gouden minuten. */
export function klimmerUit(antwoorden: readonly LiveAntwoord[], goud: readonly [number, number][] = []): Klimmer {
  let k = nieuweKlimmer();
  for (const a of [...antwoorden].filter((x) => x.juist !== null).sort((x, y) => x.tijdMs - y.tijdMs || x.vraagNr - y.vraagNr)) {
    if (a.vraagNr < ACTIE_BASIS) k = klim(k, !!a.juist, a.vraagNr, isGoud(a.tijdMs, goud));
    else if (a.juist) {
      if (isWeg(a.antwoord)) k = wegStraf(k);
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
export function kwadraatBeoordelingen(vragen: readonly Vraag[], antwoorden: readonly LiveAntwoord[], goud: readonly [number, number][] = []): Beoordeling[] {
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
          const v = vraagMetGetallen(vragen[kwadraatVraag(spelerId, a.vraagNr, vragen)], zaadVan(spelerId, a.vraagNr));
          juist = !!v && automatischJuist(v, a.antwoord);
          items.push({ id: a.id, juist, punten: juist ? 1 : 0, beloning: !juist && v ? JSON.stringify({ j: oplossingVan(v).antwoord }) : null });
        }
        k = klim(k, juist, a.vraagNr, isGoud(a.tijdMs, goud));
      } else if (isWeg(a.antwoord)) {
        // De leerkracht beslist op het bord: enkel een bevestigde straf telt.
        if (a.juist) k = wegStraf(k);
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

/** Zoveel vragen eerst uit de gemakkelijkste (de laagste punten; zo nodig ook het level erboven). */
export const MAKKELIJK_EERST = 10;
const volgordes = new Map<string, number[]>();

/**
 * Welke vraag een leerling krijgt als vraag nr (per leerling een eigen willekeurige volgorde, zoals in
 * de andere spellen), maar de eerste MAKKELIJK_EERST vragen zijn de gemakkelijkste: de laagste punten
 * (bv. 100), en als die niet volstaan ook het volgende level (200). Na alle vragen gewoon opnieuw.
 */
export function kwadraatVraag(spelerId: string, nr: number, vragen: readonly { punten: number }[]): number {
  const n = vragen.length;
  if (nr >= n || n <= 1) return vraagIndex(spelerId, nr, n);
  const punten = vragen.map((v) => v.punten);
  const sleutel = `${spelerId}:${punten.join(',')}`;
  let volgorde = volgordes.get(sleutel);
  if (!volgorde) {
    const basis = Array.from({ length: n }, (_, i) => vraagIndex(spelerId, i, n));
    const levels = [...new Set(punten)].sort((a, b) => a - b);
    let grens = levels[0];
    for (const l of levels) {
      grens = l;
      if (punten.filter((p) => p <= l).length >= MAKKELIJK_EERST) break;
    }
    const eerst = basis.filter((i) => punten[i] <= grens).slice(0, MAKKELIJK_EERST);
    volgorde = [...eerst, ...basis.filter((i) => !eerst.includes(i))];
    if (volgordes.size > 2000) volgordes.clear();
    volgordes.set(sleutel, volgorde);
  }
  return volgorde[nr];
}

/** Score in de resultaten: juist min 1 per 2 foute antwoorden (tegen gokken). */
export const scoreVan = (k: Pick<Klimmer, 'juist' | 'fout'>) => k.juist - Math.floor(k.fout / 2);

/** De vragen als beurten in de resultaten: elke tweede fout van een leerling kost 1 punt. */
export function metStrafpunten<T extends { spelerId: string; juist: boolean | null; tijdMs: number; vraagNr: number; punten: number }>(antwoorden: readonly T[]): T[] {
  const fouten = new Map<string, number>();
  const straf = new Set<T>();
  for (const a of [...antwoorden].sort((x, y) => x.tijdMs - y.tijdMs || x.vraagNr - y.vraagNr)) {
    if (a.juist !== false) continue;
    const n = (fouten.get(a.spelerId) ?? 0) + 1;
    fouten.set(a.spelerId, n);
    if (n % 2 === 0) straf.add(a);
  }
  return antwoorden.map((a) => (straf.has(a) ? { ...a, punten: -1 } : a));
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
