import { bomWinnaar } from './bom';
import { bouwRooster, winnaar } from './connectFour';
import { resultatenPerLeerling, teamScores } from './session';
import type { Sessie } from './types';

/** Wie een afgelopen spel won (team of leerling), volgens de regels van dat spel; null bij gelijkspel. */
export function winnaarVan(s: Sessie): string | null {
  // Live spellen met een eigen rangschikking (hoogte, gebied, levens ...).
  const [eerste, tweede] = s.live?.eindstand ?? [];
  if (eerste) {
    const gelijk = tweede && (['punten', 'juist', 'fout', 'tijdMs'] as const).every((k) => (eerste[k] ?? null) === (tweede[k] ?? null));
    return gelijk ? null : eerste.naam;
  }
  if (s.teams.length > 1) {
    const team = (nr: number | null | undefined) => (nr === null || nr === undefined ? null : (s.teams[nr]?.naam ?? null));
    if (s.spelType === 'bom') return team(bomWinnaar(s));
    if (s.spelType === 'vieropeenrij') return team(winnaar(bouwRooster(s.zetten))?.team);
    const scores = teamScores(s);
    const best = Math.max(...scores);
    return scores.filter((x) => x === best).length === 1 ? team(scores.indexOf(best)) : null;
  }
  const [een, twee] = resultatenPerLeerling(s)
    .filter((r) => r.naam !== '(hele team)' && r.beurten > 0)
    .sort((a, b) => b.punten - a.punten || b.juist - a.juist);
  if (!een || (twee && twee.punten === een.punten && twee.juist === een.juist)) return null;
  return een.naam;
}
