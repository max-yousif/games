import { describe, expect, it } from 'vitest';
import type { Vraag } from '../src/lib/types';
import { ACTIE_BASIS } from '../src/live/codekraker';
import { checkpointOnder, juistBij, klim, klimmerUit, koop, kwadraatBeoordelingen, nieuweKlimmer, rangschik, volgendCheckpoint, type Klimmer } from '../src/live/kwadratentoren';
import type { LiveAntwoord } from '../src/live/types';

const vraag = (id: string): Vraag => ({ id, categorie: '', punten: 100, type: 'open', tekst: id, antwoord: 'Vier', opties: [], juisteOptie: 0, uitleg: '' });
const vragen = [vraag('v1'), vraag('v2')];
let t = 0;
const antw = (spelerId: string, vraagNr: number, antwoord: string, juist: boolean | null = null): LiveAntwoord => ({ id: `a${t}`, spelerId, vraagNr, antwoord, tijdMs: ++t, juist, punten: 0, poging: 1, beloning: null });
const reeks = (k: Klimmer, ...uitkomsten: boolean[]) => uitkomsten.reduce((x, j) => klim(x, j), k);

describe('kwadratentoren', () => {
  it('checkpoints op de kwadraten', () => {
    expect([0, 1, 3, 4, 8, 9, 15, 16, 24, 25].map(checkpointOnder)).toEqual([0, 1, 1, 4, 4, 9, 9, 16, 16, 25]);
    expect([0, 1, 4, 8, 9].map(volgendCheckpoint)).toEqual([1, 4, 9, 9, 16]);
  });

  it('juist = een platform hoger en een munt; een nieuw checkpoint k² geeft k munten extra', () => {
    const k = reeks(nieuweKlimmer(), true, true, true, true);
    expect(k.hoogte).toBe(4);
    // 4 juist + checkpoint 1 (1 munt) + checkpoint 4 (2 munten).
    expect(k.munten).toBe(7);
    expect(k.laatste?.soort).toBe('checkpoint');
  });

  it('fout = twee platformen terug, nooit onder het hoogste checkpoint', () => {
    let k = reeks(nieuweKlimmer(), true, true, true, true, true, true); // 6
    k = klim(k, false);
    expect(k.hoogte).toBe(4);
    k = klim(k, false);
    expect(k.hoogte).toBe(4);
    expect(k.fout).toBe(2);
    expect(k.laatste?.soort).toBe('val');
    // Op de grond: niet lager dan 0.
    expect(klim(nieuweKlimmer(), false).hoogte).toBe(0);
    // Een checkpoint opnieuw halen geeft geen extra munten.
    const m = k.munten;
    k = reeks(k, true);
    expect(k.munten).toBe(m + 1);
  });

  it('winkel: kopen met genoeg munten, iets wat je al hebt aan- en uitdoen', () => {
    const rijk = { ...nieuweKlimmer(), munten: 5 };
    expect(koop(nieuweKlimmer(), 'hoed-pi')).toBeNull();
    const k = koop(rijk, 'hoed-pi')!;
    expect(k.munten).toBe(2);
    expect(k.draagt.hoed).toBe('hoed-pi');
    expect(koop(k, 'hoed-pi')!.draagt.hoed).toBeUndefined();
    expect(koop(k, 'bestaat-niet')).toBeNull();
    // Sommige dingen pas vanaf een checkpoint, ook met genoeg wortels.
    expect(koop({ ...nieuweKlimmer(), munten: 50, hoogste: 15 }, 'hoed-kroon')).toBeNull();
    expect(koop({ ...nieuweKlimmer(), munten: 50, hoogste: 16 }, 'hoed-kroon')?.draagt.hoed).toBe('hoed-kroon');
  });

  it('nakijken: vragen met het juiste antwoord bij fout, aankopen enkel met genoeg munten', () => {
    const lijst = [
      antw('an', 0, ' vier '),
      antw('an', ACTIE_BASIS, JSON.stringify({ soort: 'koop', item: 'hoed-pi' })),
      antw('an', 1, 'vijf'),
      antw('an', ACTIE_BASIS + 1, JSON.stringify({ soort: 'koop', item: 'shirt-print' })),
    ];
    const items = kwadraatBeoordelingen(vragen, lijst);
    expect(items.map((i) => i.juist)).toEqual([true, false, false, true]);
    expect(juistBij({ ...lijst[2], beloning: items[2].beloning ?? null })).toBe('Vier');
    // Dezelfde toestand op de laptop, uit de nagekeken antwoorden.
    const k = klimmerUit(lijst.map((a, i) => ({ ...a, juist: items[i].juist })));
    expect(k).toMatchObject({ hoogte: 1, munten: 1, juist: 1, fout: 1, draagt: { shirt: 'shirt-print' } });
  });

  it('rangschikking: hoogte, dan minder fouten', () => {
    const k = (hoogte: number, fout: number) => ({ ...nieuweKlimmer(), hoogte, fout });
    const r = rangschik([
      { naam: 'a', k: k(5, 3) },
      { naam: 'b', k: k(7, 9) },
      { naam: 'c', k: k(5, 1) },
    ]);
    expect(r.map((x) => x.naam)).toEqual(['b', 'c', 'a']);
  });
});
