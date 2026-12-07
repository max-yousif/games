import { describe, expect, it } from 'vitest';
import type { Vraag } from '../src/lib/types';
import { ACTIE_BASIS } from '../src/live/codekraker';
import { checkpointOnder, eindGoud, kwadraatVraag, WEG_ACTIE, wegStraf, metStrafpunten, scoreVan, huidigNiveau, isGoud, juistBij, klim, klimmerUit, koop, kwadraatBeoordelingen, nieuweKlimmer, rangschik, volgendCheckpoint, volgendNiveau, WINKEL, zichtbaarVoor, type Klimmer } from '../src/live/kwadratentoren';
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
      antw('an', ACTIE_BASIS + 1, JSON.stringify({ soort: 'koop', item: 'shirt-rood' })),
    ];
    const items = kwadraatBeoordelingen(vragen, lijst);
    expect(items.map((i) => i.juist)).toEqual([true, false, false, true]);
    expect(juistBij({ ...lijst[2], beloning: items[2].beloning ?? null })).toBe('Vier');
    // Dezelfde toestand op de laptop, uit de nagekeken antwoorden.
    const k = klimmerUit(lijst.map((a, i) => ({ ...a, juist: items[i].juist })));
    expect(k).toMatchObject({ hoogte: 1, munten: 1, juist: 1, fout: 1, draagt: { shirt: 'shirt-rood' } });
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

describe('kwadratentoren: reeks, gouden minuten en winkelniveaus', () => {
  it('reeks: vanaf 5 juist op rij 1 wortel extra per juist antwoord; een fout zet ze op nul', () => {
    let k = nieuweKlimmer();
    const wortels: number[] = [];
    for (let i = 0; i < 7; i++) {
      k = klim(k, true);
      wortels.push(k.laatste!.wortels);
    }
    // Platform 1 en 4 zijn checkpoints (+1, +2); vanaf het 5e juiste antwoord +1 extra.
    expect(wortels).toEqual([2, 1, 1, 3, 2, 2, 2]);
    expect(k.reeks).toBe(7);
    k = klim(k, false);
    expect(k.reeks).toBe(0);
    expect(k.besteReeks).toBe(7);
  });

  it('gouden minuut: alle verdiende wortels dubbel; automatisch na 15 en 30 minuten', () => {
    const k = klim(nieuweKlimmer(), true, 0, true);
    expect(k.munten).toBe(4);
    expect(k.laatste?.goud).toBe(true);
    expect(isGoud(15 * 60_000 + 10)).toBe(true);
    expect(isGoud(16 * 60_000 + 10)).toBe(false);
    expect(isGoud(5 * 60_000, [[5 * 60_000 - 100, 5 * 60_000 + 60_000]])).toBe(true);
    // Met een totale tijd: ook de laatste minuut (niet pas als de tijd om is).
    expect(eindGoud(40 * 60)).toEqual([[39 * 60_000, 40 * 60_000]]);
    expect(isGoud(39 * 60_000 + 10, eindGoud(40 * 60))).toBe(true);
    expect(isGoud(38 * 60_000, eindGoud(40 * 60))).toBe(false);
    expect(eindGoud(null)).toEqual([]);
    // Uit de antwoorden: hetzelfde antwoord in een gouden minuut levert dubbel op.
    const a = { ...antw('an', 0, '4', true), tijdMs: 15 * 60_000 + 5 };
    expect(klimmerUit([a]).munten).toBe(4);
    expect(klimmerUit([{ ...a, tijdMs: 100 }]).munten).toBe(2);
  });

  it('winkel: bij de start weinig spullen, bij elk checkpoint meer; geluiden pas vanaf checkpoint 9', () => {
    const start = zichtbaarVoor(0);
    expect(start.length).toBeLessThanOrEqual(12);
    expect(zichtbaarVoor(4).length).toBeGreaterThan(start.length);
    expect(zichtbaarVoor(8).length).toBe(zichtbaarVoor(4).length);
    expect(zichtbaarVoor(9).some((i) => i.plek === 'geluid')).toBe(true);
    expect(zichtbaarVoor(8).some((i) => i.plek === 'geluid')).toBe(false);
    expect(zichtbaarVoor(36).length).toBe(WINKEL.length);
    expect(volgendNiveau(5)).toBe(9);
    expect(volgendNiveau(30)).toBeNull();
    expect(huidigNiveau(12)).toBe(9);
    // Wat nog niet zichtbaar is, kan je ook niet kopen; de Maximaal-titel pas op 36.
    expect(koop({ ...nieuweKlimmer(), munten: 50, hoogste: 8 }, 'geluid-kwak')).toBeNull();
    expect(koop({ ...nieuweKlimmer(), munten: 50, hoogste: 9 }, 'geluid-kwak')?.draagt.geluid).toBe('geluid-kwak');
    expect(koop({ ...nieuweKlimmer(), munten: 50, hoogste: 30 }, 'titel-maximaal')).toBeNull();
    // Geluiden zijn duur.
    for (const g of WINKEL.filter((i) => i.plek === 'geluid')) expect(g.prijs).toBeGreaterThanOrEqual(10);
    // Elk item heeft een unieke id.
    expect(new Set(WINKEL.map((i) => i.id)).size).toBe(WINKEL.length);
  });
});

