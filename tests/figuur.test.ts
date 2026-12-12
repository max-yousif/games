import { describe, expect, it } from 'vitest';
import { afbeeldingenVan, afbeeldingVan, figuurMetVerwijzing, functiePad, grafiekPaden, heeftFiguur, STANDAARD_VENSTER, vensterVan } from '../src/lib/figuur';
import { nieuweVraag } from '../src/lib/questions';
import type { Vraag } from '../src/lib/types';
import { publiekeVraag, publiekeVraagIn } from '../src/live/logic';

const BEELD = 'data:image/webp;base64,AAAA';
const vraag = (extra: Partial<Vraag> = {}): Vraag => ({ ...nieuweVraag(), tekst: 'Welke grafiek?', antwoord: 'f', ...extra });

describe('figuur bij een vraag', () => {
  it('herkent een figuur: een afbeelding of een grafiek met een voorschrift', () => {
    expect(heeftFiguur(undefined)).toBe(false);
    expect(heeftFiguur({ grafiek: { functies: [' '] } })).toBe(false);
    expect(heeftFiguur({ grafiek: { functies: ['x^2'] } })).toBe(true);
    expect(heeftFiguur({ afbeelding: BEELD })).toBe(true);
  });

  it('een ongeldig venster wordt het standaardvenster', () => {
    expect(vensterVan({ functies: [], venster: { xMin: 2, xMax: 1, yMin: 0, yMax: 1 } })).toEqual(STANDAARD_VENSTER);
    expect(vensterVan({ functies: [], venster: { xMin: -2, xMax: 2, yMin: -1, yMax: 3 } })).toEqual({ xMin: -2, xMax: 2, yMin: -1, yMax: 3 });
  });

  it('tekent een grafiek; onderbroken bij een asymptoot; een onleesbaar voorschrift geeft niets', () => {
    const [parabool, hyperbool, fout] = grafiekPaden({ functies: ['x^2-2x', '1/x', 'x^^2'] }, 40);
    expect(parabool!.match(/M/g)).toHaveLength(1);
    expect(hyperbool!.match(/M/g)!.length).toBeGreaterThanOrEqual(2);
    expect(fout).toBeNull();
    expect(functiePad(() => NaN, STANDAARD_VENSTER, 40)).toBe('');
  });

  it('in een quiz: de afbeelding als verwijzing naar de lijst die één keer verstuurd wordt', () => {
    const a = vraag({ figuur: { afbeelding: BEELD, grafiek: { functies: ['x^2'] } } });
    const b = vraag();
    const vragen = [b, a];
    expect(afbeeldingenVan(vragen)).toEqual([null, BEELD]);
    // In een spel in eigen tempo gaan alle vragen één keer mee: de afbeelding zelf.
    expect(publiekeVraag(a).figuur).toEqual(a.figuur);
    expect(publiekeVraag(b).figuur).toBeUndefined();
    // In een quiz gaat de vraag bij elke wijziging mee: enkel de verwijzing.
    const pv = publiekeVraagIn(a, vragen);
    expect(pv.figuur).toEqual({ afbeelding: '#1', grafiek: { functies: ['x^2'] } });
    expect(JSON.stringify(pv)).not.toContain('base64');
    expect(afbeeldingVan(pv.figuur, afbeeldingenVan(vragen))).toBe(BEELD);
    // Een vraag die niet in de lijst staat: geen afbeelding (niet de hele afbeelding), wel de grafiek.
    const los = publiekeVraagIn(a, [b]);
    expect(los.figuur?.afbeelding).toBeUndefined();
    expect(los.figuur?.grafiek).toEqual({ functies: ['x^2'] });
    expect(figuurMetVerwijzing(undefined, 0)).toBeUndefined();
    expect(afbeeldingVan({ afbeelding: '#5' }, [BEELD])).toBeNull();
  });
});
