import { bouwRooster, isVol, KOLOMMEN, RIJEN, vrijeRij, winnaar } from '../lib/connectFour';
import type { Vraag, Zet } from '../lib/types';
import { vraagIndex } from './codekraker';
import { automatischJuist, oplossingVan } from './logic';
import { meerderheid } from './teambord';
import type { TeamKeuze } from './teamkeuze';
import { KEUZE_NR, type Duel, type RondeUitslag, type TeamStand } from './touwtrek';
import type { Beoordeling, LiveAntwoord } from './types';
import { vraagMetGetallen, zaadVan } from '../lib/variabelen';

/**
 * Vier op een rij in duels: teams van 2 of 3, een paar borden tegelijk (iedereen tegen iedereen, in
 * rondes zoals bij touwtrekken). Op elk bord is één team aan de beurt: elk teamlid beantwoordt dezelfde
 * vraag op de eigen laptop en de meerderheid beslist. Juist = een teamlid kiest de kolom; daarna (of na
 * een fout) is het andere team aan de beurt.
 *
 * Elke stap (vraag of zet) heeft een eigen nummer op de server; het bord houdt de toestand bij en kijkt na.
 */

export interface VierInstellingen {
  versie: 1;
  /** Seconden per ronde. */
  rondeSec: number;
}

/** Tijd om te antwoorden en om een kolom te kiezen (daarna telt wat er is). */
export const VRAAG_SEC = 60;
export const ZET_SEC = 20;
export const VIER_RONDE_TIJDEN = [300, 480, 600, 900];

export interface Bord extends Duel {
  zetten: Zet[];
  /** Team aan de beurt. */
  beurt: number;
  fase: 'vraag' | 'zet';
  /** Nummer van de stap op de server. */
  stap: number;
  /** Aantal vragen dat dit bord al stelde, en de vraag (index in de vragen) die nu loopt. */
  q: number;
  vraag: number;
  /** Begin van de stap (klok van het bord). */
  sinds: number;
  /** De vorige vraag: wie te laat antwoordt, krijgt toch te zien of het juist was. */
  vorige?: { stap: number; vraag: number };
  /** Hoe de laatste vraag afliep. */
  laatste?: { team: number; juist: boolean; aantalJuist: number; aantal: number };
  /** Beslist: winnaar (null = gelijkspel). */
  klaar?: boolean;
  winnaar?: number | null;
}

const bordSleutel = (ronde: number, d: Duel) => `vier:${ronde}:${d.a}:${d.b}`;

/** De borden van een ronde: telkens begint een ander team. */
export function nieuweBorden(duels: readonly Duel[], ronde: number, nr: number, nu: number, aantalVragen: number): { borden: Bord[]; nr: number } {
  const borden = duels.map((d, i) => {
    const beurt = (ronde + i) % 2 ? d.b : d.a;
    return { ...d, zetten: [], beurt, fase: 'vraag' as const, stap: nr + i, q: 0, vraag: vraagIndex(bordSleutel(ronde, d), 0, aantalVragen), sinds: nu };
  });
  return { borden, nr: nr + duels.length };
}

/** Beloning bij een antwoord op een vraag: de vraag (voor de resultaten) en bij fout het juiste antwoord. */
export interface VierBeloning {
  v?: number;
  j?: string;
  /** Zet: de kolom die viel. */
  k?: number;
}
export function leesVierBeloning(b: string | null): VierBeloning | null {
  if (!b) return null;
  try {
    const x = JSON.parse(b) as VierBeloning;
    return x && typeof x === 'object' ? x : null;
  } catch {
    return null;
  }
}

/** Een kolom als de tijd om is: de vrije kolom het dichtst bij het midden. */
export function middenKolom(zetten: readonly Zet[]): number {
  const r = bouwRooster(zetten);
  const volgorde = Array.from({ length: KOLOMMEN }, (_, k) => k).sort((x, y) => Math.abs(x - 3) - Math.abs(y - 3));
  return volgorde.find((k) => vrijeRij(r, k) !== null) ?? 0;
}