describe('strafpunten tegen gokken', () => {
  it('per 2 foute antwoorden 1 punt minder', () => {
    expect(scoreVan({ juist: 10, fout: 0 })).toBe(10);
    expect(scoreVan({ juist: 10, fout: 1 })).toBe(10);
    expect(scoreVan({ juist: 10, fout: 5 })).toBe(8);
  });
  it('in de resultaten kost elke tweede fout van een leerling 1 punt', () => {
    const a = (spelerId: string, tijdMs: number, juist: boolean) => ({ spelerId, tijdMs, vraagNr: tijdMs, juist, punten: juist ? 1 : 0 });
    const lijst = [a('x', 1, false), a('y', 2, false), a('x', 3, true), a('x', 4, false), a('x', 5, false), a('x', 6, false)];
    const uit = metStrafpunten(lijst);
    expect(uit.filter((b) => b.spelerId === 'x').map((b) => b.punten)).toEqual([0, 1, -1, 0, -1]);
    expect(uit.find((b) => b.spelerId === 'y')!.punten).toBe(0);
    const totaal = uit.filter((b) => b.spelerId === 'x').reduce((s, b) => s + b.punten, 0);
    expect(totaal).toBe(scoreVan({ juist: 1, fout: 4 }));
  });
});

describe('de eerste 10 vragen zijn de gemakkelijkste', () => {
  const punten = (lijst: number[]) => lijst.map((p) => ({ punten: p }));
  it('eerst 10 vragen van 100, daarna alles; elke vraag één keer per ronde', () => {
    const vragen = punten([...Array(12).fill(100), ...Array(20).fill(200), ...Array(20).fill(300)]);
    for (const id of ['a', 'b', 'c']) {
      const volgorde = vragen.map((_, nr) => kwadraatVraag(id, nr, vragen));
      expect(volgorde.slice(0, 10).every((i) => vragen[i].punten === 100)).toBe(true);
      expect(new Set(volgorde).size).toBe(vragen.length);
    }
    // Elke leerling een andere volgorde.
    expect(kwadraatVraag('a', 0, vragen) === kwadraatVraag('b', 0, vragen) && kwadraatVraag('a', 1, vragen) === kwadraatVraag('b', 1, vragen)).toBe(false);
  });
  it('te weinig vragen van 100: ook die van 200', () => {
    const vragen = punten([...Array(4).fill(100), ...Array(8).fill(200), ...Array(20).fill(300)]);
    const eerste = Array.from({ length: 10 }, (_, nr) => vragen[kwadraatVraag('x', nr, vragen)].punten);
    expect(eerste.every((p) => p <= 200)).toBe(true);
    expect(eerste.filter((p) => p === 100).length).toBeGreaterThan(0);
  });
});

describe('wortels tegen gokken', () => {
  it('elke tweede fout kost een wortel, nooit onder 0', () => {
    let k = { ...nieuweKlimmer(), munten: 3 };
    k = klim(k, false);
    expect(k.munten).toBe(3);
    k = klim(k, false);
    expect(k.munten).toBe(2);
    expect(k.laatste?.wortels).toBe(-1);
    let leeg = nieuweKlimmer();
    leeg = klim(klim(leeg, false), false);
    expect(leeg.munten).toBe(0);
  });
});

describe('het spel verlaten', () => {
  it('5 platformen terug, ook onder het checkpoint; daarna valt een fout gewoon verder', () => {
    let k = nieuweKlimmer();
    for (let i = 0; i < 6; i++) k = klim(k, true);
    expect(k.hoogte).toBe(6);
    k = wegStraf(k);
    expect(k.hoogte).toBe(1);
    expect(k.weg).toBe(1);
    expect(k.reeks).toBe(0);
    // Onder checkpoint 4: een fout brengt je niet terug naar boven.
    k = klim(k, false);
    expect(k.hoogte).toBe(0);
    expect(wegStraf(k).hoogte).toBe(0);
  });
  it('wordt niet automatisch nagekeken (de leerkracht beslist); enkel een bevestigde straf telt', () => {
    const a = (vraagNr: number, antwoord: string, tijdMs: number) => ({ id: `${vraagNr}`, sessieId: 's', spelerId: 'x', vraagNr, antwoord, juist: null, punten: 0, tijdMs, poging: 1, beloning: null }) as unknown as import('../src/live/types').LiveAntwoord;
    const b = kwadraatBeoordelingen([], [a(ACTIE_BASIS, WEG_ACTIE, 10)]);
    expect(b).toEqual([]);
    expect(klimmerUit([{ ...a(ACTIE_BASIS, WEG_ACTIE, 10), juist: true }]).weg).toBe(1);
    expect(klimmerUit([{ ...a(ACTIE_BASIS, WEG_ACTIE, 10), juist: false }]).weg).toBe(0);
  });
});
