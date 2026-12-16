/*
 * Afstandsbediening: de gsm van de leerkracht (aangemeld met hetzelfde account) bedient het bord.
 * Het bord beschrijft wat je kan bedienen (knoppen, lijsten); de gsm toont dat en stuurt bij een
 * klik de id van de knop terug. Zo werkt één gsm-scherm voor alle spellen.
 */

export interface AfstandKnop {
  id: string;
  tekst: string;
  soort?: 'primair' | 'gevaar';
  /** Eerst bevestigen op de gsm (bv. beëindigen). */
  bevestig?: string;
}

export interface AfstandRij {
  id: string;
  tekst: string;
  knoppen: AfstandKnop[];
}

/** Wat één deel van het bord (het spel, de wachtzaal …) bijdraagt. */
export interface AfstandDeel {
  kop?: string;
  info?: string[];
  /** Klok op de gsm: aftellen tot (of optellen vanaf) dit tijdstip (ms sinds 1970). */
  tot?: number | null;
  vanaf?: number | null;
  knoppen?: AfstandKnop[];
  /** Titel boven de rijen (bv. "Afwijkende antwoorden"). */
  rijenTitel?: string;
  rijen?: AfstandRij[];
}

export interface AfstandToestand extends AfstandDeel {
  spel: string;
  titel: string;
  code: string;
  /** null = pauzeren kan hier niet (bv. na het einde). */
  pauze: boolean | null;
}

export interface Opdracht {
  knop: string;
}

/** De ingebouwde knoppen voor de pauze. */
export const PAUZE = 'pauze';
export const VERDER = 'verder';

/** Alle delen samen (in volgorde); info, knoppen en rijen achter elkaar. */
export function voegSamen(basis: Omit<AfstandToestand, keyof AfstandDeel>, delen: AfstandDeel[]): AfstandToestand {
  const t: AfstandToestand = { ...basis, info: [], knoppen: [], rijen: [] };
  for (const d of delen) {
    if (d.kop !== undefined) t.kop = d.kop;
    if (d.tot !== undefined) t.tot = d.tot;
    if (d.vanaf !== undefined) t.vanaf = d.vanaf;
    if (d.rijenTitel !== undefined) t.rijenTitel = d.rijenTitel;
    t.info!.push(...(d.info ?? []));
    t.knoppen!.push(...(d.knoppen ?? []));
    t.rijen!.push(...(d.rijen ?? []));
  }
  return t;
}

/** Bestaat deze knop nu op het bord? Enkel dan wordt een opdracht uitgevoerd. */
export function heeftKnop(t: AfstandToestand, id: string): boolean {
  if (id === PAUZE) return t.pauze === false;
  if (id === VERDER) return t.pauze === true;
  return (t.knoppen ?? []).some((k) => k.id === id) || (t.rijen ?? []).some((r) => r.knoppen.some((k) => k.id === id));
}

const tekst = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');

function knop(x: unknown): AfstandKnop | null {
  if (!x || typeof x !== 'object') return null;
  const k = x as Record<string, unknown>;
  if (typeof k.id !== 'string' || !k.id) return null;
  return {
    id: k.id.slice(0, 80),
    tekst: tekst(k.tekst, 80),
    ...(k.soort === 'primair' || k.soort === 'gevaar' ? { soort: k.soort } : {}),
    ...(typeof k.bevestig === 'string' ? { bevestig: k.bevestig.slice(0, 200) } : {}),
  };
}

const knoppen = (x: unknown) => (Array.isArray(x) ? x.map(knop).filter((k): k is AfstandKnop => k !== null).slice(0, 12) : []);
const getal = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** Wat de gsm van de server krijgt, nagekeken (de opslag kan oud of beschadigd zijn). */
export function leesToestand(x: unknown): AfstandToestand | null {
  if (!x || typeof x !== 'object') return null;
  const t = x as Record<string, unknown>;
  if (typeof t.spel !== 'string') return null;
  return {
    spel: t.spel,
    titel: tekst(t.titel, 200),
    code: tekst(t.code, 20),
    pauze: typeof t.pauze === 'boolean' ? t.pauze : null,
    kop: tekst(t.kop, 200) || undefined,
    info: Array.isArray(t.info) ? t.info.map((i) => tekst(i, 200)).filter(Boolean).slice(0, 10) : [],
    tot: getal(t.tot),
    vanaf: getal(t.vanaf),
    knoppen: knoppen(t.knoppen),
    rijenTitel: tekst(t.rijenTitel, 100) || undefined,
    rijen: Array.isArray(t.rijen)
      ? t.rijen
          .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && typeof (r as Record<string, unknown>).id === 'string')
          .map((r) => ({ id: String(r.id).slice(0, 80), tekst: tekst(r.tekst, 300), knoppen: knoppen(r.knoppen) }))
          .slice(0, 30)
      : [],
  };
}

export function leesOpdracht(x: unknown): Opdracht | null {
  return x && typeof x === 'object' && typeof (x as Opdracht).knop === 'string' && (x as Opdracht).knop.length <= 80 ? { knop: (x as Opdracht).knop } : null;
}

/** Een korte, vaste sleutel voor een lange tekst (bv. een antwoord in de id van een knop). */
export function kort(tekst: string): string {
  let h = 2166136261;
  for (let i = 0; i < tekst.length; i++) h = Math.imul(h ^ tekst.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Tekst voor op de gsm: zonder opmaaktekens, ingekort. */
export function platteTekst(tekst: string, max = 120): string {
  const t = tekst.replace(/\$|`|\*\*|\[\[|\]\]/g, '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Een tijdstip (zoals de server het geeft) zoveel ms later: na een pauze schuift de klok op. */
export const later = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString();

/** Hoeveel ms de start van de klok opschoof (0 als een van beide ontbreekt). */
export const verschil = (van: string | null | undefined, naar: string | null | undefined) => (van && naar ? Date.parse(naar) - Date.parse(van) : 0);
