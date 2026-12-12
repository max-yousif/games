import { juistAntwoord } from '../lib/questions';
import { vastGeschud } from '../lib/vraagtypes';
import { randomInt as defaultRandomInt, type RandomInt } from '../lib/random';
import type { Vraag } from '../lib/types';
import { automatischJuist, schermNaam } from './logic';
import type { Beoordeling, LiveAntwoord, LiveSpeler, StandRij } from './types';
import { vraagMetGetallen, zaadVan } from '../lib/variabelen';

/**
 * Codekraker: leerlingen beantwoorden vragen in eigen tempo. Na een
 * juist antwoord kiezen ze een kistje met munten, een vermenigvuldiger, een firewall of een kans om
 * te hacken: wie het wachtwoord van een medespeler raadt, steelt een deel van diens munten.
 *
 * Alles gebeurt met de gewone live-antwoorden (escape-modus): vragen krijgen nummers 0, 1, 2 ...
 * (de vragen komen steeds opnieuw), acties (wachtwoord, kistje, doelwit, raden) nummers vanaf
 * ACTIE_BASIS. De laptop van de leerkracht beslist over elke actie; de uitkomst staat in de
 * beloning, zodat de stand altijd opnieuw berekend kan worden uit de antwoorden.
 */

export const ACTIE_BASIS = 10_000;
/** Bovengrens van de nummers (aantal_vragen op de server). */
export const AANTAL_NUMMERS = 20_000;
/** Duur van een firewall (ms). */
export const FIREWALL_MS = 120_000;

/** Mogelijke wachtwoorden: wiskunde, ICT en jongerentaal. */
export const WOORDEN = [
  'sinus', 'cosinus', 'vector', 'priem', 'matrix', 'pi', 'limiet', 'fractal', 'parabool', 'integraal', 'logaritme', 'hypotenusa',
  'python', 'pixel', 'byte', 'wifi', 'cookie', 'bug', 'cloud', 'router', 'emoji', 'binair',
  'slay', 'noncha', '67', 'aurafarm', 'rizz', 'sigma', 'bruh', 'sus', 'delulu', 'goated', 'cooked', 'yap', 'mid', 'bussin', 'lowkey', 'npc', 'glowup', 'chill',
];

