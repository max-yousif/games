import { leesOpgaveAntwoord } from './cluedo';
import { leesEscapeActie } from './escape';
import { KEUZE_NR, TOUW_TEAMS } from './touwtrek';
import type { TeamKeuze } from './teamkeuze';
import type { LiveAntwoord, LiveSpeler } from './types';

/**
 * Escape room, whodunit en Murder Mystery in teams: elk op de eigen laptop, met gedeelde voortgang.
 * Het bord rekent met het team als één speler (id team-0, team-1 ...): alle antwoorden van de leden
 * tellen voor het team. Elk lid krijgt de gedeelde voortgang via het kanaal van het team.
 */

/** Instellingen (op de server, bij de sessie). */
export interface TeamspelInstellingen {
  versie: 1;
  groep: number;
  zelfKiezen: boolean;
  /** De publieke sleutel van het bord: enkel ondertekende voortgang wordt aanvaard (zie handtekening.ts). */
  sleutel?: JsonWebKey;
}

/** Voor alle laptops (in de oplossing): de fase, wie in welk team zit, en tijdens het kiezen de keuze. */
export interface TeamspelLive {
  fase: 'keuze' | 'spel';
  aantal: number;
  teamVan: Record<string, number>;
  keuze?: TeamKeuze;
}

/**
 * De teamkeuze: elke poging een eigen nummer (bovenaan), zodat een geweigerde keuze (team volzet)
 * niet op de straftijd moet wachten.
 */
export const KEUZE_POGINGEN = 20;
export const isKeuzeNr = (nr: number) => nr > KEUZE_NR - KEUZE_POGINGEN && nr <= KEUZE_NR;
/** Het nummer voor de volgende keuze van een leerling (na zijn eerdere keuzes). */
export const volgendeKeuzeNr = (eigen: readonly LiveAntwoord[]) => KEUZE_NR - Math.min(KEUZE_POGINGEN - 1, eigen.filter((a) => isKeuzeNr(a.vraagNr)).length);

export const teamId = (team: number) => `team-${team}`;
export const teamNaam = (team: number) => TOUW_TEAMS[team % TOUW_TEAMS.length].naam;
export const teamKleur = (team: number) => TOUW_TEAMS[team % TOUW_TEAMS.length].kleur;

/** De teams als spelers voor het bord: naam met de leden, verbonden zodra één lid verbonden is. */
export function teamSpelers(aantal: number, spelers: readonly LiveSpeler[], teamVan: Record<string, number>): LiveSpeler[] {
  return Array.from({ length: aantal }, (_, i) => {
    const leden = spelers.filter((s) => teamVan[s.id] === i);
    return {
      id: teamId(i),
      naam: `${teamNaam(i)}${leden.length ? ` (${leden.map((s) => s.bijnaam ?? s.naam).join(', ')})` : ''}`,
      bijnaam: null,
      verbonden: leden.some((s) => s.verbonden),
    };
  });
}

/** De antwoorden van de leden als antwoorden van hun team (zonder de teamkeuze en wie geen team heeft). */
export function naarTeam(antwoorden: readonly LiveAntwoord[], teamVan: Record<string, number>): LiveAntwoord[] {
  return antwoorden.flatMap((a) => (isKeuzeNr(a.vraagNr) || teamVan[a.spelerId] === undefined ? [] : [{ ...a, spelerId: teamId(teamVan[a.spelerId]) }]));
}

/**
 * Wat een team moet weten om de gedeelde voortgang te tonen: de nagekeken antwoorden, maar per slot
 * of opgave enkel de laatste juiste, en van de foute enkel de laatste (voor de straftijd). Zo blijft
 * het bericht klein.
 */
export function samenvatting(teamAntwoorden: readonly LiveAntwoord[]): LiveAntwoord[] {
  const nagekeken = teamAntwoorden.filter((a) => a.juist !== null).sort((a, b) => a.tijdMs - b.tijdMs);
  const sleutel = (a: LiveAntwoord) => {
    const e = leesEscapeActie(a.antwoord);
    if (e?.soort === 'slot') return `slot:${e.slot}`;
    const o = leesOpgaveAntwoord(a.antwoord);
    if (o) return `opgave:${o.nr}`;
    return a.id;
  };
  const juist = new Map<string, LiveAntwoord>();
  for (const a of nagekeken) if (a.juist) juist.set(sleutel(a), a);
  const laatsteFout = nagekeken.filter((a) => a.juist === false).at(-1);
  return [...juist.values(), ...(laatsteFout ? [laatsteFout] : [])].sort((a, b) => a.tijdMs - b.tijdMs);
}

/** Op de laptop: de gedeelde voortgang plus de eigen antwoorden, allemaal als antwoorden van het team. */
export function samenvoegen(team: readonly LiveAntwoord[], eigen: readonly LiveAntwoord[], id: string): LiveAntwoord[] {
  const uit = new Map<string, LiveAntwoord>();
  for (const a of team) uit.set(a.id, { ...a, spelerId: id });
  for (const a of eigen) if (!isKeuzeNr(a.vraagNr)) uit.set(a.id, { ...a, spelerId: id });
  return [...uit.values()];
}

/** Voor de resultaten: de antwoorden van een team voor elk lid van dat team. */
export function voorLeden(teamAntwoorden: readonly LiveAntwoord[], teamVan: Record<string, number>): LiveAntwoord[] {
  const leden = new Map<string, string[]>();
  for (const [speler, team] of Object.entries(teamVan)) leden.set(teamId(team), [...(leden.get(teamId(team)) ?? []), speler]);
  return teamAntwoorden.flatMap((a) => (leden.get(a.spelerId) ?? []).map((s) => ({ ...a, id: `${a.id}:${s}`, spelerId: s })));
}
