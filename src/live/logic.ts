import { uitdrukkingGelijk } from '../lib/wiskunde';
import { figuurMetVerwijzing, heeftFiguur } from '../lib/figuur';
import { juistAntwoord, juisteAntwoorden } from '../lib/questions';
import type { Beurt, Leerling, Sessie, Vraag } from '../lib/types';
import { gatenVan, gatLabel, getalJuist, isKeuzeVraag, keuzeOpties, koppelenRechts, leesGetal, LETTERS, metAccolades, ordenenGetoond, tekstMetGaten, zelfdeSoortGetal } from '../lib/vraagtypes';
import type { Beoordeling, LiveAntwoord, LiveSpeler, Oplossing, PubliekeVraag, StandRij } from './types';

export function publiekeVraag(v: Vraag): PubliekeVraag {
  return {
    tekst: v.type === 'invullen' ? tekstMetGaten(v.tekst) : v.tekst,
    type: v.type,
    opties: isKeuzeVraag(v) ? keuzeOpties(v) : v.type === 'ordenen' ? ordenenGetoond(v) : [],
    links: v.type === 'koppelen' ? (v.paren ?? []).map((p) => p[0]) : [],
    rechts: v.type === 'koppelen' ? koppelenRechts(v) : [],
    gaten: v.type === 'invullen' ? gatenVan(v.tekst).length : 0,
    alsCode: v.alsCode ?? false,
    punten: v.punten,
    categorie: v.categorie,
    ...(heeftFiguur(v.figuur) ? { figuur: v.figuur } : {}),
    ...(v.variabelen?.length ? { variabelen: v.variabelen } : {}),
    ...(v.type === 'python' && v.code
      ? {
          code: {
            functie: v.code.functie,
            ...(v.code.start ? { start: v.code.start } : {}),
            voorbeelden: v.code.tests.filter((t) => !t.verborgen).map(({ invoer, verwacht }) => ({ invoer, verwacht })),
            verborgen: v.code.tests.filter((t) => t.verborgen).length,
          },
        }
      : {}),
  };
}

/**
 * Voor een spel waarin de vraag bij elke wijziging opnieuw naar de laptops gaat (quiz, Challenger,
 * quizbord): de afbeelding als verwijzing naar de lijst die één keer verstuurd werd (afbeeldingenVan
 * van dezelfde vragen).
 */
export function publiekeVraagIn(v: Vraag, vragen: readonly Vraag[]): PubliekeVraag {
  const pv = publiekeVraag(v);
  if (!pv.figuur?.afbeelding) return pv;
  const nr = vragen.findIndex((x) => x.id === v.id);
  const figuur = nr >= 0 ? figuurMetVerwijzing(v.figuur, nr) : { ...pv.figuur, afbeelding: undefined };
  return { ...pv, figuur };
}

export function oplossingVan(v: Vraag): Oplossing {
  return { juisteOptie: isKeuzeVraag(v) ? v.juisteOptie : null, antwoord: juistAntwoord(v), uitleg: v.uitleg };
}

/** Een antwoord dat als JSON-lijst verstuurd wordt (invullen, ordenen, koppelen). */
export function lijstUit(antwoord: string): string[] {
  try {
    const l: unknown = JSON.parse(antwoord);
    return Array.isArray(l) ? l.map((x) => String(x ?? '')) : [];
  } catch {
    return [];
  }
}

/** Het antwoord van een leerling leesbaar gemaakt (voor het bord en het eigen scherm). */
export function antwoordWeergave(v: PubliekeVraag, antwoord: string): string {
  switch (v.type) {
    case 'meerkeuze':
    case 'waaronwaar': {
      const i = Number(antwoord);
      return `${LETTERS[i] ?? '?'}: ${v.opties[i] ?? ''}`;
    }
    case 'invullen':
      return lijstUit(antwoord)
        .map((a, i) => `${gatLabel(i)} ${a || '…'}`)
        .join('   ');
    case 'ordenen': {
      const gebruikt = new Set<number>();
      return lijstUit(antwoord)
        .map((item) => {
          const i = v.opties.findIndex((o, j) => o === item && !gebruikt.has(j));
          gebruikt.add(i);
          return LETTERS[i] ?? '?';
        })
        .join(' – ');
    }
    case 'koppelen':
      return lijstUit(antwoord)
        .map((r, i) => `${i + 1}→${LETTERS[v.rechts.indexOf(r)] ?? '?'}`)
        .join('  ');
    default:
      return antwoord;
  }
}

