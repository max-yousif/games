import type { Figuur, GrafiekFiguur } from './types';
import { functieVan } from './wiskunde';

/** Standaard zichtbaar deel van het assenstelsel (zoals bij Grafiekjacht). */
export const STANDAARD_VENSTER = { xMin: -8, xMax: 8, yMin: -6, yMax: 6 } as const;
export type Venster = { xMin: number; xMax: number; yMin: number; yMax: number };

/** De namen en kleuren van de functies op een grafiek. */
export const FUNCTIE_NAMEN = ['f', 'g', 'h'] as const;
export const FUNCTIE_KLEUREN = ['#2563eb', '#dc2626', '#16a34a'] as const;

/** Heeft de vraag iets om te tonen? */
export const heeftFiguur = (f: Figuur | undefined | null): f is Figuur => !!f && (!!f.afbeelding || !!f.grafiek?.functies.some((x) => x.trim()));

/** Het venster van een grafiek, of het standaardvenster als het ongeldig is. */
export function vensterVan(g: GrafiekFiguur): Venster {
  const v = g.venster;
  const geldig = v && [v.xMin, v.xMax, v.yMin, v.yMax].every(Number.isFinite) && v.xMax > v.xMin && v.yMax > v.yMin;
  return geldig ? v : STANDAARD_VENSTER;
}

/** Een afbeelding uit de vraag zelf of, bij een verwijzing "#n", uit de afbeeldingen van het live spel. */
export function afbeeldingVan(f: Figuur | undefined, afbeeldingen?: readonly (string | null)[] | null): string | null {
  const a = f?.afbeelding;
  if (!a) return null;
  if (!a.startsWith('#')) return a;
  return afbeeldingen?.[Number(a.slice(1))] ?? null;
}

/**
 * De figuur van een vraag voor de laptops in een spel waarbij de vraag bij elke wijziging opnieuw
 * meegaat (quiz, Challenger, quizbord): de afbeelding als verwijzing naar de lijst die één keer
 * verstuurd wordt.
 */
export function figuurMetVerwijzing(f: Figuur | undefined, nr: number): Figuur | undefined {
  if (!heeftFiguur(f)) return undefined;
  return f.afbeelding ? { ...f, afbeelding: `#${nr}` } : f;
}

/** De afbeeldingen van de vragen, in dezelfde volgorde (null zonder afbeelding). */
export const afbeeldingenVan = (vragen: readonly { figuur?: Figuur }[]): (string | null)[] => vragen.map((v) => v.figuur?.afbeelding ?? null);

/** Stap tussen de rasterlijnen: 1 bij een klein venster, anders 2, 5 of 10. */
export function rasterStap(breedte: number): number {
  if (breedte <= 24) return 1;
  if (breedte <= 48) return 2;
  if (breedte <= 120) return 5;
  return 10;
}

/** Een SVG-pad voor een functie in het venster (eenheden: px per eenheid `s`); onderbroken bij een sprong. */
export function functiePad(f: (x: number) => number, v: Venster, s: number): string {
  const n = 800;
  const hoogte = v.yMax - v.yMin;
  let d = '';
  let vorige: number | null = null;
  for (let i = 0; i <= n; i++) {
    const x = v.xMin + ((v.xMax - v.xMin) * i) / n;
    const y = f(x);
    if (!Number.isFinite(y)) {
      vorige = null;
      continue;
    }
    const sprong = vorige !== null && Math.abs(y - vorige) > hoogte;
    // Ver buiten beeld afknippen, zodat de lijn er netjes uit loopt.
    const yy = Math.max(v.yMin - hoogte, Math.min(v.yMax + hoogte, y));
    d += `${vorige === null || sprong ? 'M' : 'L'}${((x - v.xMin) * s).toFixed(1)} ${((v.yMax - yy) * s).toFixed(1)}`;
    vorige = y;
  }
  return d;
}

/** De paden van de functies (een voorschrift dat niet te lezen is, geeft null). */
export function grafiekPaden(g: GrafiekFiguur, s: number): (string | null)[] {
  const v = vensterVan(g);
  return g.functies.map((t) => {
    if (!t.trim()) return null;
    const f = functieVan(t);
    return f ? functiePad(f, v, s) : null;
  });
}
