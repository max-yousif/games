import { describe, expect, it } from 'vitest';
import type { Vraag } from '../src/lib/types';
import { vraagIndex } from '../src/live/codekraker';
import type { LiveAntwoord } from '../src/live/types';
import { DREMPEL, KRACHT, leesBeloning, positie, rustIn, schema, teamStand, touwBeoordelingen, winnaarVan } from '../src/live/touwtrek';

const vraag = (id: string, antwoord: string): Vraag => ({ id, categorie: '', punten: 100, type: 'open', tekst: id, antwoord, opties: [], juisteOptie: 0, uitleg: '' });
const vragen = [vraag('v1', '4'), vraag('v2', '4'), vraag('v3', '4')];
let teller = 0;
const antw = (spelerId: string, juist: boolean, extra: Partial<LiveAntwoord> = {}): LiveAntwoord => ({
  id: `a${teller++}`,
  spelerId,
  vraagNr: 0,
  antwoord: juist ? '4' : '5',
  tijdMs: teller,
  juist: null,
  punten: 0,
  poging: 1,
  beloning: null,
  ...extra,
});

describe('touwtrekken', () => {
  it('schema: iedereen één keer tegen iedereen, elke ronde iedereen één duel', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 12]) {
      const s = schema(n);
      expect(s.length).toBe(n % 2 ? n : n - 1);
      const paren = new Set<string>();
      for (const ronde of s) {
        const teams = ronde.flatMap((d) => [d.a, d.b]);
        expect(new Set(teams).size).toBe(teams.length);
        expect(rustIn(ronde, n).length).toBe(n % 2);
        for (const d of ronde) paren.add([d.a, d.b].sort((x, y) => x - y).join('-'));
      }
      expect(paren.size).toBe((n * (n - 1)) / 2);
    }
    // A tegen B en C tegen D, later A tegen C en B tegen D ...
    expect(schema(4)[0]).toHaveLength(2);
  });

  it('juist trekt naar het eigen team, fout één stap terug; een kleiner team trekt harder', () => {
    const teamVan = { an: 0, bo: 0, cas: 1, dirk: 1, eva: 1 };
    const grootte = (t: number) => (t === 0 ? 2 : 3);
    const antwoorden = [antw('an', true), antw('cas', true), antw('bo', false)];
    const items = touwBeoordelingen({ vragen, antwoorden, teamVan, grootte, ronde: 0, duels: [{ a: 0, b: 1 }] });
    const b = items.map((i) => leesBeloning(i.beloning!)!);
    expect(b.map((x) => x.d)).toEqual([KRACHT / 2, KRACHT / 3, -KRACHT / 2]);
    expect(items.map((i) => i.juist)).toEqual([true, true, false]);
    const graded = antwoorden.map((a, i) => ({ ...a, juist: items[i].juist, beloning: items[i].beloning! }));
    // +3 (an) − 2 (cas) − 3 (bo) = −2: naar team 1.
    expect(positie({ a: 0, b: 1 }, 0, graded)).toBe(-2);
  });

  it('een beslist duel verschuift niet meer; in de pauze telt niets', () => {
    const teamVan = { an: 0, cas: 1 };
    const grootte = () => 1;
    const antwoorden = Array.from({ length: 10 }, () => antw('an', true));
    const items = touwBeoordelingen({ vragen, antwoorden, teamVan, grootte, ronde: 2, duels: [{ a: 0, b: 1 }] });
    const ds = items.map((i) => leesBeloning(i.beloning!)!.d);
    expect(ds.filter((d) => d > 0).length).toBe(DREMPEL / KRACHT);
    expect(ds.slice(DREMPEL / KRACHT).every((d) => d === 0)).toBe(true);
    const pauze = touwBeoordelingen({ vragen, antwoorden: [antw('an', true)], teamVan, grootte, ronde: null, duels: [] });
    expect(leesBeloning(pauze[0].beloning!)!.d).toBe(0);
  });

  it('winnaar en stand: winst 2, gelijk 1, dan netto', () => {
    expect(winnaarVan({ a: 0, b: 1 }, DREMPEL, false)).toBe(0);
    expect(winnaarVan({ a: 0, b: 1 }, -5, false)).toBe(null);
    expect(winnaarVan({ a: 0, b: 1 }, -5, true)).toBe(1);
    expect(winnaarVan({ a: 0, b: 1 }, 0, true)).toBe(null);
    const stand = teamStand(3, [
      { ronde: 0, duels: [{ a: 0, b: 1, pos: 10, winnaar: 0 }] },
      { ronde: 1, duels: [{ a: 1, b: 2, pos: 0, winnaar: null }] },
      { ronde: 2, duels: [{ a: 2, b: 0, pos: 48, winnaar: 2 }] },
    ]);
    expect(stand.map((s) => [s.team, s.punten])).toEqual([
      [2, 3],
      [0, 2],
      [1, 1],
    ]);
  });

  it('dezelfde vraag op het bord en op de laptop', () => {
    expect(vraagIndex('an', 5, 3)).toBe(vraagIndex('an', 5, 3));
  });
});
