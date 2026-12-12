import type { Figuur, Variabele } from './types';

/**
 * Variabele vragen: {{a}}, {{2*a}} of {{a^2+1}} in de tekst, de antwoorden en de grafiek. Elke
 * leerling krijgt andere getallen, afgeleid van een "zaad" (bv. speler en vraagnummer): de laptop
 * van de leerling en het bord rekenen zo dezelfde getallen uit, zonder iets extra te versturen.
 * {{+a}} schrijft het teken altijd (x{{+a}} wordt x+3 of x-3).
 */

/** Letters die als variabele kunnen: niet x (de veranderlijke van een functie) en niet e (het getal e). */
export const VARIABELE_LETTERS = ['a', 'b', 'c', 'd', 'k', 'm', 'n', 'p', 'q', 'r', 's', 't'] as const;

const SJABLOON = /\{\{([^{}]*)\}\}/;

export const heeftVariabelen = (v: { variabelen?: readonly Variabele[] }): boolean => !!v.variabelen?.length;

/** Het zaad voor de getallen van een vraag: bv. de speler (of het team) en het vraagnummer. */
export const zaadVan = (sleutel: string, nr: number | string) => `${sleutel}:${nr}`;

/** FNV-1a: een getal uit een tekst. */
function hash(t: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32: willekeurige getallen in [0, 1), altijd dezelfde reeks voor hetzelfde zaad. */
function reeks(zaad: number): () => number {
  let a = zaad;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rond = (x: number) => Math.round(x * 1e6) / 1e6;

/** De mogelijke waarden van een variabele (hoogstens 1000). */
export function waardenVan(v: Variabele): number[] {
  const stap = v.stap && v.stap > 0 ? v.stap : 1;
  const lo = Math.min(v.van, v.tot);
  const hi = Math.max(v.van, v.tot);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0];
  const n = Math.min(1000, Math.floor((hi - lo) / stap + 1e-9) + 1);
  const alle = Array.from({ length: n }, (_, i) => rond(lo + i * stap));
  const zonderNul = v.nietNul ? alle.filter((x) => x !== 0) : alle;
  return zonderNul.length ? zonderNul : alle;
}

/** De getallen voor dit zaad. */
export function getallenVoor(variabelen: readonly Variabele[], zaad: string): Record<string, number> {
  const r = reeks(hash(zaad));
  const uit: Record<string, number> = {};
  for (const v of variabelen) {
    const w = waardenVan(v);
    uit[v.naam] = w[Math.floor(r() * w.length)];
  }
  return uit;
}

// ---------- Uitrekenen ----------

const FUNCTIES: Record<string, (x: number) => number> = { sqrt: Math.sqrt, wortel: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil };

/** Een uitdrukking met de getallen uitrekenen (+ − * / ^, haakjes, 2a, sqrt, abs, round); null als het niet lukt. */
export function reken(uitdrukking: string, getallen: Readonly<Record<string, number>>): number | null {
  const t = uitdrukking.replace(/\s+/g, '').replace(/,/g, '.').replace(/[·×]/g, '*').replace(/[−–]/g, '-').replace(/:/g, '/');
  let i = 0;
  const kijk = () => t[i];
  const getal = (): number | null => {
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(t.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  // atoom: getal, naam, functie(…) of (…)
  const atoom = (): number | null => {
    const c = kijk();
    if (c === undefined) return null;
    if (c === '(') {
      i++;
      const w = som();
      if (kijk() !== ')') return null;
      i++;
      return w;
    }
    if (/[\d.]/.test(c)) return getal();
    const m = /^[a-z]+/i.exec(t.slice(i));
    if (!m) return null;
    const naam = m[0];
    if (FUNCTIES[naam] && t[i + naam.length] === '(') {
      i += naam.length;
      const w = atoom();
      return w === null ? null : FUNCTIES[naam](w);
    }
    // Eén letter is een variabele; "ab" is a·b.
    i++;
    return naam[0] in getallen ? getallen[naam[0]] : null;
  };
  const macht = (): number | null => {
    const a = atoom();
    if (a === null) return null;
    if (kijk() === '^') {
      i++;
      const b = teken();
      return b === null ? null : a ** b;
    }
    return a;
  };
  const teken = (): number | null => {
    if (kijk() === '-') {
      i++;
      const w = teken();
      return w === null ? null : -w;
    }
    if (kijk() === '+') {
      i++;
      return teken();
    }
    return macht();
  };
  const product = (): number | null => {
    let w = teken();
    for (;;) {
      if (w === null) return null;
      const c = kijk();
      if (c === '*' || c === '/') {
        i++;
        const b = teken();
        if (b === null) return null;
        w = c === '*' ? w * b : w / b;
      } else if (c !== undefined && /[a-z(\d.]/i.test(c)) {
        // Zonder maalteken: 2a, 3(a+1), ab.
        const b = macht();
        if (b === null) return null;
        w *= b;
      } else return w;
    }
  };
  const som = (): number | null => {
    let w = product();
    while (w !== null && (kijk() === '+' || kijk() === '-')) {
      const c = t[i++];
      const b = product();
      if (b === null) return null;
      w = c === '+' ? w + b : w - b;
    }
    return w;
  };
  const w = som();
  return w !== null && i === t.length && Number.isFinite(w) ? rond(w) : null;
}

// ---------- Invullen ----------

type Modus = 'tekst' | 'formule' | 'code';

/**
 * Vervangt elke {{…}} in een tekst; `f` krijgt de uitdrukking en waar ze staat: in gewone tekst, in
 * een formule ($…$) of in code (`…`). Zo krijgt 2,5 in een formule 2{,}5 en in code 2.5.
 */
function vervang(tekst: string, f: (uitdrukking: string, modus: Modus) => string): string {
  if (!tekst.includes('{{')) return tekst;
  let uit = '';
  let modus: Modus = 'tekst';
  let i = 0;
  while (i < tekst.length) {
    if (tekst.startsWith('{{', i)) {
      const m = SJABLOON.exec(tekst.slice(i));
      if (m && m.index === 0) {
        uit += f(m[1], modus);
        i += m[0].length;
        continue;
      }
    }
    // Een gewoon dollarteken (\$) begint geen formule.
    const blok = tekst.startsWith('\\$', i) ? '\\$' : tekst.startsWith('```', i) ? '```' : tekst.startsWith('$$', i) ? '$$' : tekst[i];
    if (modus !== 'formule' && (blok === '```' || blok === '`')) modus = modus === 'code' ? 'tekst' : 'code';
    else if (modus !== 'code' && (blok === '$$' || blok === '$')) modus = modus === 'formule' ? 'tekst' : 'formule';
    uit += blok;
    i += blok.length;
  }
  return uit;
}

function opmaak(x: number, modus: Modus, metTeken: boolean): string {
  let s = String(rond(x));
  if (s.includes('e')) s = x.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  if (modus !== 'code') s = s.replace('.', modus === 'formule' ? '{,}' : ',');
  return metTeken && x >= 0 ? `+${s}` : s;
}

/** De getallen invullen in een tekst. Een uitdrukking die niet klopt, wordt "?". */
export function vulIn(tekst: string, getallen: Readonly<Record<string, number>>): string {
  return vervang(tekst, (u, modus) => {
    const metTeken = u.trim().startsWith('+');
    const w = reken(metTeken ? u.trim().slice(1) : u, getallen);
    return w === null ? '?' : opmaak(w, modus, metTeken);
  });
}

/**
 * Een sjabloon leesbaar zonder getallen (in lijsten en resultaten): {{a}} wordt a, {{2*a}} wordt 2a.
 */
export function sjabloonTekst(tekst: string): string {
  return vervang(tekst, (u, modus) => {
    const t = u.trim();
    if (modus === 'code') return `{{${u}}}`;
    return t.replace(/(\d)\s*\*\s*([a-z(])/gi, '$1$2').replace(/\*/g, modus === 'formule' ? '\\cdot ' : '·');
  });
}

/** Uitdrukkingen in een tekst met een letter die geen variabele is (voor de editor). */
export function onbekendeLetters(tekst: string, namen: readonly string[]): string[] {
  const uit = new Set<string>();
  vervang(tekst, (u) => {
    const zonderFuncties = u.replace(new RegExp(`\\b(${Object.keys(FUNCTIES).join('|')})(?=\\()`, 'g'), '');
    for (const l of zonderFuncties.match(/[a-z]/gi) ?? []) if (!namen.includes(l)) uit.add(l);
    return '';
  });
  return [...uit];
}

type Sjabloon = {
  tekst: string;
  opties: string[];
  variabelen?: Variabele[];
  figuur?: Figuur;
  antwoord?: string;
  alternatieven?: string[];
  uitleg?: string;
  paren?: [string, string][];
  links?: string[];
  rechts?: string[];
};

/**
 * De vraag met de getallen voor dit zaad ingevuld (zonder variabelen). Een vraag zonder variabelen
 * blijft dezelfde.
 */
export function metGetallen<T extends Sjabloon>(v: T, zaad: string): T {
  if (!v.variabelen?.length) return v;
  const g = getallenVoor(v.variabelen, zaad);
  const f = (t: string) => vulIn(t, g);
  const { variabelen: _, ...rest } = v;
  const uit: Sjabloon = { ...rest, tekst: f(v.tekst), opties: v.opties.map(f) };
  if (v.antwoord !== undefined) uit.antwoord = f(v.antwoord);
  if (v.alternatieven) uit.alternatieven = v.alternatieven.map(f);
  if (v.uitleg !== undefined) uit.uitleg = f(v.uitleg);
  if (v.paren) uit.paren = v.paren.map(([l, r]) => [f(l), f(r)]);
  if (v.links) uit.links = v.links.map(f);
  if (v.rechts) uit.rechts = v.rechts.map(f);
  if (v.figuur?.grafiek) uit.figuur = { ...v.figuur, grafiek: { ...v.figuur.grafiek, functies: v.figuur.grafiek.functies.map(f) } };
  return uit as T;
}

/** Alle teksten van een vraag waarin {{…}} kan staan. */
export function sjabloonTeksten(v: Sjabloon): string[] {
  return [v.tekst, ...v.opties, v.antwoord ?? '', ...(v.alternatieven ?? []), v.uitleg ?? '', ...(v.paren ?? []).flat(), ...(v.figuur?.grafiek?.functies ?? [])];
}

/** De letters in de sjablonen van een vraag die geen variabele zijn. */
export const onbekendeVariabelen = (v: Sjabloon): string[] => [...new Set(sjabloonTeksten(v).flatMap((t) => onbekendeLetters(t, (v.variabelen ?? []).map((x) => x.naam))))];

/** De tekst van een vraag om te tonen zonder getallen (bv. in een lijst of de resultaten). */
export const leesbareTekst = (v: { tekst: string; variabelen?: readonly Variabele[] }) => (v.variabelen?.length ? sjabloonTekst(v.tekst) : v.tekst);

/** Zoals metGetallen, maar laat undefined door (een vraag die niet bestaat). */
export const vraagMetGetallen = <T extends Sjabloon>(v: T | undefined, zaad: string): T | undefined => (v ? metGetallen(v, zaad) : v);
