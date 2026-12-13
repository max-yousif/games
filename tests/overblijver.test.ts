import { describe, expect, it } from 'vitest';
import { aantalLevend, isGedaan, overblijvers, overblijverStand } from '../src/live/overblijver';
import type { LiveAntwoord, LiveSpeler } from '../src/live/types';

const speler = (id: string): LiveSpeler => ({ id, naam: id, bijnaam: null, verbonden: true });
let n = 0;
const antw = (spelerId: string, vraagNr: number, juist: boolean, tijdMs = 1000): LiveAntwoord => ({ id: `a${n++}`, spelerId, vraagNr, antwoord: '', tijdMs, juist, punten: 0, poging: 1, beloning: null });
const spelers = ['Anna', 'Bert', 'Cas'].map(speler);

describe('laatste overblijver', () => {
  it('fout of geen antwoord kost een leven; zonder levens uitgeschakeld', () => {
    // Vraag 0: Anna juist, Bert fout, Cas niets. Vraag 1: Anna juist, Bert fout.
    const a = [antw('Anna', 0, true), antw('Bert', 0, false), antw('Anna', 1, true), antw('Bert', 1, false)];
    const na1 = overblijvers(spelers, a, 1, 2);
    expect(na1.map((o) => [o.id, o.levens, o.verloren])).toEqual([
      ['Anna', 2, false],
      ['Bert', 1, true],
      ['Cas', 1, true],
    ]);
    const na2 = overblijvers(spelers, a, 2, 2);
    expect(na2.map((o) => [o.id, o.levens, o.uitNa])).toEqual([
      ['Anna', 2, null],
      ['Bert', 0, 1],
      ['Cas', 0, 1],
    ]);
    expect(aantalLevend(na2)).toBe(1);
    expect(isGedaan(na2)).toBe(true);
    // Een vraag die nog niet nagekeken is, telt niet mee.
    expect(overblijvers(spelers, a, 0, 2).every((o) => o.levens === 2)).toBe(true);
  });

  it('wie uitgeschakeld is, kan zich niet terugwerken (oefenen telt niet)', () => {
    const a = [antw('Anna', 0, true), antw('Bert', 0, false), antw('Cas', 0, true), antw('Bert', 1, true), antw('Anna', 1, true), antw('Cas', 1, true)];
    const o = overblijvers(spelers, a, 2, 1);
    expect(o.find((x) => x.id === 'Bert')).toMatchObject({ levens: 0, uitNa: 0, juist: 0 });
  });

  it('zouden alle overblijvers tegelijk uit zijn, dan blijven ze allemaal met één leven', () => {
    const a = [antw('Anna', 0, true), antw('Bert', 0, false), antw('Cas', 0, false), antw('Anna', 1, false)];
    // Na vraag 0 (1 leven): Bert en Cas uit; Anna blijft over en wint.
    expect(isGedaan(overblijvers(spelers, a, 1, 1))).toBe(true);
    // Met 2 levens: na vraag 1 hebben Bert en Cas nog 1, Anna 1 … allemaal fout op vraag 2: niemand valt weg.
    const b = [antw('Anna', 0, false), antw('Bert', 0, false), antw('Cas', 0, false), antw('Anna', 1, false), antw('Bert', 1, false)];
    const o = overblijvers(spelers, b, 2, 2);
    expect(o.map((x) => x.levens)).toEqual([1, 1, 1]);
    expect(isGedaan(o)).toBe(false);
  });

  it('de stand: meer levens hoger, dan wie later uitviel, meer juist en sneller', () => {
    const a = [antw('Anna', 0, true, 3000), antw('Bert', 0, true, 1000), antw('Cas', 0, false), antw('Anna', 1, true), antw('Bert', 1, true), antw('Cas', 1, false)];
    const o = overblijvers(spelers, a, 2, 2);
    const stand = overblijverStand(o);
    expect(stand.map((r) => [r.naam, r.levens])).toEqual([
      ['Bert', 2],
      ['Anna', 2],
      ['Cas', 0],
    ]);
    expect(stand[0].punten).toBeGreaterThan(stand[1].punten);
  });
});
