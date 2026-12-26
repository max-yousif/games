import { act, renderHook, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Lokaal } from '../src/lib/cloudSync';

/*
 * De synchronisatie met een nagebootste cloud (tabel leerkracht_items). Telt welke opvragingen er
 * gebeuren: "lijst" (enkel welke items veranderden) of "inhoud" (de items zelf, groot).
 */
type Rij = { eigenaar: string; soort: string; id: string; data: unknown; verwijderd: boolean; bijgewerkt: string };
let server: Rij[] = [];
let klok = 0;
const tijd = () => new Date(Date.UTC(2026, 0, 1, 0, 0, 0) + ++klok * 1000).toISOString();
const verzoeken: string[] = [];
let offline = false;
const kies = (r: Rij, kolommen: string) => Object.fromEntries(kolommen.split(',').map((k) => k.trim()).map((k) => [k, r[k as keyof Rij]]));

function bouw() {
  const f = { kolommen: '', filters: [] as ((r: Rij) => boolean)[], van: 0, tot: 1e9, upsert: null as Rij[] | null };
  const uitvoeren = () => {
    if (offline) return { data: null, error: { message: 'Failed to fetch' } };
    if (f.upsert) {
      const terug: Rij[] = [];
      for (const r of f.upsert) {
        const nieuw = { ...r, bijgewerkt: tijd() };
        server = [...server.filter((x) => !(x.eigenaar === r.eigenaar && x.soort === r.soort && x.id === r.id)), nieuw];
        terug.push(nieuw);
      }
      verzoeken.push('opsturen');
      return { data: terug.map((r) => kies(r, f.kolommen || 'soort,id,bijgewerkt')), error: null };
    }
    const rijen = server
      .filter((r) => f.filters.every((fn) => fn(r)))
      .sort((a, b) => (a.bijgewerkt < b.bijgewerkt ? -1 : 1))
      .slice(f.van, f.tot + 1);
    verzoeken.push(f.kolommen.includes('data') ? 'inhoud' : 'lijst');
    return { data: rijen.map((r) => kies(r, f.kolommen)), error: null };
  };
  const q = {
    select: (k: string) => ((f.kolommen = k), q),
    eq: (k: keyof Rij, v: unknown) => (f.filters.push((r) => r[k] === v), q),
    gt: (k: keyof Rij, v: string) => (f.filters.push((r) => (r[k] as string) > v), q),
    in: (k: keyof Rij, vs: unknown[]) => (f.filters.push((r) => vs.includes(r[k])), q),
    order: () => q,
    range: (a: number, b: number) => ((f.van = a), (f.tot = b), q),
    upsert: (rijen: Rij[]) => ((f.upsert = rijen), q),
    then: (ok: (x: unknown) => unknown, nok?: (e: unknown) => unknown) => Promise.resolve(uitvoeren()).then(ok, nok),
  };
  return q;
}

vi.mock('../src/live/config', () => ({ cloud: () => ({ sb: async () => ({ from: () => bouw() }) }) }));
const { useCloud } = await import('../src/lib/useCloud');

const set = (id: string, titel: string) => ({ id, titel, beschrijving: '', vak: 'wiskunde', leerjaar: '', vragen: [], aangemaakt: '', gewijzigd: '' });

function useTest() {
  const [lokaal, setLokaal] = useState<Lokaal>({ sets: [], klassen: [], sessies: [] });
  const cloud = useCloud('juf', lokaal, setLokaal);
  return { lokaal, setLokaal, cloud };
}

/** Eén synchronisatie en wachten tot ze klaar is; geeft de opvragingen terug. */
async function sync(result: { current: ReturnType<typeof useTest> }) {
  verzoeken.length = 0;
  await act(async () => result.current.cloud.nu());
  await waitFor(() => expect(verzoeken).toContain('lijst'));
  await act(async () => new Promise((r) => setTimeout(r, 30)));
  return [...verzoeken];
}

describe('synchroniseren met de cloud', () => {
  beforeEach(() => {
    localStorage.clear();
    server = [{ eigenaar: 'juf', soort: 'set', id: 'a', data: set('a', 'Algebra'), verwijderd: false, bijgewerkt: tijd() }];
  });

  it('downloadt enkel wat nieuw is, ook niet telkens het laatst gewijzigde item opnieuw', async () => {
    const { result } = renderHook(() => useTest());
    await waitFor(() => expect(result.current.lokaal.sets.map((s) => s.titel)).toEqual(['Algebra']));

    // Niets veranderd: enkel de (lichte) lijst, geen inhoud.
    expect(await sync(result)).toEqual(['lijst']);

    // Gewijzigd op een ander toestel: enkel dat item.
    server = server.map((r) => ({ ...r, data: set('a', 'Algebra 2'), bijgewerkt: tijd() }));
    expect(await sync(result)).toEqual(['lijst', 'inhoud']);
    expect(result.current.lokaal.sets[0].titel).toBe('Algebra 2');
    expect(await sync(result)).toEqual(['lijst']);
  });

  it('wat hier opgestuurd werd, komt niet nog eens terug', async () => {
    const { result } = renderHook(() => useTest());
    await waitFor(() => expect(result.current.lokaal.sets).toHaveLength(1));
    act(() => result.current.setLokaal((l) => ({ ...l, sets: [...l.sets, set('b', 'Breuken')] as never })));
    const eerste = await sync(result);
    expect(eerste).toContain('opsturen');
    expect(server.map((r) => r.id).sort()).toEqual(['a', 'b']);
    expect(await sync(result)).toEqual(['lijst']);
  });

  it('nu() wacht tot alles opgestuurd is, en zegt het als dat niet lukte', async () => {
    const { result } = renderHook(() => useTest());
    await waitFor(() => expect(result.current.lokaal.sets).toHaveLength(1));
    act(() => result.current.setLokaal((l) => ({ ...l, sets: [...l.sets, set('b', 'Breuken')] as never })));
    let klaar = false;
    await act(async () => void (klaar = await result.current.cloud.nu()));
    expect(klaar).toBe(true);
    expect(server.map((r) => r.id).sort()).toEqual(['a', 'b']);
    offline = true;
    await act(async () => void (klaar = await result.current.cloud.nu()));
    offline = false;
    expect(klaar).toBe(false);
  });
});