/** Veranderen de haakjes rond `inhoud` de betekenis? 1/(2x) is niet 1/2x, (2x)^2 niet 2x^2 en 3(5) niet 35. */
function haakjesNodig(voor: string, inhoud: string, na: string): boolean {
  const wortel = voor.endsWith('sqrt');
  // Een functie: sin(x), print(x).
  if (/[a-z]$/.test(voor) && !wortel) return true;
  const enkel = /^-?(\d+(\.\d+)?|pi|[a-z])$/.test(inhoud);
  if (na.startsWith('^') && (!enkel || inhoud.startsWith('-'))) return true;
  if (/[\d)]$/.test(voor) && /^[-\d]/.test(inhoud)) return true;
  return !enkel && (wortel || /[/^]$/.test(voor));
}

/**
 * Maakt een antwoord vergelijkbaar: zonder LaTeX-dollartekens en backticks, spaties en
 * hoofdletters, met een punt als decimaal teken, en met één schrijfwijze voor breuken, machten,
 * wortels en vermenigvuldigen. Zo zijn "x = 7" en "$x=7$" gelijk, en ook "\\frac{1}{2}" (uit de
 * wiskunde-editor) en "1/2", "x^{2}" en "x²", "2\\cdot x" en "2x", "\\sqrt{9}" en "√9".
 */
