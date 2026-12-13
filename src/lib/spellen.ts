import type { SpelType } from './types';

/**
 * Wat bij elk spel hoort, op één plaats. De instellingen en uitleg per spel staan in
 * src/pages/spelen/<Spel>.tsx; die nemen naam en icoon hiervan over.
 */
export interface SpelInfo {
  naam: string;
  icoon: string;
  /** Op het bord (de leerkracht kiest of de leerlingen antwoorden op hun laptop) of live op elke laptop. */
  soort: 'bord' | 'live';
  /** Elke leerling werkt in eigen tempo (de vragen staan op elke laptop). */
  eigenTempo?: true;
  /** Kan alleen of in teams van 2 of 3 (gedeelde voortgang). */
  inTeams?: true;
  /** Een raadsel oplossen in plaats van zoveel mogelijk vragen (onderaan bij stap 1). */
  raadsel?: true;
}

// In de volgorde van stap 1.
export const SPEL_INFO: Record<SpelType, SpelInfo> = {
  quizbord: { naam: 'Quizbord', icoon: '🟦', soort: 'bord' },
  vieropeenrij: { naam: 'Vier op een rij', icoon: '🔴', soort: 'bord' },
  bom: { naam: 'Bom doorgeven', icoon: '💣', soort: 'bord' },
  live: { naam: 'Live quiz', icoon: '💻', soort: 'live' },
  overblijver: { naam: 'Last man standing', icoon: '❤️', soort: 'live' },
  kwadratentoren: { naam: 'Kwadratentoren', icoon: '🟧', soort: 'live', eigenTempo: true },
  escape: { naam: 'Escape room', icoon: '🗝️', soort: 'live', eigenTempo: true, inTeams: true, raadsel: true },
  codekraker: { naam: 'Codekraker', icoon: '🔐', soort: 'live', eigenTempo: true },
  challenger: { naam: 'Challenger', icoon: '⚔️', soort: 'live' },
  touwtrek: { naam: 'Touwtrekken', icoon: '🪢', soort: 'live' },
  territorium: { naam: 'Territorium', icoon: '🖌️', soort: 'live', eigenTempo: true },
  puzzel: { naam: 'Puzzel', icoon: '🧩', soort: 'live', eigenTempo: true },
  grafiekjacht: { naam: 'Graph Sniper', icoon: '🎯', soort: 'live', eigenTempo: true },
  codewedstrijd: { naam: 'Codewedstrijd', icoon: '🐍', soort: 'live', eigenTempo: true },
  cluedo: { naam: 'Murder Mystery', icoon: '🔎', soort: 'live', eigenTempo: true, inTeams: true, raadsel: true },
  whodunit: { naam: 'Whodunit', icoon: '🕵️', soort: 'live', eigenTempo: true, inTeams: true, raadsel: true },
};

const ALLE = Object.keys(SPEL_INFO) as SpelType[];
const met = (f: (s: SpelInfo) => boolean | undefined) => ALLE.filter((t) => f(SPEL_INFO[t]));

export const SPEL_NAMEN = Object.fromEntries(ALLE.map((t) => [t, SPEL_INFO[t].naam])) as Record<SpelType, string>;
/** Op het bord; de leerlingen kunnen ook in teams op hun laptop antwoorden. */
export const BORD_SPELLEN: readonly SpelType[] = met((s) => s.soort === 'bord');
/** Elke leerling op de eigen laptop (één "team" met de hele klas). */
export const LIVE_SPELLEN: readonly SpelType[] = met((s) => s.soort === 'live');
export const EIGEN_TEMPO: readonly SpelType[] = met((s) => s.eigenTempo);
export const KAN_IN_TEAMS: readonly SpelType[] = met((s) => s.inTeams);
export const RAADSEL_SPELLEN: readonly SpelType[] = met((s) => s.raadsel);
