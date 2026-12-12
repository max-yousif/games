import type { Vraag } from '../lib/types';
import { AANTAL_NUMMERS, vraagIndex } from './codekraker';
import type { TeamKeuze } from './teamkeuze';
import { automatischJuist, oplossingVan } from './logic';
import type { Beoordeling, LiveAntwoord } from './types';
import { vraagMetGetallen, zaadVan } from '../lib/variabelen';

/**
 * Touwtrekken: teams van 2 of 3 spelen duels tegen elkaar, alle duels van een ronde tegelijk. Elke
 * leerling beantwoordt vragen in eigen tempo. Juist trekt het touw naar het eigen team, fout één stap
 * naar de tegenstander. Wie een voorsprong van DREMPEL haalt, wint meteen; anders beslist de stand
 * als de tijd om is. Iedereen speelt één keer tegen iedereen (bij een oneven aantal rust één team).
 *
 * Een kleiner team trekt per antwoord harder (KRACHT / teamgrootte), zodat 2 tegen 3 eerlijk blijft.
 * Elk nagekeken antwoord krijgt als beloning de ronde, het team en de verschuiving; zo is de stand
 * altijd opnieuw te berekenen uit de antwoorden.
 */

/** Namen en kleuren van de teams (genoeg voor een klas in groepjes van 2). */
export const TOUW_TEAMS = [
  ['Rood', '#dc2626'],
  ['Blauw', '#2563eb'],
  ['Groen', '#16a34a'],
  ['Oranje', '#ea580c'],
  ['Paars', '#9333ea'],
  ['Turkoois', '#0891b2'],
  ['Roze', '#db2777'],
  ['Geel', '#ca8a04'],
  ['Bruin', '#92400e'],
  ['Grijs', '#475569'],
  ['Lime', '#65a30d'],
  ['Indigo', '#4f46e5'],
  ['Zwart', '#111827'],
  ['Zalm', '#f97316'],
  ['Mint', '#059669'],
].map(([naam, kleur]) => ({ naam: `Team ${naam}`, kleur }));

/** Vraagnummer van de teamkeuze (zelf kiezen): het laatste nummer, buiten de vragen. */
export const KEUZE_NR = AANTAL_NUMMERS - 1;

/** Aantal teams voor zoveel leerlingen in groepjes van 2 of 3. */
export const aantalTouwTeams = (leerlingen: number, groep: number) => Math.min(TOUW_TEAMS.length, Math.max(2, groep === 2 ? Math.floor(leerlingen / 2) : Math.ceil(leerlingen / 3)));

export const KRACHT = 6;
/** Voorsprong om meteen te winnen: 8 juiste antwoorden meer (van een volledig team). */
export const DREMPEL = 8 * KRACHT;
export const RONDE_TIJDEN = [120, 180, 240, 300];

export interface TouwInstellingen {
  versie: 1;
  /** Seconden per ronde. */
  rondeSec: number;
}

export interface Duel {
  a: number;
  b: number;
}

/** Iedereen tegen iedereen (cirkelmethode); bij een oneven aantal rust telkens één team. */
export function schema(aantalTeams: number): Duel[][] {
  if (aantalTeams < 2) return [];
  const ids: (number | null)[] = Array.from({ length: aantalTeams }, (_, i) => i);
  if (ids.length % 2) ids.push(null);
  const n = ids.length;
  const rondes: Duel[][] = [];
  for (let r = 0; r < n - 1; r++) {
    const duels: Duel[] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = ids[i];
      const y = ids[n - 1 - i];
      if (x !== null && y !== null) duels.push(r % 2 ? { a: y, b: x } : { a: x, b: y });
    }
    rondes.push(duels);
    // Draaien: de eerste blijft staan, de rest schuift één plaats op.
    ids.splice(1, 0, ids.pop()!);
  }
  return rondes;
}

/** Wie in een ronde rust (bij een oneven aantal teams). */
export const rustIn = (duels: readonly Duel[], aantalTeams: number) =>
  Array.from({ length: aantalTeams }, (_, i) => i).filter((t) => !duels.some((d) => d.a === t || d.b === t));

export interface TouwBeloning {
  /** Ronde, team en verschuiving naar het eigen team (negatief = naar de tegenstander). */
  r: number;
  t: number;
  d: number;
  /** Bij een fout antwoord: het juiste antwoord (de leerling ziet het meteen). */
  j?: string;
}

export function leesBeloning(b: string | null): TouwBeloning | null {
  if (!b) return null;
  try {
    const x = JSON.parse(b) as TouwBeloning;
    return typeof x.r === 'number' && typeof x.t === 'number' && typeof x.d === 'number' ? x : null;
  } catch {
    return null;
  }
}

/** Positie van het touw in een duel: positief = naar team a. */
export function positie(duel: Duel, ronde: number, antwoorden: readonly LiveAntwoord[]): number {
  let p = 0;
  for (const a of antwoorden) {
    const b = leesBeloning(a.beloning);
    if (!b || b.r !== ronde) continue;
    if (b.t === duel.a) p += b.d;
    else if (b.t === duel.b) p -= b.d;
  }
  return Math.round(p * 100) / 100;
}

