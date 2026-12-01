import { describe, expect, it } from 'vitest';
import type { Vraag } from '../src/lib/types';
import type { LiveAntwoord } from '../src/live/types';
import { leesVierBeloning, middenKolom, nieuweBorden, vierStap, vierUitslag, VRAAG_SEC, ZET_SEC, zettenNaarTekst, zettenUitTekst, type Bord } from '../src/live/vierduel';

const vraag = (id: string): Vraag => ({ id, categorie: '', punten: 100, type: 'open', tekst: id, antwoord: '4', opties: [], juisteOptie: 0, uitleg: '' });
const vragen = [vraag('v1'), vraag('v2'), vraag('v3')];
let teller = 0;
const antw = (spelerId: string, vraagNr: number, antwoord: string): LiveAntwoord => ({ id: `a${teller++}`, spelerId, vraagNr, antwoord, tijdMs: teller, juist: null, punten: 0, poging: 1, beloning: null });

// Team 0: an, bo · team 1: cas, dirk
const teamVan = { an: 0, bo: 0, cas: 1, dirk: 1 };
const stap = (borden: Bord[], antwoorden: LiveAntwoord[], nr: number, nu = 0) => vierStap({ borden, ronde: 0, vragen, antwoorden, teamVan, grootte: () => 2, nr, nu });

describe('vier op een rij in duels', () => {
  const start = nieuweBorden([{ a: 0, b: 1 }], 0, 0, 0, vragen.length);

  it('nieuwe borden: elk een eigen stap, team a begint in ronde 0', () => {
    expect(start.borden[0]).toMatchObject({ beurt: 0, fase: 'vraag', stap: 0, zetten: [] });
    expect(start.nr).toBe(1);
  });

  it('de meerderheid beslist: één fout van 2 is fout, de beurt gaat naar het andere team', () => {
    const r = stap(start.borden, [antw('an', 0, '4'), antw('bo', 0, '5')], start.nr);
    expect(r.borden[0]).toMatchObject({ beurt: 1, fase: 'vraag', stap: 1, laatste: { team: 0, juist: false, aantalJuist: 1 } });
    expect(r.items.map((i) => i.juist)).toEqual([true, false]);
    expect(leesVierBeloning(r.items[1].beloning!)!.j).toBe('4');
  });

  it('nog niet iedereen geantwoord: wachten, tenzij de tijd om is', () => {
    const r = stap(start.borden, [antw('an', 0, '4')], start.nr);
    expect(r.borden[0].fase).toBe('vraag');
    expect(r.borden[0].stap).toBe(0);
    const later = stap(r.borden, [], r.nr, VRAAG_SEC * 1000);
    expect(later.borden[0].beurt).toBe(1);
  });

  it('juist: een teamlid kiest de kolom, de eerste telt; dan het andere team', () => {
    const r = stap(start.borden, [antw('an', 0, '4'), antw('bo', 0, '4')], start.nr);
    expect(r.borden[0]).toMatchObject({ fase: 'zet', beurt: 0, stap: 1 });
    const z = stap(r.borden, [antw('bo', 1, '3'), antw('an', 1, '5'), antw('cas', 1, '2')], r.nr);
    expect(z.borden[0].zetten).toEqual([{ team: 0, kolom: 3 }]);
    expect(z.borden[0]).toMatchObject({ beurt: 1, fase: 'vraag', stap: 2 });
    expect(z.items.filter((i) => i.juist)).toHaveLength(1);
  });

  it('niemand kiest: na de tijd de kolom in het midden', () => {
    const r = stap(start.borden, [antw('an', 0, '4'), antw('bo', 0, '4')], start.nr);
    const z = stap(r.borden, [], r.nr, ZET_SEC * 1000);
    expect(z.borden[0].zetten).toEqual([{ team: 0, kolom: 3 }]);
  });

  it('vier op een rij: het bord is klaar met een winnaar', () => {
    const b: Bord = { ...start.borden[0], fase: 'zet', zetten: [0, 1, 2].map((kolom) => ({ team: 0, kolom })) };
    const z = stap([b], [antw('an', 0, '3')], 5);
    expect(z.borden[0]).toMatchObject({ klaar: true, winnaar: 0 });
    expect(vierUitslag(0, z.borden).duels[0]).toMatchObject({ winnaar: 0, pos: 4 });
  });

  it('te laat geantwoord op de vorige vraag: toch nagekeken, maar telt niet', () => {
    const r = stap(start.borden, [antw('an', 0, '4'), antw('bo', 0, '4')], start.nr);
    const laat = stap(r.borden, [antw('cas', 0, '4')], r.nr);
    expect(laat.items[0]).toMatchObject({ juist: true, punten: 0 });
    expect(laat.borden[0].fase).toBe('zet');
  });

  it('zetten compact naar de laptops en terug; middenkolom slaat volle kolommen over', () => {
    const zetten = [
      { team: 0, kolom: 3 },
      { team: 1, kolom: 6 },
    ];
    expect(zettenUitTekst(zettenNaarTekst({ a: 0, zetten }), 0, 1)).toEqual(zetten);
    expect(middenKolom(Array.from({ length: 6 }, () => ({ team: 0, kolom: 3 })))).toBe(2);
  });
});
