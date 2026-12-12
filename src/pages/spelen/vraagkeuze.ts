/** Welke vragen uit staan, onthouden per vragenset en klas (in deze browser). */
const VRAAGKEUZE = 'games.v1.vraagkeuze';

export function leesVraagKeuze(setId: string, klasId: string): Set<string> {
  try {
    const alles = JSON.parse(localStorage.getItem(VRAAGKEUZE) ?? '{}') as Record<string, string[]>;
    return new Set(alles[`${setId}:${klasId}`] ?? []);
  } catch {
    return new Set();
  }
}

export function bewaarVraagKeuze(setId: string, klasId: string, uit: Set<string>) {
  try {
    const alles = JSON.parse(localStorage.getItem(VRAAGKEUZE) ?? '{}') as Record<string, string[]>;
    if (uit.size) alles[`${setId}:${klasId}`] = [...uit];
    else delete alles[`${setId}:${klasId}`];
    localStorage.setItem(VRAAGKEUZE, JSON.stringify(alles));
  } catch {
    // Niet kunnen bewaren is geen probleem.
  }
}
