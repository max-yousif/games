import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveAntwoord } from '../src/live/types';

/*
 * Wat het bord nakeek, staat meteen in zijn lijst met antwoorden, ook als de bevestiging via
 * realtime nog onderweg is. Anders kijkt het bord dezelfde antwoorden telkens opnieuw na.
 */
type Rij = Record<string, unknown>;
let rijen: Rij[] = [];
let realtime: ((p: { eventType: string; new: unknown; old: unknown }) => void) | null = null;
const rpcs: string[] = [];
let rpcFout = false;

function query() {
  const q = {
    select: () => q,
    eq: () => q,
    order: () => q,
    range: () => q,
    then: (ok: (x: unknown) => unknown, nok?: (e: unknown) => unknown) => Promise.resolve({ data: rijen.map((r) => ({ ...r })), error: null }).then(ok, nok),
  };
  return q;
}

const kanaal = {
  on: (_: string, __: unknown, cb: typeof realtime) => ((realtime = cb), kanaal),
  subscribe: (cb: (s: string) => void) => (setTimeout(() => cb('SUBSCRIBED'), 0), kanaal),
};
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'host' } } } }) },
    from: () => query(),
    rpc: async (naam: string) => (rpcs.push(naam), { data: null, error: rpcFout ? { message: 'geen_host' } : null }),
    channel: () => kanaal,
    removeChannel: async () => undefined,
  }),
}));
const { supabaseBackend } = await import('../src/live/supabase');

const rij = (id: string, juist: boolean | null = null): Rij => ({ id, speler_id: 'p1', vraag_nr: 0, antwoord: '4', tijd_ms: 10, juist, punten: 0, poging: 1, beloning: null });

describe('nakijken op het bord', () => {
  beforeEach(() => {
    rijen = [rij('a1'), rij('a2')];
    realtime = null;
    rpcs.length = 0;
    rpcFout = false;
  });

  it('toont een beoordeling meteen, ook als realtime nog een oudere versie stuurt', async () => {
    const be = supabaseBackend('https://nakijken.example', 'sleutel');
    let lijst: LiveAntwoord[] = [];
    const stop = be.volgAntwoorden('s1', (l) => (lijst = l));
    await vi.waitFor(() => expect(lijst).toHaveLength(2));

    await be.beoordeel('s1', [{ id: 'a1', juist: true, punten: 5 }]);
    expect(rpcs).toEqual(['live_beoordeel']);
    expect(lijst.find((a) => a.id === 'a1')).toMatchObject({ juist: true, punten: 5 });
    expect(lijst.find((a) => a.id === 'a2')!.juist).toBeNull();

    // Een nieuw antwoord komt binnen voor de bevestiging: a1 blijft nagekeken.
    realtime!({ eventType: 'INSERT', new: rij('a3'), old: null });
    await vi.waitFor(() => expect(lijst).toHaveLength(3));
    expect(lijst.find((a) => a.id === 'a1')).toMatchObject({ juist: true, punten: 5 });

    // De server bevestigt (of verbetert later): de server telt.
    realtime!({ eventType: 'UPDATE', new: { ...rij('a1', false), punten: 0 }, old: null });
    await vi.waitFor(() => expect(lijst.find((a) => a.id === 'a1')!.juist).toBe(false));
    stop();
  });

  it('een mislukte beoordeling verandert niets', async () => {
    const be = supabaseBackend('https://nakijken-fout.example', 'sleutel');
    let lijst: LiveAntwoord[] = [];
    const stop = be.volgAntwoorden('s2', (l) => (lijst = l));
    await vi.waitFor(() => expect(lijst).toHaveLength(2));
    rpcFout = true;
    await expect(be.beoordeel('s2', [{ id: 'a1', juist: true, punten: 5 }])).rejects.toThrow();
    expect(lijst.every((a) => a.juist === null)).toBe(true);
    stop();
  });
});
