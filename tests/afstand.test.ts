import { describe, expect, it } from 'vitest';
import { heeftKnop, kort, later, leesOpdracht, leesToestand, PAUZE, platteTekst, VERDER, verschil, voegSamen } from '../src/live/afstand';

const basis = { spel: 'Live quiz', titel: 'Algebra', code: 'ABC123', pauze: false as boolean | null };

describe('afstandsbediening', () => {
  it('voegt de delen van het bord samen', () => {
    const t = voegSamen(basis, [
      { kop: 'Wachtzaal', info: ['3 verbonden'], knoppen: [{ id: 'start', tekst: 'Start' }] },
      {},
      { info: ['extra'], rijen: [{ id: 'r', tekst: 'Anna', knoppen: [{ id: 'straf:1', tekst: 'Straf' }] }], tot: 5 },
    ]);
    expect(t.kop).toBe('Wachtzaal');
    expect(t.info).toEqual(['3 verbonden', 'extra']);
    expect(t.knoppen?.map((k) => k.id)).toEqual(['start']);
    expect(t.tot).toBe(5);
    expect(heeftKnop(t, 'start')).toBe(true);
    expect(heeftKnop(t, 'straf:1')).toBe(true);
    expect(heeftKnop(t, 'iets')).toBe(false);
  });

  it('pauzeren en verder enkel als dat nu kan', () => {
    expect(heeftKnop(voegSamen(basis, []), PAUZE)).toBe(true);
    expect(heeftKnop(voegSamen(basis, []), VERDER)).toBe(false);
    expect(heeftKnop(voegSamen({ ...basis, pauze: true }, []), VERDER)).toBe(true);
    expect(heeftKnop(voegSamen({ ...basis, pauze: null }, []), PAUZE)).toBe(false);
  });

  it('leest enkel geldige toestanden en opdrachten', () => {
    expect(leesToestand(null)).toBeNull();
    expect(leesToestand({ titel: 'x' })).toBeNull();
    const t = leesToestand({ ...basis, knoppen: [{ id: 'a', tekst: 'A', soort: 'raar' }, { tekst: 'zonder id' }, 5], info: ['ok', 3], rijen: [{ id: 'r', tekst: 't', knoppen: 'x' }, null] });
    expect(t?.knoppen).toEqual([{ id: 'a', tekst: 'A' }]);
    expect(t?.info).toEqual(['ok']);
    expect(t?.rijen).toEqual([{ id: 'r', tekst: 't', knoppen: [] }]);
    expect(leesToestand({ ...basis, pauze: 'ja' })?.pauze).toBeNull();
    expect(leesOpdracht({ knop: 'start' })).toEqual({ knop: 'start' });
    expect(leesOpdracht({ knop: 5 })).toBeNull();
    expect(leesOpdracht({ knop: 'x'.repeat(81) })).toBeNull();
  });

  it('korte sleutels en platte tekst', () => {
    expect(kort('2x+1')).toBe(kort('2x+1'));
    expect(kort('2x+1')).not.toBe(kort('2x+2'));
    expect(platteTekst('Hoeveel is $2+2$?')).toBe('Hoeveel is 2+2?');
    expect(platteTekst('a'.repeat(200), 10)).toHaveLength(10);
  });

  it('schuift de klok op na een pauze', () => {
    const start = '2026-12-16T09:00:00.000Z';
    const na = later(start, 90_000);
    expect(na).toBe('2026-12-16T09:01:30.000Z');
    expect(verschil(start, na)).toBe(90_000);
    // De server geeft een andere schrijfwijze van hetzelfde tijdstip.
    expect(verschil('2026-12-16T09:00:00+00:00', na)).toBe(90_000);
    expect(verschil(null, na)).toBe(0);
  });
});
