/**
 * Leerlingen kiezen zelf een team (op hun laptop), tot het volzet is. De leerkracht kan de rest
 * willekeurig aanvullen. Gebruikt door de teamspellen op de laptops (quizbord, vier op een rij, bom)
 * en touwtrekken.
 */

/** Hoeveel er maximaal in een team mogen: zo gelijk mogelijk verdeeld over de aanwezigen. */
export const maxPerTeam = (aanwezig: number, aantalTeams: number) => Math.max(1, Math.ceil(aanwezig / Math.max(1, aantalTeams)));

/**
 * Verwerkt keuzes in de volgorde waarin ze binnenkwamen. Wie al een team heeft, blijft daar; een vol
 * team of een ongeldige keuze wordt geweigerd (de leerling kiest opnieuw).
 */
export function verwerkKeuzes(
  teamVan: Record<string, number>,
  keuzes: readonly { spelerId: string; team: number }[],
  aantalTeams: number,
  max: number,
): { teamVan: Record<string, number>; geweigerd: string[] } {
  const uit = { ...teamVan };
  const geweigerd: string[] = [];
  const grootte = Array.from({ length: aantalTeams }, (_, i) => Object.values(uit).filter((t) => t === i).length);
  for (const k of keuzes) {
    if (k.spelerId in uit) continue;
    if (!Number.isInteger(k.team) || k.team < 0 || k.team >= aantalTeams || grootte[k.team] >= max) {
      geweigerd.push(k.spelerId);
      continue;
    }
    uit[k.spelerId] = k.team;
    grootte[k.team]++;
  }
  return { teamVan: uit, geweigerd };
}

/** Wie nog geen team heeft, gaat (in willekeurige volgorde) naar het kleinste team. */
export function vulAan(teamVan: Record<string, number>, spelerIds: readonly string[], aantalTeams: number, rand: () => number = Math.random): Record<string, number> {
  const uit = { ...teamVan };
  const grootte = Array.from({ length: aantalTeams }, (_, i) => Object.values(uit).filter((t) => t === i).length);
  const zonder = spelerIds.filter((id) => !(id in uit));
  for (let i = zonder.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [zonder[i], zonder[j]] = [zonder[j], zonder[i]];
  }
  for (const id of zonder) {
    const min = Math.min(...grootte);
    const team = grootte.indexOf(min);
    uit[id] = team;
    grootte[team]++;
  }
  return uit;
}

/** Wat de laptops tijdens het kiezen zien: per team de leden, en hoeveel er mogen. */
export interface TeamKeuze {
  max: number;
  leden: { id: string; naam: string }[][];
}