/**
 * Eén stap verder voor alle borden: nieuwe antwoorden nakijken, de meerderheid tellen, schijven laten
 * vallen, de beurt doorgeven. Geeft de nieuwe borden, het volgende vrije nummer en de beoordelingen.
 */
export function vierStap(opts: {
  borden: readonly Bord[];
  ronde: number;
  vragen: readonly Vraag[];
  antwoorden: readonly LiveAntwoord[];
  teamVan: Record<string, number>;
  /** Verbonden leden per team. */
  grootte: (team: number) => number;
  nr: number;
  nu: number;
}): { borden: Bord[]; nr: number; items: Beoordeling[] } {
  const { vragen, teamVan, ronde, nu } = opts;
  let nr = opts.nr;
  const items: Beoordeling[] = [];
  const gedaan = new Set<string>();
  const beoordeel = (b: Beoordeling) => {
    items.push(b);
    gedaan.add(b.id);
  };
  const nieuw = opts.antwoorden.filter((a) => a.juist === null && a.vraagNr !== KEUZE_NR).sort((a, b) => a.tijdMs - b.tijdMs);
  // Variabele vragen: dezelfde getallen voor het hele team aan het bord (per stap).
  const vraagOp = (vi: number, stap: number) => vraagMetGetallen(vragen[vi], zaadVan('vier', stap));
  const juistOp = (vi: number, stap: number, antwoord: string) => {
    const v = vraagOp(vi, stap);
    return !!v && automatischJuist(v, antwoord);
  };
  const vraagBeloning = (vi: number, stap: number, juist: boolean): string => {
    const v = vraagOp(vi, stap);
    return JSON.stringify({ v: vi, ...(!juist && v ? { j: oplossingVan(v).antwoord } : {}) });
  };

  const volgendeVraag = (b: Bord, beurt: number): Bord => ({
    ...b,
    beurt,
    fase: 'vraag',
    stap: nr++,
    q: b.q + 1,
    vraag: vraagIndex(bordSleutel(ronde, b), b.q + 1, vragen.length),
    sinds: nu,
    vorige: b.fase === 'vraag' ? { stap: b.stap, vraag: b.vraag } : b.vorige,
  });
  const ander = (b: Bord, team: number) => (team === b.a ? b.b : b.a);

  const borden = opts.borden.map((oud) => {
    let b = oud;
    if (b.klaar) return b;
    if (b.fase === 'vraag') {
      const vanStap = opts.antwoorden.filter((a) => a.vraagNr === b.stap && teamVan[a.spelerId] === b.beurt);
      let aj = 0;
      let af = 0;
      for (const a of vanStap) {
        const juist = a.juist === null ? juistOp(b.vraag, b.stap, a.antwoord) : a.juist;
        if (a.juist === null) beoordeel({ id: a.id, juist, punten: juist ? 1 : 0, beloning: vraagBeloning(b.vraag, b.stap, juist) });
        if (juist) aj++;
        else af++;
      }
      const n = Math.max(1, opts.grootte(b.beurt), aj + af);
      const tijdOm = nu - b.sinds >= VRAAG_SEC * 1000;
      const uitslag = meerderheid(aj, af, n, tijdOm || aj + af >= n);
      if (uitslag === null) return b;
      const laatste = { team: b.beurt, juist: uitslag, aantalJuist: aj, aantal: n };
      if (uitslag) return { ...b, fase: 'zet' as const, stap: nr++, sinds: nu, laatste, vorige: { stap: b.stap, vraag: b.vraag } };
      return { ...volgendeVraag(b, ander(b, b.beurt)), laatste };
    }
    // Zet: de eerste geldige kolom van een teamlid; na de tijd de kolom het dichtst bij het midden.
    const r = bouwRooster(b.zetten);
    const keuzes = nieuw.filter((a) => a.vraagNr === b.stap && teamVan[a.spelerId] === b.beurt);
    const geldig = keuzes.find((a) => {
      const k = Number(a.antwoord);
      return Number.isInteger(k) && k >= 0 && k < KOLOMMEN && vrijeRij(r, k) !== null;
    });
    let kolom: number | null = geldig ? Number(geldig.antwoord) : null;
    if (kolom === null && nu - b.sinds >= ZET_SEC * 1000) kolom = middenKolom(b.zetten);
    for (const a of keuzes) beoordeel({ id: a.id, juist: a === geldig, punten: 0, beloning: a === geldig ? JSON.stringify({ k: kolom }) : null });
    if (kolom === null) return b;
    const zetten = [...b.zetten, { team: b.beurt, kolom }];
    const rr = bouwRooster(zetten);
    const w = winnaar(rr);
    if (w || isVol(rr)) {
      b = { ...b, zetten, klaar: true, winnaar: w ? w.team : null };
      return b;
    }
    return volgendeVraag({ ...b, zetten }, ander(b, b.beurt));
  });

  // Wat overblijft: te laat (de vorige vraag: toch nakijken) of niet aan de beurt.
  for (const a of nieuw) {
    if (gedaan.has(a.id)) continue;
    const bord = opts.borden.find((b) => b.vorige?.stap === a.vraagNr);
    if (bord?.vorige) {
      const juist = juistOp(bord.vorige.vraag, bord.vorige.stap, a.antwoord);
      beoordeel({ id: a.id, juist, punten: 0, beloning: vraagBeloning(bord.vorige.vraag, bord.vorige.stap, juist) });
    } else beoordeel({ id: a.id, juist: false, punten: 0, beloning: null });
  }
  return { borden, nr, items };
}