export function normaliseer(antwoord: string): string {
  let t = metAccolades(antwoord)
    // Tekst uit het wiskundeveld: \text{New York}, \mathrm{x}, ~ als spatie.
    .replace(/\\(text|textrm|textit|textbf|mathrm|mathit|mathbf|mathsf)(?![a-z])/g, '')
    .replace(/~|\\quad|\\qquad/g, ' ')
    .replace(/\\[,;!: ]/g, '')
    .replace(/[$`]/g, '')
    .replace(/\\left|\\right/g, '')
    .replace(/\\(dfrac|tfrac)/g, '\\frac')
    .replace(/\{,\}/g, ',')
    // Ook met een spatie na de komma: [1, 2, 3] en [1,2,3] zijn gelijk.
    .replace(/(\d),\s*(?=\d)/g, '$1.')
    .replace(/\\(times|cdot)|[×·⋅]/g, '*')
    .replace(/\\pi(?![a-z])|π/gi, 'pi')
    .replace(/\\(sin|cos|tan|cot|ln|log)(?![a-z])/g, '$1')
    .replace(/\\operatorname\{([a-z]+)\}/g, '$1')
    .replace(/\\(le|leq)(?![a-z])|≤/g, '<=')
    .replace(/\\(ge|geq)(?![a-z])|≥/g, '>=')
    .replace(/\\pm(?![a-z])|±/g, '+-')
    // Minteken uit Word of een wiskunde-toetsenbord (−, –) is gewoon een min.
    .replace(/[−–‒]/g, '-')
    .replace(/⁻([⁰¹²³⁴-⁹]+)/g, (_m, c: string) => `^-${[...c].map((x) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(x)).join('')}`)
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/√\s*(pi|\d+(?:\.\d+)?|[a-z])/gi, 'sqrt($1)')
    .replace(/√\s*(?=\()/g, 'sqrt');
  // Binnenste breuken, wortels en exponenten eerst (geneste accolades).
  for (let i = 0; i < 5; i++) {
    const vorige = t;
    t = t
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)')
      .replace(/\^\{([^{}]*)\}/g, '^($1)');
    if (t === vorige) break;
  }
  t = t.replace(/[{}]/g, '').replace(/\s+/g, '').toLocaleLowerCase('nl');
  // Haakjes rond één getal of letter zijn overbodig: (1)/(2) = 1/2, x^(2) = x^2.
  for (let i = 0; i < 5; i++) {
    const vorige = t;
    t = t.replace(/\((-?[a-z0-9.]+)\)/g, (m, inhoud: string, pos: number) => (haakjesNodig(t.slice(0, pos), inhoud, t.slice(pos + m.length)) ? m : inhoud));
    if (t === vorige) break;
  }
  // Maalteken naast een letter of haakje weglaten: 2*x = 2x.
  return t.replace(/\*(?=[a-z(])/g, '').replace(/(?<=[a-z)])\*/g, '');
}

/** Vergelijkt een getypt antwoord met het verwachte: als tekst (genormaliseerd) of als getal. */
function tekstJuist(antwoord: string, verwacht: string): boolean {
  const doel = normaliseer(verwacht);
  if (doel === '') return false;
  const a = normaliseer(antwoord);
  // "x=7" en "7" tellen allebei als juist.
  const zonderVar = (t: string) => t.replace(/^[a-z]=/, '');
  if (a === doel || zonderVar(a) === zonderVar(doel)) return true;
  return leesGetal(verwacht) !== null && zelfdeSoortGetal(antwoord, verwacht) && getalJuist(antwoord, verwacht);
}

/** De juiste optie, of een optie met precies dezelfde tekst (kan bij variabele vragen: 2+2 en 2·2). */
export function keuzeJuist(v: Vraag, keuze: string): boolean {
  if (keuze === String(v.juisteOptie)) return true;
  const gekozen = /^\d+$/.test(keuze) ? keuzeOpties(v)[Number(keuze)]?.trim() : undefined;
  return !!gekozen && gekozen === keuzeOpties(v)[v.juisteOptie]?.trim();
}

/** Codelijnen vergelijken: inspringing telt, spaties achteraan niet. */
const lijn = (t: string) => t.replace(/\s+$/, '');

export function automatischJuist(v: Vraag, antwoord: string): boolean {
  switch (v.type) {
    case 'meerkeuze':
    case 'waaronwaar':
      return keuzeJuist(v, antwoord);
    case 'getal':
      return getalJuist(antwoord, v.antwoord, v.tolerantie ?? 0);
    case 'invullen': {
      const gaten = gatenVan(v.tekst);
      const ingevuld = lijstUit(antwoord);
      return gaten.length > 0 && gaten.every((alternatieven, i) => alternatieven.some((alt) => tekstJuist(ingevuld[i] ?? '', alt)));
    }
    case 'ordenen': {
      const l = lijstUit(antwoord);
      return l.length === v.opties.length && l.every((x, i) => lijn(x) === lijn(v.opties[i]));
    }
    case 'koppelen': {
      const l = lijstUit(antwoord);
      const paren = v.paren ?? [];
      return l.length === paren.length && paren.every(([, r], i) => l[i] === r);
    }
    default:
      return juisteAntwoorden(v).some((juist) => tekstJuist(antwoord, juist) || (!!v.gelijkwaardig && uitdrukkingGelijk(antwoord, juist) === true));
  }
}

/**
 * Punten voor een juist antwoord. Met snelheidsbonus en timer: van 100 % (meteen) tot 50 %
 * (op het einde van de tijd) van de punten van de vraag.
 */
export function puntenVoor(v: Vraag, juist: boolean, tijdMs: number, timer: number | null, snelheidsbonus: boolean): number {
  if (!juist) return 0;
  if (!snelheidsbonus || !timer) return v.punten;
  const deel = Math.min(Math.max(tijdMs / (timer * 1000), 0), 1);
  return Math.round(v.punten * (1 - deel / 2));
}

/** Beoordelingen voor alle nog niet beoordeelde antwoorden op een vraag. */
export function automatischeBeoordelingen(
  v: Vraag,
  antwoorden: readonly LiveAntwoord[],
  vraagNr: number,
  timer: number | null,
  snelheidsbonus: boolean,
): Beoordeling[] {
  return antwoorden
    .filter((a) => a.vraagNr === vraagNr && a.juist === null)
    .map((a) => {
      const juist = automatischJuist(v, a.antwoord);
      return { id: a.id, juist, punten: puntenVoor(v, juist, a.tijdMs, timer, snelheidsbonus) };
    });
}

/** Naam zoals op het scherm: de bijnaam als die er is, anders de echte naam. */
export function schermNaam(s: Pick<LiveSpeler, 'naam'> & { bijnaam?: string | null }): string {
  return s.bijnaam || s.naam;
}

/** Tussenstand van alle spelers (ook wie nog niets beantwoordde), hoogste eerst. */
export function berekenStand(spelers: readonly LiveSpeler[], antwoorden: readonly LiveAntwoord[]): StandRij[] {
  return spelers
    .map((s) => {
      const eigen = antwoorden.filter((a) => a.spelerId === s.id);
      return { id: s.id, naam: schermNaam(s), punten: eigen.reduce((t, a) => t + a.punten, 0), juist: eigen.filter((a) => a.juist).length };
    })
    .sort((a, b) => b.punten - a.punten || b.juist - a.juist || a.naam.localeCompare(b.naam, 'nl'));
}

/** Plaats van een speler in de stand (1 = eerste); gelijke punten delen dezelfde plaats. */
export function plaatsVan(stand: readonly StandRij[], spelerId: string): number | null {
  const rij = stand.find((r) => r.id === spelerId);
  if (!rij) return null;
  return stand.filter((r) => r.punten > rij.punten).length + 1;
}

export interface TussenstandRij {
  id: string;
  naam: string;
  punten: number;
  /** Punten verdiend met de laatste vraag. */
  erbij: number;
  plaats: number;
  /** Plaatsen gestegen (positief) of gedaald (negatief) sinds de vorige vraag; null bij de eerste vraag. */
  verschil: number | null;
}

/** Tussenstand na vraag nr, met de verdiende punten en wie gestegen of gedaald is. */
export function tussenstand(spelers: readonly LiveSpeler[], antwoorden: readonly LiveAntwoord[], nr: number): TussenstandRij[] {
  const voor = berekenStand(spelers, antwoorden.filter((a) => a.vraagNr < nr));
  const na = berekenStand(spelers, antwoorden.filter((a) => a.vraagNr <= nr));
  return na.map((r) => {
    const oud = voor.find((x) => x.id === r.id);
    const plaats = plaatsVan(na, r.id!)!;
    return {
      id: r.id!,
      naam: r.naam,
      punten: r.punten,
      erbij: r.punten - (oud?.punten ?? 0),
      plaats,
      verschil: nr > 0 && oud ? plaatsVan(voor, r.id!)! - plaats : null,
    };
  });
}

export interface AntwoordGroep {
  /** Genormaliseerde sleutel. */
  sleutel: string;
  /** Zoals de eerste leerling het typte. */
  tekst: string;
  antwoorden: LiveAntwoord[];
  juist: boolean | null;
}

/** Groepeert open antwoorden die (genormaliseerd) gelijk zijn, meest gegeven eerst. */
export function groepeerAntwoorden(antwoorden: readonly LiveAntwoord[]): AntwoordGroep[] {
  const groepen = new Map<string, AntwoordGroep>();
  for (const a of antwoorden) {
    const sleutel = normaliseer(a.antwoord);
    const g = groepen.get(sleutel);
    if (g) g.antwoorden.push(a);
    else groepen.set(sleutel, { sleutel, tekst: a.antwoord, antwoorden: [a], juist: a.juist });
  }
  return [...groepen.values()].sort((a, b) => b.antwoorden.length - a.antwoorden.length);
}

/** Bijnamen per echte naam, om in de lokale resultaten te bewaren. */
export function bijnamenVan(spelers: readonly LiveSpeler[]): Record<string, string> {
  return Object.fromEntries(spelers.filter((s) => s.bijnaam).map((s) => [s.naam, s.bijnaam!]));
}

/**
 * Zet de live antwoorden om naar beurten van de lokale sessie, zodat resultaten en
 * Excel-export werken zoals bij de klassikale spellen. Spelers die niet op de klaslijst
 * staan (vrije naam) worden aan het team toegevoegd.
 */
/** Zijn de beurten hetzelfde? Sneller dan alles als tekst vergelijken (bij een lang spel duizenden beurten). */
export function beurtenGelijk(a: readonly Beurt[], b: readonly Beurt[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x.vraagId !== y.vraagId || x.leerlingId !== y.leerlingId || x.juist !== y.juist || x.punten !== y.punten || x.team !== y.team) return false;
  }
  return true;
}

export function synchroniseer(sessie: Sessie, spelers: readonly LiveSpeler[], antwoorden: readonly LiveAntwoord[], volgorde: readonly string[]): Sessie {
  const team = sessie.teams[0];
  const leerlingen: Leerling[] = [...team.leerlingen];
  // Per speler de leerlingen erachter: via de namen op de server (voornaam of groepje), anders op naam.
  const idsVan = new Map<string, string[]>();
  const bijnamen: Record<string, string> = { ...sessie.live?.bijnamen };
  for (const s of spelers) {
    const ids = sessie.live?.namen?.[s.naam]?.filter((id) => leerlingen.some((l) => l.id === id));
    if (ids?.length) idsVan.set(s.id, ids);
    else {
      let l = leerlingen.find((x) => x.naam === s.naam);
      if (!l) {
        l = { id: s.id, naam: s.naam };
        leerlingen.push(l);
      }
      idsVan.set(s.id, [l.id]);
    }
    if (s.bijnaam) for (const id of idsVan.get(s.id)!) bijnamen[leerlingen.find((l) => l.id === id)!.naam] = s.bijnaam;
  }
  // Bij een groepje krijgt elke leerling van het groepje de beurt.
  const beurten: Beurt[] = antwoorden
    .filter((a) => a.juist !== null && idsVan.has(a.spelerId) && volgorde[a.vraagNr])
    .sort((a, b) => a.vraagNr - b.vraagNr || a.tijdMs - b.tijdMs)
    .flatMap((a) => idsVan.get(a.spelerId)!.map((leerlingId) => ({ vraagId: volgorde[a.vraagNr], team: 0, leerlingId, juist: a.juist!, punten: a.punten, tijd: sessie.gestart })));
  return {
    ...sessie,
    teams: [{ ...team, leerlingen }, ...sessie.teams.slice(1)],
    beurten,
    live: sessie.live && { ...sessie.live, ...(Object.keys(bijnamen).length ? { bijnamen } : {}) },
  };
}

/** Leerlingnamen achter een speler op de server (één naam, of de leden van een groepje). */
export function leerlingenVan(sessie: Sessie, serverNaam: string): string[] {
  const ids = sessie.live?.namen?.[serverNaam];
  const alle = sessie.teams.flatMap((t) => t.leerlingen);
  const namen = ids?.map((id) => alle.find((l) => l.id === id)?.naam).filter((n): n is string => !!n);
  return namen?.length ? namen : [serverNaam];
}
