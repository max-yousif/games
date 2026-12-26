import type { Klas, Sessie, Vragenset } from './types';

export const KEYS = {
  sets: 'games.v1.sets',
  klassen: 'games.v1.klassen',
  sessies: 'games.v1.sessies',
  voorbeelden: 'games.v1.voorbeelden',
  eigenaar: 'games.v1.eigenaar',
} as const;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  const json = JSON.stringify(value);
  try {
    localStorage.setItem(key, json);
    mislukt.delete(key);
  } catch {
    // Opslag niet beschikbaar of vol: de app werkt verder. Wat hier niet bewaard raakte, mag de cloud
    // bij het volgende openen niet als "gewist" zien: vergeten wat gesynchroniseerd was (dat maakt
    // ook plaats) en nog eens proberen.
    mislukt.add(key);
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('games.v1.cloud.')) localStorage.removeItem(k);
      localStorage.setItem(key, json);
      mislukt.delete(key);
    } catch {
      // nog altijd vol
    }
  }
}

const mislukt = new Set<string>();
/** Raakte er iets niet bewaard in deze browser? Dan ook niet onthouden wat gesynchroniseerd is. */
export const opslagVol = () => mislukt.size > 0;

export const loadSets = () => read<Vragenset[]>(KEYS.sets) ?? [];
export const saveSets = (s: Vragenset[]) => write(KEYS.sets, s);

export const loadKlassen = () => read<Klas[]>(KEYS.klassen) ?? [];
export const saveKlassen = (k: Klas[]) => write(KEYS.klassen, k);

export const loadSessies = () => read<Sessie[]>(KEYS.sessies) ?? [];
export const saveSessies = (s: Sessie[]) => write(KEYS.sessies, s);

/** Id's van voorbeeldsets die al eens toegevoegd werden (ook als ze daarna gewist zijn). */
export const loadVoorbeelden = () => read<string[]>(KEYS.voorbeelden);
export const saveVoorbeelden = (ids: string[]) => write(KEYS.voorbeelden, ids);

/** Het account waarvan de vragensets, klassen en resultaten in deze browser zijn. */
export const loadEigenaar = () => read<string>(KEYS.eigenaar);
export const saveEigenaar = (uid: string) => write(KEYS.eigenaar, uid);

/** Onthouden keuzes op de Spelen-pagina (vraagkeuze, instellingen): horen bij het account. */
export function vergeetKeuzes(): void {
  try {
    localStorage.removeItem('games.v1.vraagkeuze');
    localStorage.removeItem('games.v1.instellingen');
    localStorage.removeItem('games.v1.recent');
    localStorage.removeItem('games.v1.backup');
    localStorage.removeItem('games.v1.backup-later');
  } catch {
    // geen opslag
  }
}
