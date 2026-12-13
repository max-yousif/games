import { describe, expect, it } from 'vitest';
import { alsBeurten, beoordeelCode, codeStand, codeStandRijen, leesCodeBeloning } from '../src/live/codewedstrijd';
import type { LiveAntwoord, LiveSpeler } from '../src/live/types';

const speler = (id: string): LiveSpeler => ({ id, naam: id, bijnaam: null, verbonden: true });
let n = 0;
const antw = (spelerId: string, vraagNr: number, juist: boolean | null, tijdMs: number): LiveAntwoord => ({ id: `a${n++}`, spelerId, vraagNr, antwoord: 'def f(): pass', tijdMs, juist, punten: juist ? 1 : 0, poging: 1, beloning: null });

describe('codewedstrijd', () => {
  const tests = [
    { invoer: '3', verwacht: '9' },
    { invoer: '-2', verwacht: '4', verborgen: true },
    { invoer: '0', verwacht: '0', verborgen: true },
  ];

  it('juist als alle tests slagen; de leerling ziet de verborgen tests enkel geteld', () => {
    const goed = beoordeelCode({ resultaten: [{ ok: true }, { ok: true }, { ok: true }], uitvoer: 'hallo\n' }, tests);
    expect(goed.juist).toBe(true);
    expect(leesCodeBeloning(goed.beloning)).toEqual({ r: [{ ok: true }], v: { ok: 2, van: 2 }, u: 'hallo\n' });
    const half = beoordeelCode({ resultaten: [{ ok: true }, { ok: false, kreeg: '-4' }, { ok: true }] }, tests);
    expect(half.juist).toBe(false);
    const b = leesCodeBeloning(half.beloning)!;
    expect(b.v).toEqual({ ok: 1, van: 2 });
    // Wat de functie gaf bij een verborgen test, gaat niet mee.
    expect(half.beloning).not.toContain('-4');
    const kapot = beoordeelCode({ fout: 'SyntaxError: invalid syntax (regel 2)' }, tests);
    expect(kapot.juist).toBe(false);
    expect(leesCodeBeloning(kapot.beloning)).toMatchObject({ fout: 'SyntaxError: invalid syntax (regel 2)', v: { ok: 0, van: 2 } });
    expect(leesCodeBeloning('geen json')).toBeNull();
  });

  it('de stand: meeste opdrachten opgelost, dan wie het eerst klaar was', () => {
    const a = [antw('Anna', 0, false, 1000), antw('Anna', 0, true, 5000), antw('Anna', 1, true, 9000), antw('Bert', 0, true, 2000), antw('Bert', 1, true, 6000), antw('Cas', 0, null, 3000)];
    const stand = codeStand(['Anna', 'Bert', 'Cas'].map(speler), a);
    expect(stand.map((d) => [d.naam, d.opgelost.size, d.klaarMs, d.pogingen])).toEqual([
      ['Bert', 2, 6000, 2],
      ['Anna', 2, 9000, 3],
      ['Cas', 0, 0, 1],
    ]);
    expect(codeStandRijen(stand)[2]).toMatchObject({ naam: 'Cas', punten: 0, tijdMs: null });
    // Resultaten: per opdracht de oplossing (of de laatste poging), niets wat nog getest wordt.
    expect(alsBeurten(a).map((x) => `${x.spelerId}:${x.vraagNr}:${x.juist}`).sort()).toEqual(['Anna:0:true', 'Anna:1:true', 'Bert:0:true', 'Bert:1:true']);
  });
});
