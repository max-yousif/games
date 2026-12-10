import { describe, expect, it } from 'vitest';
import { jarenVan, leerjaarTekst, urenVan, urenVanSet } from '../src/pages/SetsPage';

describe('leerjaar herkennen', () => {
  it('jaren uit vrije tekst', () => {
    expect(jarenVan('3e jaar (5 u)')).toEqual([3]);
    expect(jarenVan('6e jaar Humane wetenschappen')).toEqual([6]);
    expect(jarenVan('5e–6e jaar')).toEqual([5, 6]);
    expect(jarenVan('4de jaar')).toEqual([4]);
    expect(jarenVan('derdes en vierdes')).toEqual([3, 4]);
    expect(jarenVan('zesde jaar')).toEqual([6]);
    expect(jarenVan('')).toEqual([]);
    expect(jarenVan('algemeen')).toEqual([]);
  });
});

describe('leerjaar van een klas', () => {
  it('uit de klasnaam', async () => {
    const { jaarVanKlas } = await import('../src/pages/KlassenPage');
    expect(jaarVanKlas('3A')).toBe(3);
    expect(jaarVanKlas('5 WeWi')).toBe(5);
    expect(jaarVanKlas('6HW')).toBe(6);
    expect(jaarVanKlas('Klas 1')).toBeNull();
    expect(jaarVanKlas('12B')).toBeNull();
  });
});

describe('leerjaar zelf gekozen', () => {
  it('gekozen jaar wint van de naam; 0 = geen jaar', async () => {
    const { klasJaar } = await import('../src/pages/KlassenPage');
    expect(klasJaar({ naam: '3A' })).toBe(3);
    expect(klasJaar({ naam: 'Wiskunde B', jaar: 5 })).toBe(5);
    expect(klasJaar({ naam: '3A', jaar: 4 })).toBe(4);
    expect(klasJaar({ naam: '3A', jaar: 0 })).toBeNull();
  });
});

describe('jaren van een vragenset', () => {
  it('aangeduide jaren winnen van de tekst; tekst bij de jaren', async () => {
    const { jarenVanSet, jaarTekst } = await import('../src/pages/SetsPage');
    expect(jarenVanSet({ leerjaar: '3e jaar (5 u)' })).toEqual([3]);
    expect(jarenVanSet({ leerjaar: '3e jaar', jaren: [5, 6] })).toEqual([5, 6]);
    expect(jarenVanSet({ leerjaar: '3e jaar', jaren: [] })).toEqual([]);
    expect(jaarTekst([4])).toBe('4e jaar');
    expect(jaarTekst([6, 5])).toBe('5e–6e jaar');
    expect(jaarTekst([3, 5])).toBe('3e, 5e jaar');
    expect(jaarTekst([])).toBe('');
  });
});

describe('uren per week', () => {
  it('uit de tekst van het leerjaar', () => {
    expect(urenVan('3e jaar (5 u)')).toEqual([5]);
    expect(urenVan('5e–6e jaar, 6 uur')).toEqual([6]);
    expect(urenVan('humane (3/5 u)')).toEqual([3, 5]);
    expect(urenVan('6e jaar Humane wetenschappen')).toEqual([]);
    expect(urenVan('4e jaar')).toEqual([]);
  });
  it('aangeduid gaat voor de tekst; de tekst onder de set', () => {
    expect(urenVanSet({ uren: [3], leerjaar: '3e jaar (5 u)' })).toEqual([3]);
    expect(urenVanSet({ leerjaar: '3e jaar (5 u)' })).toEqual([5]);
    expect(leerjaarTekst([5, 6], [6])).toBe('5e–6e jaar (6 u)');
    expect(leerjaarTekst([3], [])).toBe('3e jaar');
  });
});
