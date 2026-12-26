import { describe, expect, it } from 'vitest';
import { slotJuist } from '../src/live/escape';
import { publiekThema } from '../src/live/cluedo';
import { automatischJuist, normaliseer } from '../src/live/logic';
import { leesGetal, willekeurigGeschud } from '../src/lib/vraagtypes';
import { functieVan, uitdrukkingGelijk } from '../src/lib/wiskunde';
import type { Vraag } from '../src/lib/types';
import { vraag } from './helpers';

const open = (antwoord: string): Vraag => ({ ...vraag('v'), antwoord });
const juist = (verwacht: string, gegeven: string) => automatischJuist(open(verwacht), gegeven);

describe('nakijken van open vragen', () => {
  it.each([
    // De wiskunde-editor schrijft korte breuken en wortels zonder accolades.
    ['1/2', '$\\frac12$'],
    ['$\\frac{1}{2}$', '$\\frac12$'],
    ['√2', '$\\sqrt2$'],
    ['$\\frac{x}{2}$', '$\\frac x2$'],
    // Spaties tellen niet, ook niet na een komma.
    ['[1, 2, 3]', '[1,2,3]'],
    ['(1, 2)', '(1,2)'],
    ['1,5', '1.5'],
    // Een eenheid mag weg, of anders geschreven.
    ['5 cm', '5'],
    ['5', '5 cm'],
    ['5 u', '5 uur'],
    ['10 jaar', '10 jaren'],
    ['5 cm', '5,0cm'],
    // Overbodige haakjes.
    ['$x^{-2}$', 'x^(-2)'],
    ['$\\frac{7\\pi}{60}$', '7π/60'],
    ['$\\sqrt{2x}$', '√(2x)'],
    ['$\\frac{1}{2x}$', '1/(2x)'],
    ['3', '+3'],
  ])('%s: %s is juist', (verwacht, gegeven) => expect(juist(verwacht, gegeven)).toBe(true));

  it.each([
    ['6x', '6'],
    ['6', '6x'],
    ['3x', '3y'],
    ['2a', '2b'],
    ['3x²', '3'],
    ['5 cm', '5 m'],
    ['$\\frac{1}{2x}$', '$\\frac{1}{2}x$'],
    ['$\\sqrt{2x}$', '$\\sqrt{2}x$'],
    ['$x^{2y}$', 'x^2y'],
    ['(2x)^2', '2x^2'],
    ['$(-3)^2$', '-3^2'],
    ['15', '3(5)'],
    ['[1, 2, 3]', '[1, 2, 4]'],
  ])('%s: %s is fout', (verwacht, gegeven) => expect(juist(verwacht, gegeven)).toBe(false));

  it('3(5) wordt niet 35', () => expect(normaliseer('3(5)')).not.toBe('35'));

  it('getallen uit de editor, met euro of een samengestelde eenheid', () => {
    expect(leesGetal('$\\frac12$')).toBe(0.5);
    expect(['+3', '5 €', '€5', '12 m/s'].map(leesGetal)).toEqual([3, 5, 5, 12]);
    expect(functieVan('$\\frac12x^2$')!(2)).toBe(2);
  });

  it('de afgeronde uitkomst van een variabele vraag: ook de exacte breuk is juist', () => {
    const v: Vraag = { ...vraag('v'), type: 'getal', antwoord: '0,333333' };
    expect(automatischJuist(v, '1/3')).toBe(true);
    expect(automatischJuist(v, '0,33')).toBe(false);
  });

  it('meerkeuze: een optie met dezelfde tekst als de juiste is ook juist', () => {
    const v: Vraag = { ...vraag('v'), type: 'meerkeuze', opties: ['4', '4', '5'], juisteOptie: 0 };
    expect(['0', '1', '2', '', 'x', '9'].map((a) => automatischJuist(v, a))).toEqual([true, true, false, false, false, false]);
    expect(slotJuist(v, { soort: 'slot', slot: 0, keuze: 1 })).toBe(true);
    expect(slotJuist(v, { soort: 'slot', slot: 0, keuze: 2 })).toBe(false);
  });

  it('een verwacht antwoord dat nergens bestaat, maakt niet elk antwoord juist', () => {
    expect(uitdrukkingGelijk('x', 'ln(x-7)')).toBeNull();
    expect(uitdrukkingGelijk('x', 'sqrt(x-10)+C')).toBeNull();
  });

  it('twee opties staan niet bij iedereen in dezelfde volgorde', () => {
    const eerste = new Set(Array.from({ length: 30 }, (_, i) => willekeurigGeschud([0, 1], `leerling${i}`)[0]));
    expect(eerste.size).toBe(2);
  });
});

it('Murder Mystery: de aangeduide oplossing gaat niet naar de laptops', () => {
  const p = publiekThema({ titel: 'T', verdachten: ['A', 'B'], locaties: ['C', 'D'], wapens: ['E', 'F'], oplossing: { verdachte: 'A', locatie: 'C', wapen: 'E' } } as Parameters<typeof publiekThema>[0]);
  expect(JSON.stringify(p)).not.toContain('oplossing');
});
