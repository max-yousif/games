import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Klas, Sessie } from '../src/lib/types';

vi.mock('../src/lib/account', () => ({
  LEERKRACHT_SLEUTEL: 'games.v1.leerkracht',
  leesLeerkracht: () => null,
  useAccount: () => ({ leerkracht: null, afmelden: async () => undefined }),
}));
const { neemOver, useStore } = await import('../src/lib/store');
const { opslagVol, saveSets } = await import('../src/lib/storage');

const spel = (id: string, extra: Partial<Sessie> = {}) => ({ id, bewaard: true, beeindigd: '2026-10-01', gestart: new Date().toISOString(), beurten: [], ...extra }) as unknown as Sessie;
const SLEUTEL = 'games.v1.sessies';
const opgeslagen = () => (JSON.parse(localStorage.getItem(SLEUTEL) ?? '[]') as Sessie[]).map((s) => s.id);
/** Zoals de browser het meldt aan de andere tabbladen. */
const anderTabblad = (key: string, waarde: unknown) => {
  const json = JSON.stringify(waarde);
  localStorage.setItem(key, json);
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue: json })));
};

describe('twee tabbladen', () => {
  beforeEach(() => localStorage.clear());

  it('een tabblad dat sluit zonder wijziging, overschrijft de resultaten van een ander niet', () => {
    renderHook(() => useStore());
    localStorage.setItem(SLEUTEL, JSON.stringify([spel('nieuw')]));
    window.dispatchEvent(new Event('pagehide'));
    expect(opgeslagen()).toEqual(['nieuw']);
  });

  it('neemt over wat het andere tabblad bewaarde, en houdt wat hier net veranderde', () => {
    localStorage.setItem(SLEUTEL, JSON.stringify([spel('a')]));
    const { result } = renderHook(() => useStore());
    act(() => result.current.bewaarSessie(spel('hier')));
    anderTabblad(SLEUTEL, [spel('a'), spel('daar')]);
    expect(result.current.sessies.map((s) => s.id)).toEqual(['a', 'daar', 'hier']);
    window.dispatchEvent(new Event('pagehide'));
    expect(opgeslagen()).toEqual(['a', 'daar', 'hier']);
    anderTabblad('games.v1.klassen', [{ id: 'k', naam: '4A', leerlingen: [] } as unknown as Klas]);
    expect(result.current.klassen.map((k) => k.naam)).toEqual(['4A']);
  });

  it('wat hier of daar gewist werd, komt niet terug', () => {
    const [a, b] = [spel('a'), spel('b')];
    expect(neemOver([a], [a, b], [a, b]).lijst).toEqual([a]);
    expect(neemOver([a, b], [a, b], [a]).lijst).toEqual([a]);
    // Gelijk gebleven: hetzelfde object, zodat de cloud niet opnieuw synchroniseert.
    expect(neemOver([a], [a], [structuredClone(a)]).lijst[0]).toBe(a);
  });
});

describe('volle opslag', () => {
  afterEach(() => vi.restoreAllMocks());

  it('vergeet wat gesynchroniseerd was, zodat de cloud niets wist', () => {
    localStorage.clear();
    localStorage.setItem('games.v1.cloud.juf', '{}');
    const zet = Storage.prototype.setItem;
    const vol = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('vol', 'QuotaExceededError');
    });
    saveSets([]);
    expect(localStorage.getItem('games.v1.cloud.juf')).toBeNull();
    expect(opslagVol()).toBe(true);
    vol.mockImplementation(function (this: Storage, k, v) {
      zet.call(this, k, v);
    });
    saveSets([]);
    expect(opslagVol()).toBe(false);
  });
});