function hash(tekst: string): number {
  let h = 2166136261;
  for (const c of tekst) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/**
 * De 3 wachtwoorden waaruit een leerling kiest (ronde 0) of waaruit na een hack een nieuw gekozen
 * wordt (ronde 1, 2 ...): voor elke leerling anders. Wie hackt, raadt tussen precies deze 3.
 */
export function wachtwoordOpties(spelerId: string, ronde = 0): string[] {
  const uit: string[] = [];
  for (let i = 0; uit.length < 3; i++) {
    const w = WOORDEN[hash(`${spelerId}:${ronde}:${i}`) % WOORDEN.length];
    if (!uit.includes(w)) uit.push(w);
  }
  return uit;
}

export interface CodekrakerInstellingen {
  hacken: boolean;
}

export type Actie =
  | { soort: 'wachtwoord'; woord: string }
  | { soort: 'kist'; vraag: number; keuze: number }
  | { soort: 'doel'; kist: number; doel: string }
  | { soort: 'raad'; doelActie: number; woord: string }
  /** Het spel verlaten: de leerkracht beslist op het bord over de straf. */
  | { soort: 'weg' };

export type Uitkomst = 'munten' | 'x2' | 'x3' | 'firewall' | 'hack' | 'pech';

/** Soort hackkans: iemand uit de top 3, of kiezen tussen twee van hen ("willekeurig" en "top6": oudere spellen). */
export type HackSoort = 'top3' | 'twee' | 'willekeurig' | 'top6';

export interface KistBeloning {
  uitkomst: Uitkomst;
  /** Munten erbij (of eraf bij pech), al vermenigvuldigd. */
  bedrag: number;
  /** Bij een hackkans: welke soort en wie gehackt mag worden (ids). */
  hackSoort?: HackSoort;
  kandidaten?: string[];
}

export interface HackKans {
  /** Actienummer van het kistje. */
  nr: number;
  kandidaten: string[];
}

export interface DoelBeloning {
  doel: string;
  doelNaam: string;
  opties?: string[];
  fout?: 'firewall' | 'geen_wachtwoord' | 'onbekend';
}

export interface RaadBeloning {
  gelukt: boolean;
  bedrag: number;
  doel: string;
  doelNaam: string;
  /** Enkel in oudere spellen: het nieuwe wachtwoord werd automatisch gekozen. */
  nieuwWoord?: string;
}

export const isActie = (nr: number) => nr >= ACTIE_BASIS;

const volgordes = new Map<string, number[]>();

/**
 * Welke vraag een leerling bij nummer nr krijgt: elke leerling krijgt de vragen in een eigen
 * willekeurige volgorde (vast voor die leerling, dus op het bord en de laptop dezelfde). Na alle
 * vragen komen ze opnieuw, telkens in een andere volgorde.
 */
export function vraagIndex(spelerId: string, nr: number, aantal: number): number {
  if (aantal <= 1) return 0;
  const sleutel = `${spelerId}:${Math.floor(nr / aantal)}:${aantal}`;
  let volgorde = volgordes.get(sleutel);
  if (!volgorde) {
    const ronde = Math.floor(nr / aantal);
    volgorde = vastGeschud(
      Array.from({ length: aantal }, (_, i) => i),
      sleutel,
    );
    // Niet twee keer dezelfde vraag na elkaar (op de grens van twee rondes).
    if (ronde > 0 && volgorde[0] === vraagIndex(spelerId, ronde * aantal - 1, aantal)) [volgorde[0], volgorde[1]] = [volgorde[1], volgorde[0]];
    if (volgordes.size > 5000) volgordes.clear();
    volgordes.set(sleutel, volgorde);
  }
  return volgorde[((nr % aantal) + aantal) % aantal];
}

export function leesActie(tekst: string): Actie | null {
  try {
    const a = JSON.parse(tekst) as Actie;
    return a && typeof a === 'object' && 'soort' in a ? a : null;
  } catch {
    return null;
  }
}

export function leesBeloning<T>(b: string | null): T | null {
  if (!b) return null;
  try {
    return JSON.parse(b) as T;
  } catch {
    return null;
  }
}

export interface Gebeurtenis {
  tijdMs: number;
  tekst: string;
  soort: 'hack' | 'mislukt' | 'groot' | 'firewall' | 'pech' | 'weg';
}

export interface SpelerToestand {
  speler: LiveSpeler;
  munten: number;
  juist: number;
  fout: number;
  wachtwoord: string | null;
  /** Hoe vaak het wachtwoord al veranderde (na een geslaagde hack). */
  wachtwoordRonde: number;
  firewallTot: number;
  /** Vermenigvuldiger voor het volgende muntenkistje. */
  mult: number;
  /** Vragen die juist waren en nog een kistje opleveren. */
  openKisten: number[];
  /** Hackkansen die nog niet gebruikt werden, met de toegelaten doelwitten. */
  hackKansen: HackKans[];
  /** Doelwit-acties met wachtwoordopties die nog geraden moeten worden. */
  openDoelen: { nr: number; doel: string }[];
  melding: { tekst: string; tijdMs: number } | null;
  /** Hoe vaak de leerling al gestraft werd voor het verlaten van het spel. */
  wegStraffen: number;
}

export interface Toestand {
  spelers: Map<string, SpelerToestand>;
  gebeurtenissen: Gebeurtenis[];
}

const naamVan = (t: Toestand, id: string) => {
  const s = t.spelers.get(id)?.speler;
  return s ? schermNaam(s) : '?';
};
const fmt = (n: number) => n.toLocaleString('nl-BE');

/** Herberekent de stand uit alle beoordeelde antwoorden (in de volgorde waarin ze binnenkwamen). */
export function codekrakerToestand(spelers: readonly LiveSpeler[], antwoorden: readonly LiveAntwoord[]): Toestand {
  const t: Toestand = {
    spelers: new Map(
      spelers.map((s) => [
        s.id,
        { speler: s, munten: 0, juist: 0, fout: 0, wachtwoord: null, wachtwoordRonde: 0, firewallTot: 0, mult: 1, openKisten: [], hackKansen: [], openDoelen: [], melding: null, wegStraffen: 0 },
      ]),
    ),
    gebeurtenissen: [],
  };
  const gesorteerd = antwoorden.filter((a) => a.juist !== null).sort((a, b) => a.tijdMs - b.tijdMs || a.vraagNr - b.vraagNr || a.id.localeCompare(b.id));
  for (const a of gesorteerd) pasToe(t, a);
  return t;
}

function pasToe(t: Toestand, a: LiveAntwoord) {
  const p = t.spelers.get(a.spelerId);
  if (!p) return;
  if (!isActie(a.vraagNr)) {
    if (a.juist) {
      p.juist++;
      p.openKisten.push(a.vraagNr);
    } else p.fout++;
    return;
  }
  if (!a.juist) return;
  const actie = leesActie(a.antwoord);
  if (!actie) return;
  switch (actie.soort) {
    case 'wachtwoord':
      p.wachtwoord = actie.woord;
      break;
    case 'kist': {
      const b = leesBeloning<KistBeloning>(a.beloning);
      p.openKisten = p.openKisten.filter((n) => n !== actie.vraag);
      if (!b) break;
      if (b.uitkomst === 'munten') {
        p.munten += b.bedrag;
        p.mult = 1;
        if (b.bedrag >= 10_000) t.gebeurtenissen.push({ tijdMs: a.tijdMs, soort: 'groot', tekst: `💰 ${schermNaam(p.speler)} vond ${fmt(b.bedrag)} munten!` });
      } else if (b.uitkomst === 'x2' || b.uitkomst === 'x3') p.mult = b.uitkomst === 'x2' ? 2 : 3;
      else if (b.uitkomst === 'firewall') {
        p.firewallTot = a.tijdMs + FIREWALL_MS;
        t.gebeurtenissen.push({ tijdMs: a.tijdMs, soort: 'firewall', tekst: `🛡️ ${schermNaam(p.speler)} zette een firewall op` });
      } else if (b.uitkomst === 'hack') p.hackKansen.push({ nr: a.vraagNr, kandidaten: b.kandidaten ?? [] });
      else if (b.uitkomst === 'pech') {
        p.munten = Math.max(0, p.munten + b.bedrag);
        if (b.bedrag < 0) t.gebeurtenissen.push({ tijdMs: a.tijdMs, soort: 'pech', tekst: `💸 ${schermNaam(p.speler)} had pech: ${fmt(b.bedrag)}` });
      }
      break;
    }
    case 'doel': {
      const b = leesBeloning<DoelBeloning>(a.beloning);
      if (b?.opties) {
        p.hackKansen = p.hackKansen.filter((k) => k.nr !== actie.kist);
        p.openDoelen.push({ nr: a.vraagNr, doel: b.doel });
      }
      break;
    }
    case 'weg': {
      const b = leesBeloning<WegBeloning>(a.beloning);
      if (!b) break;
      p.wegStraffen++;
      p.munten = Math.max(0, p.munten - b.straf);
      for (const n of b.naar) {
        const q = t.spelers.get(n.id);
        if (q) q.munten += n.bedrag;
      }
      p.melding = { tekst: `🙈 Straf voor het verlaten van het spel: −${fmt(b.straf)} munten`, tijdMs: a.tijdMs };
      const namen = b.naar.map((n) => naamVan(t, n.id)).join(', ');
      t.gebeurtenissen.push({ tijdMs: a.tijdMs, soort: 'weg', tekst: `🙈 ${schermNaam(p.speler)} verliet het spel: −${fmt(b.straf)}${namen ? ` voor ${namen}` : ''}` });
      break;
    }
    case 'raad': {
      const b = leesBeloning<RaadBeloning>(a.beloning);
      p.openDoelen = p.openDoelen.filter((o) => o.nr !== actie.doelActie);
      if (!b) break;
      const doel = t.spelers.get(b.doel);
      if (b.gelukt && doel) {
        p.munten += b.bedrag;
        doel.munten = Math.max(0, doel.munten - b.bedrag);
        // Het doelwit kiest zelf een nieuw wachtwoord (uit 3 nieuwe woorden); tot dan niet te hacken.
        doel.wachtwoord = b.nieuwWoord ?? null;
        doel.wachtwoordRonde++;
        doel.melding = { tekst: `🔓 Gehackt door ${schermNaam(p.speler)}: −${fmt(b.bedrag)} munten`, tijdMs: a.tijdMs };
        t.gebeurtenissen.push({ tijdMs: a.tijdMs, soort: 'hack', tekst: `🔓 ${schermNaam(p.speler)} hackte ${naamVan(t, b.doel)}: +${fmt(b.bedrag)}` });
      } else {
        p.munten = Math.max(0, p.munten + b.bedrag);
        if (doel) doel.melding = { tekst: `🛡️ ${schermNaam(p.speler)} probeerde je te hacken, maar raadde fout`, tijdMs: a.tijdMs };
        t.gebeurtenissen.push({ tijdMs: a.tijdMs, soort: 'mislukt', tekst: `❌ ${schermNaam(p.speler)} probeerde ${naamVan(t, b.doel)} te hacken` });
      }
      break;
    }
  }
}

/** De straf voor het verlaten van het spel (door de leerkracht bevestigd): munten naar de laatsten. */
export interface WegBeloning {
  /** Percentage van de munten (10 % de eerste keer, telkens 10 % meer, hoogstens 50 %). */
  procent: number;
  straf: number;
  naar: { id: string; bedrag: number }[];
}

export const isWegActie = (a: Pick<LiveAntwoord, 'vraagNr' | 'antwoord'>) => isActie(a.vraagNr) && leesActie(a.antwoord)?.soort === 'weg';

/** Hoeveel munten naar wie, als de leerkracht de straf bevestigt: gelijk verdeeld onder de 3 laatsten. */
export function wegStraf(t: Toestand, spelerId: string): WegBeloning {
  const p = t.spelers.get(spelerId);
  const procent = Math.min(50, 10 * ((p?.wegStraffen ?? 0) + 1));
  const straf = p ? Math.round((p.munten * procent) / 100 / 10) * 10 : 0;
  const laatsten = [...t.spelers.values()]
    .filter((x) => x.speler.id !== spelerId)
    .sort((a, b) => a.munten - b.munten || a.speler.id.localeCompare(b.speler.id))
    .slice(0, 3);
  if (!laatsten.length || straf === 0) return { procent, straf, naar: [] };
  const deel = Math.floor(straf / laatsten.length / 10) * 10;
  // Wat niet gelijk te verdelen is, gaat naar de allerlaatste.
  const naar = laatsten.map((x, i) => ({ id: x.speler.id, bedrag: deel + (i === 0 ? straf - deel * laatsten.length : 0) }));
  return { procent, straf, naar };
}

const MUNTEN = [1000, 2500, 5000, 10_000, 25_000];

/** Een kistje openen: kans op munten, vermenigvuldiger, firewall, hackkans of pech. */
export function rolKist(rand: RandomInt, p: SpelerToestand, hacken: boolean): KistBeloning {
  const kansen: [Uitkomst | number, number][] = [
    [MUNTEN[0], 22],
    [MUNTEN[1], 20],
    [MUNTEN[2], 13],
    [MUNTEN[3], 6],
    [MUNTEN[4], 2],
    ['x2', 10],
    ['x3', 4],
    ['firewall', 7],
    ['pech', 4],
    // Ongeveer 1 op 4 juiste antwoorden geeft een hackkans.
    ...(hacken ? [['hack', 30] as [Uitkomst, number]] : []),
  ];
  const totaal = kansen.reduce((t, [, w]) => t + w, 0);
  let r = rand(totaal);
  for (const [u, w] of kansen) {
    if (r < w) {
      if (typeof u === 'number') return { uitkomst: 'munten', bedrag: u * p.mult };
      if (u === 'pech') return { uitkomst: 'pech', bedrag: -Math.round((p.munten * 0.1) / 10) * 10 };
      return { uitkomst: u, bedrag: 0 };
    }
    r -= w;
  }
  return { uitkomst: 'munten', bedrag: MUNTEN[0] * p.mult };
}

/**
 * Wie gehackt mag worden: enkel de 3 medespelers met de meeste munten (wie niets heeft, valt af).
 * Meestal kies je uit die top 3 (6 op 10), soms tussen twee van hen (4 op 10).
 */
export function kiesKandidaten(t: Toestand, p: SpelerToestand, nuMs: number, rand: RandomInt): { hackSoort: HackSoort; kandidaten: string[] } | null {
  const top3 = [...t.spelers.values()]
    .filter((x) => x.speler.id !== p.speler.id && x.munten > 0)
    .sort((x, y) => y.munten - x.munten)
    .slice(0, 3);
  const mogelijk = top3.filter((x) => x.wachtwoord && x.firewallTot <= nuMs).map((x) => x.speler.id);
  if (mogelijk.length === 0) return null;
  if (rand(10) >= 6 && mogelijk.length >= 3) return { hackSoort: 'twee', kandidaten: schud(mogelijk, rand).slice(0, 2) };
  return { hackSoort: 'top3', kandidaten: mogelijk };
}

function schud<T>(l: readonly T[], rand: RandomInt): T[] {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const beoordeeld = (a: LiveAntwoord, juist: boolean, beloning: unknown): Beoordeling => ({ id: a.id, juist, punten: 0, beloning: beloning === null ? null : JSON.stringify(beloning) });

/**
 * Kijkt nieuwe antwoorden en acties na, in de volgorde waarin ze binnenkwamen. Elke beslissing
 * houdt rekening met de vorige (bv. munten die net gestolen werden).
 */
export function codekrakerBeoordelingen(
  vragen: readonly Vraag[],
  instellingen: CodekrakerInstellingen,
  spelers: readonly LiveSpeler[],
  antwoorden: readonly LiveAntwoord[],
  rand: RandomInt = defaultRandomInt,
): Beoordeling[] {
  const beoordeeldeLijst = antwoorden.filter((a) => a.juist !== null);
  // Een leerling die net aansloot en nog niet in de lijst staat: later nakijken, niet afkeuren.
  const bekend = new Set(spelers.map((s) => s.id));
  // Het verlaten van het spel kijkt de leerkracht zelf na (op het bord).
  const open = antwoorden.filter((a) => a.juist === null && bekend.has(a.spelerId) && !isWegActie(a)).sort((a, b) => a.tijdMs - b.tijdMs || a.vraagNr - b.vraagNr);
  const uit: Beoordeling[] = [];
  // Eén keer de toestand opbouwen en daarna elke beslissing erop toepassen (niet telkens alles
  // opnieuw: bij een lang spel zijn dat duizenden antwoorden).
  const t = codekrakerToestand(spelers, beoordeeldeLijst);
  for (const a of open) {
    const b = beslis(a, t, vragen, instellingen, rand);
    uit.push(b);
    pasToe(t, { ...a, juist: b.juist, punten: b.punten, beloning: b.beloning ?? null });
  }
  return uit;
}

function beslis(a: LiveAntwoord, t: Toestand, vragen: readonly Vraag[], inst: CodekrakerInstellingen, rand: RandomInt): Beoordeling {
  const p = t.spelers.get(a.spelerId);
  if (!p) return beoordeeld(a, false, null);
  if (!isActie(a.vraagNr)) {
    const v = vraagMetGetallen(vragen[vraagIndex(a.spelerId, a.vraagNr, vragen.length)], zaadVan(a.spelerId, a.vraagNr));
    const juist = !!v && automatischJuist(v, a.antwoord);
    // Fout: het juiste antwoord meegeven (enkel deze leerling ziet het, na het antwoorden).
    return beoordeeld(a, juist, juist ? { kist: true } : v ? { oplossing: juistAntwoord(v) } : null);
  }
  const actie = leesActie(a.antwoord);
  if (!actie) return beoordeeld(a, false, null);
  switch (actie.soort) {
    case 'wachtwoord':
      return !p.wachtwoord && wachtwoordOpties(p.speler.id, p.wachtwoordRonde).includes(actie.woord) ? beoordeeld(a, true, { ok: true }) : beoordeeld(a, false, null);
    case 'kist': {
      if (!p.openKisten.includes(actie.vraag)) return beoordeeld(a, false, null);
      const kist = rolKist(rand, p, inst.hacken);
      if (kist.uitkomst !== 'hack') return beoordeeld(a, true, kist);
      const hack = kiesKandidaten(t, p, a.tijdMs, rand);
      // Niemand om te hacken (nog geen wachtwoorden, allemaal een firewall): een gewoon kistje.
      return beoordeeld(a, true, hack ? { ...kist, ...hack } : rolKist(rand, p, false));
    }
    case 'doel': {
      const doel = t.spelers.get(actie.doel);
      const kans = p.hackKansen.find((k) => k.nr === actie.kist);
      if (!kans || !kans.kandidaten.includes(actie.doel) || !doel || doel.speler.id === p.speler.id) return beoordeeld(a, true, { doel: actie.doel, doelNaam: '?', fout: 'onbekend' } satisfies DoelBeloning);
      const doelNaam = schermNaam(doel.speler);
      if (doel.firewallTot > a.tijdMs) return beoordeeld(a, true, { doel: actie.doel, doelNaam, fout: 'firewall' } satisfies DoelBeloning);
      if (!doel.wachtwoord) return beoordeeld(a, true, { doel: actie.doel, doelNaam, fout: 'geen_wachtwoord' } satisfies DoelBeloning);
      // De 3 woorden waaruit het doelwit koos: het echte wachtwoord en 2 andere.
      return beoordeeld(a, true, { doel: actie.doel, doelNaam, opties: schud(wachtwoordOpties(doel.speler.id, doel.wachtwoordRonde), rand) } satisfies DoelBeloning);
    }
    case 'weg':
      // Niet automatisch: de leerkracht beslist op het bord (komt hier normaal niet).
      return beoordeeld(a, false, null);
    case 'raad': {
      const open = p.openDoelen.find((o) => o.nr === actie.doelActie);
      const doel = open && t.spelers.get(open.doel);
      if (!open || !doel) return beoordeeld(a, false, null);
      const doelNaam = schermNaam(doel.speler);
      if (doel.wachtwoord === actie.woord) {
        // 10 tot 25 % van de munten van het doelwit, afgerond op 10.
        const bedrag = Math.round((doel.munten * (10 + rand(16))) / 100 / 10) * 10;
        return beoordeeld(a, true, { gelukt: true, bedrag, doel: open.doel, doelNaam } satisfies RaadBeloning);
      }
      // Fout geraden: 5 % van de eigen munten kwijt.
      return beoordeeld(a, true, { gelukt: false, bedrag: -Math.round((p.munten * 0.05) / 10) * 10, doel: open.doel, doelNaam } satisfies RaadBeloning);
    }
  }
}

/** Stand voor het bord en de leerlingen (zonder wachtwoorden). */
export function codekrakerStand(t: Toestand, nuMs: number): StandRij[] {
  return [...t.spelers.values()]
    .map((p) => ({
      id: p.speler.id,
      naam: schermNaam(p.speler),
      punten: p.munten,
      juist: p.juist,
      firewall: p.firewallTot > nuMs,
      mult: p.mult > 1 ? p.mult : undefined,
      melding: p.melding ?? undefined,
      gehackt: p.wachtwoordRonde || undefined,
    }))
    .sort((a, b) => b.punten - a.punten || b.juist - a.juist || a.naam.localeCompare(b.naam, 'nl'));
}

/** Het volgende vrije actienummer van een leerling. */
export function volgendeActieNr(eigen: readonly LiveAntwoord[]): number {
  return Math.max(ACTIE_BASIS - 1, ...eigen.map((a) => a.vraagNr)) + 1;
}
