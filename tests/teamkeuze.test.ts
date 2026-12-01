import { describe, expect, it } from 'vitest';
import { maxPerTeam, verwerkKeuzes, vulAan } from '../src/live/teamkeuze';

describe('teams zelf kiezen', () => {
  it('maximum per team: zo gelijk mogelijk', () => {
    expect(maxPerTeam(24, 4)).toBe(6);
    expect(maxPerTeam(25, 4)).toBe(7);
    expect(maxPerTeam(0, 3)).toBe(1);
  });

  it('keuzes in volgorde; een vol team of ongeldige keuze wordt geweigerd; wie een team heeft, blijft', () => {
    const r = verwerkKeuzes(
      { an: 0 },
      [
        { spelerId: 'bo', team: 0 },
        { spelerId: 'cas', team: 0 },
        { spelerId: 'an', team: 1 },
        { spelerId: 'dirk', team: 5 },
        { spelerId: 'eva', team: 1 },
      ],
      2,
      2,
    );
    expect(r.teamVan).toEqual({ an: 0, bo: 0, eva: 1 });
    expect(r.geweigerd).toEqual(['cas', 'dirk']);
  });

  it('de rest aanvullen: telkens naar het kleinste team', () => {
    const r = vulAan({ an: 0, bo: 0 }, ['an', 'bo', 'cas', 'dirk', 'eva'], 3, () => 0.5);
    expect(r.an).toBe(0);
    const grootte = [0, 1, 2].map((t) => Object.values(r).filter((x) => x === t).length);
    expect(grootte.sort()).toEqual([1, 2, 2]);
  });
});