/** Uitslag van een ronde (een bord dat niet af is: gelijkspel). Het verschil in schijven telt bij gelijke punten. */
export function vierUitslag(ronde: number, borden: readonly Bord[]): RondeUitslag {
  return {
    ronde,
    duels: borden.map((b) => ({
      a: b.a,
      b: b.b,
      pos: b.zetten.filter((z) => z.team === b.a).length - b.zetten.filter((z) => z.team === b.b).length,
      winnaar: b.klaar ? (b.winnaar ?? null) : null,
    })),
  };
}

/** Compact voor de laptops: elke zet een letter (a–g: team a in kolom 1–7, h–n: team b). */
export const zettenNaarTekst = (b: Pick<Bord, 'a' | 'zetten'>) => b.zetten.map((z) => String.fromCharCode(97 + z.kolom + (z.team === b.a ? 0 : KOLOMMEN))).join('');
export const zettenUitTekst = (tekst: string, a: number, b: number): Zet[] =>
  [...tekst].map((c) => {
    const x = c.charCodeAt(0) - 97;
    return { team: x < KOLOMMEN ? a : b, kolom: x % KOLOMMEN };
  });

/** Een bord zoals de laptops het zien. */
export interface BordLive extends Duel {
  z: string;
  beurt: number;
  fase: 'vraag' | 'zet';
  stap: number;
  vraag: number;
  /** Einde van de stap (ms sinds 1970, klok van het bord). */
  tot: number;
  laatste?: Bord['laatste'];
  klaar?: boolean;
  winnaar?: number | null;
}

export const bordLive = (b: Bord): BordLive => ({
  a: b.a,
  b: b.b,
  z: zettenNaarTekst(b),
  beurt: b.beurt,
  fase: b.fase,
  stap: b.stap,
  vraag: b.vraag,
  tot: b.sinds + (b.fase === 'vraag' ? VRAAG_SEC : ZET_SEC) * 1000,
  ...(b.laatste ? { laatste: b.laatste } : {}),
  ...(b.klaar ? { klaar: true, winnaar: b.winnaar ?? null } : {}),
});

/** Wat het bord naar de laptops stuurt (in de oplossing). */
export interface VierLive {
  versie: 1;
  ronde: number;
  aantalRondes: number;
  fase: 'wacht' | 'teamkeuze' | 'spel' | 'pauze' | 'einde';
  keuze?: TeamKeuze;
  eindeOm?: number;
  borden: BordLive[];
  rust: number[];
  stand?: TeamStand[];
}

export { RIJEN, KOLOMMEN };
