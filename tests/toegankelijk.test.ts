import { describe, expect, it } from 'vitest';
import { AANTAL_PATRONEN, inPatroon, isDonker, patroonVan, TEAM_SYMBOLEN, TEGEL, teamSymbool } from '../src/lib/toegankelijk';
import { KLEUREN } from '../src/live/territorium';
import { TOUW_TEAMS } from '../src/live/touwtrek';

describe('teamsymbolen', () => {
  it('elk team een ander symbool', () => {
    expect(new Set(TOUW_TEAMS.map((_, i) => teamSymbool(i))).size).toBe(TOUW_TEAMS.length);
    expect(TEAM_SYMBOLEN.length).toBeGreaterThanOrEqual(TOUW_TEAMS.length);
  });
  it('blijft binnen de lijst', () => {
    expect(teamSymbool(TEAM_SYMBOLEN.length)).toBe(teamSymbool(0));
    expect(teamSymbool(-1)).toBe(TEAM_SYMBOLEN.at(-1));
  });
});

describe('patronen', () => {
  const pixels = (p: number) => {
    const uit: boolean[] = [];
    for (let y = 0; y < TEGEL; y++) for (let x = 0; x < TEGEL; x++) uit.push(inPatroon(p, x, y));
    return uit.join();
  };
  it('alle patronen zijn verschillend, 0 is effen', () => {
    const alle = Array.from({ length: AANTAL_PATRONEN }, (_, p) => pixels(p));
    expect(new Set(alle).size).toBe(AANTAL_PATRONEN);
    expect(alle[0]).not.toContain('true');
  });
  it('patronen sluiten naadloos aan (tegel herhaalt)', () => {
    for (let p = 0; p < AANTAL_PATRONEN; p++)
      for (let y = 0; y < TEGEL; y++) for (let x = 0; x < TEGEL; x++) expect(inPatroon(p, x, y)).toBe(inPatroon(p, x + TEGEL, y + TEGEL));
  });
  it('opeenvolgende kleuren hebben een ander patroon', () => {
    for (let k = 1; k < KLEUREN.length; k++) expect(patroonVan(k)).not.toBe(patroonVan(k - 1));
  });
  it('herkent donkere en lichte kleuren', () => {
    expect(isDonker('#000075')).toBe(true);
    expect(isDonker('#800000')).toBe(true);
    expect(isDonker('#fffac8')).toBe(false);
    expect(isDonker('#ffe119')).toBe(false);
  });
});