/** De winnaar van een duel: bij de drempel, of (op het einde van de ronde) wie voor staat; null = gelijk of nog bezig. */
export function winnaarVan(duel: Duel, pos: number, rondeVoorbij: boolean): number | null {
  if (pos >= DREMPEL || (rondeVoorbij && pos > 0)) return duel.a;
  if (pos <= -DREMPEL || (rondeVoorbij && pos < 0)) return duel.b;
  return null;
}

/** Wat het bord naar de laptops stuurt (in de oplossing): ronde, duels met het touw, de stand. */
export interface TouwLive {
  versie: 1;
  ronde: number;
  aantalRondes: number;
  fase: 'wacht' | 'teamkeuze' | 'spel' | 'pauze' | 'einde';
  /** Teamkeuze: wie al in welk team zit en hoeveel er mogen. */
  keuze?: TeamKeuze;
  /** Einde van de ronde (ms sinds 1970, klok van het bord). */
  eindeOm?: number;
  duels: (Duel & { pos: number; winnaar: number | null; klaar: boolean })[];
  rust: number[];
  /** Enkel in de pauze en op het einde. */
  stand?: TeamStand[];
}

export interface TeamStand {
  team: number;
  punten: number;
  gewonnen: number;
  gelijk: number;
  verloren: number;
  /** Netto getrokken over alle duels (bij gelijke punten). */
  netto: number;
}

/** Uitslag van een gespeelde ronde. */
export interface RondeUitslag {
  ronde: number;
  duels: (Duel & { pos: number; winnaar: number | null })[];
}

/** Stand: winst 2 punten, gelijk 1; bij gelijke punten telt het netto getrokken touw. */
export function teamStand(aantalTeams: number, uitslagen: readonly RondeUitslag[]): TeamStand[] {
  const s: TeamStand[] = Array.from({ length: aantalTeams }, (_, team) => ({ team, punten: 0, gewonnen: 0, gelijk: 0, verloren: 0, netto: 0 }));
  for (const u of uitslagen)
    for (const d of u.duels) {
      s[d.a].netto += d.pos;
      s[d.b].netto -= d.pos;
      if (d.winnaar === null) {
        s[d.a].gelijk++;
        s[d.b].gelijk++;
        s[d.a].punten++;
        s[d.b].punten++;
      } else {
        const verliezer = d.winnaar === d.a ? d.b : d.a;
        s[d.winnaar].gewonnen++;
        s[d.winnaar].punten += 2;
        s[verliezer].verloren++;
      }
    }
  return [...s].sort((x, y) => y.punten - x.punten || y.netto - x.netto || x.team - y.team);
}

/**
 * Kijkt nieuwe antwoorden na (in de volgorde waarin ze binnenkwamen). Enkel wie in een lopend duel
 * zit, trekt aan het touw; een duel dat al beslist is, verschuift niet meer.
 */
export function touwBeoordelingen(opts: {
  vragen: readonly Vraag[];
  antwoorden: readonly LiveAntwoord[];
  teamVan: Record<string, number>;
  /** Teamgrootte (verbonden leden) per team. */
  grootte: (team: number) => number;
  /** De lopende ronde, of null (pauze): dan telt niets. */
  ronde: number | null;
  duels: readonly Duel[];
}): Beoordeling[] {
  const { vragen, teamVan, grootte, ronde, duels } = opts;
  const items: Beoordeling[] = [];
  // De posities bijhouden terwijl we nakijken: een duel kan halverwege beslist raken.
  const pos = new Map(duels.map((d, i) => [i, ronde === null ? 0 : positie(d, ronde, opts.antwoorden)]));
  const nieuw = opts.antwoorden.filter((a) => a.juist === null && a.vraagNr !== KEUZE_NR).sort((a, b) => a.tijdMs - b.tijdMs);
  for (const a of nieuw) {
    const v = vraagMetGetallen(vragen[vraagIndex(a.spelerId, a.vraagNr, vragen.length)], zaadVan(a.spelerId, a.vraagNr));
    const juist = !!v && automatischJuist(v, a.antwoord);
    const team = teamVan[a.spelerId];
    const di = team === undefined || ronde === null ? -1 : duels.findIndex((d) => d.a === team || d.b === team);
    let d = 0;
    if (di >= 0 && Math.abs(pos.get(di)!) < DREMPEL) {
      d = Math.round(((juist ? 1 : -1) * KRACHT * 100) / Math.max(1, grootte(team))) / 100;
      const duel = duels[di];
      pos.set(di, pos.get(di)! + (team === duel.a ? d : -d));
    }
    const beloning: TouwBeloning = { r: ronde ?? -1, t: team ?? -1, d, ...(!juist && v ? { j: oplossingVan(v).antwoord } : {}) };
    items.push({ id: a.id, juist, punten: juist ? 1 : 0, beloning: JSON.stringify(beloning) });
  }
  return items;
}
