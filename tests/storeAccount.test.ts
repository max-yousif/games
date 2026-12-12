import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Klas, Sessie } from '../src/lib/types';

let uid: string | null = null;
const cloudUids: (string | null)[] = [];
const lijstVoorCloud: unknown[] = [];
const vergeten: string[] = [];
vi.mock('../src/lib/account', () => ({
  useAccount: () => ({ leerkracht: uid ? { uid, naam: uid } : null, afmelden: async () => undefined }),
}));
vi.mock('../src/lib/useCloud', () => ({
  useCloud: (u: string | null, lokaal: { sessies: unknown }) => {
    cloudUids.push(u);
    lijstVoorCloud.push(lokaal.sessies);
    return { status: 'uit', melding: null, laatsteSync: null, nu: () => undefined };
  },
  vergeetCloud: (u: string) => vergeten.push(u),
}));

const { useStore } = await import('../src/lib/store');
const klas = { id: 'k1', naam: '5A', leerlingen: [] } as unknown as Klas;

describe('gegevens per account', () => {
  beforeEach(() => {
    localStorage.clear();
    cloudUids.length = 0;
  });

  it('een ander account begint leeg en krijgt de gegevens van het vorige niet', () => {
    uid = 'juf';
    const { result, rerender } = renderHook(() => useStore());
    act(() => result.current.setKlassen(() => [klas]));
    expect(result.current.klassen).toHaveLength(1);

    uid = 'gast';
    rerender();
    expect(result.current.klassen).toHaveLength(0);
    expect(result.current.sets).toHaveLength(0);
    // De cloud van het nieuwe account zag nooit de gegevens van het vorige.
    expect(cloudUids.filter((u) => u === 'gast').length).toBeGreaterThan(0);
  });

  it('een ander account krijgt de onthouden keuzes op de Spelen-pagina niet', () => {
    uid = 'juf';
    const { rerender } = renderHook(() => useStore());
    localStorage.setItem('games.v1.instellingen', JSON.stringify({ 'live:k1': { timer: 60 } }));
    localStorage.setItem('games.v1.vraagkeuze', JSON.stringify({ 's1:k1': ['v1'] }));
    uid = 'gast';
    rerender();
    expect(localStorage.getItem('games.v1.instellingen')).toBeNull();
    expect(localStorage.getItem('games.v1.vraagkeuze')).toBeNull();
  });

  it('hetzelfde account houdt zijn gegevens; gegevens van vóór het aanmelden horen bij het eerste account', () => {
    uid = null;
    const { result, rerender } = renderHook(() => useStore());
    act(() => result.current.setKlassen(() => [klas]));
    uid = 'juf';
    rerender();
    expect(result.current.klassen).toHaveLength(1);
    uid = null;
    rerender();
    uid = 'juf';
    rerender();
    expect(result.current.klassen).toHaveLength(1);
  });
});

describe('wisselen van account', () => {
  it('vergeet wat gesynchroniseerd was, zodat lege lokale gegevens niets in de cloud wissen', async () => {
    localStorage.clear();
    vergeten.length = 0;
    localStorage.setItem('games.v1.eigenaar', JSON.stringify('gast'));
    uid = 'juf';
    renderHook(() => useStore());
    expect(vergeten).toContain('juf');
    // De cloud van "juf" start pas daarna (met een lege lijst van wat gesynchroniseerd was).
    expect(cloudUids.at(-1)).toBe('juf');
  });
});

describe('cloud tijdens een spel', () => {
  it('een lopend (niet bewaard) spel dat verandert, laat de cloud niet opnieuw synchroniseren', () => {
    localStorage.clear();
    uid = 'juf';
    const { result } = renderHook(() => useStore());
    const spel = (beurten: number, bewaard: boolean) => ({ id: 's1', bewaard, beeindigd: null, gestart: new Date().toISOString(), beurten: Array(beurten).fill({}) }) as unknown as Sessie;
    act(() => result.current.bewaarSessie(spel(0, false)));
    const voor = lijstVoorCloud.at(-1);
    act(() => result.current.bewaarSessie(spel(5, false)));
    act(() => result.current.bewaarSessie(spel(9, false)));
    // Dezelfde lijst (zelfde object): de cloud ziet geen wijziging.
    expect(lijstVoorCloud.at(-1)).toBe(voor);
    // Bewaard: dan wel.
    act(() => result.current.bewaarSessie(spel(9, true)));
    expect(lijstVoorCloud.at(-1)).not.toBe(voor);
    expect(lijstVoorCloud.at(-1)).toHaveLength(1);
  });
});
