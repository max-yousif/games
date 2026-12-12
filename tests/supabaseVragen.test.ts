import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * De vragen staan apart (tabel live_vragen) en worden maar één keer opgehaald; de rij van de sessie
 * (die bij elke wijziging van de stand naar elke laptop gaat) bevat ze niet. Werkt ook met een
 * oudere database zonder live_vragen: dan staan de vragen in de rij zelf, zoals vroeger.
 */
type Rij = Record<string, unknown>;
let tabellen: Record<string, Rij[]> = {};
let metVragentabel = true;
const opvragingen: string[] = [];
let realtime: ((p: { eventType: string; new: unknown }) => void) | null = null;

function query(tabel: string) {
  const f = { kolommen: '*', filters: [] as ((r: Rij) => boolean)[], insert: null as Rij | null, update: null as Rij | null, enkel: false };
  const geenTabel = () => !metVragentabel && tabel === 'live_vragen';
  const uitvoeren = () => {
    if (geenTabel()) return { data: null, error: { code: 'PGRST205', message: 'Could not find the table' } };
    const rijen = (tabellen[tabel] ??= []);
    if (f.insert) {
      const r = { id: `id-${rijen.length + 1}`, ...f.insert };
      rijen.push(r);
      return { data: r, error: null };
    }
    if (f.update) {
      for (const r of rijen.filter((x) => f.filters.every((fn) => fn(x)))) Object.assign(r, f.update);
      return { data: null, error: null };
    }
    opvragingen.push(`${tabel}:${f.kolommen}`);
    const gevonden = rijen.filter((r) => f.filters.every((fn) => fn(r)));
    const kies = (r: Rij) => (f.kolommen === '*' ? { ...r } : Object.fromEntries(f.kolommen.split(',').map((k) => [k, r[k]])));
    return { data: f.enkel ? (gevonden[0] ? kies(gevonden[0]) : null) : gevonden.map(kies), error: null };
  };
  const q = {
    select: (k = '*') => ((f.kolommen = k), q),
    insert: (r: Rij) => ((f.insert = r), q),
    update: (r: Rij) => ((f.update = r), q),
    eq: (k: string, v: unknown) => (f.filters.push((r) => r[k] === v), q),
    single: () => ((f.enkel = true), q),
    maybeSingle: () => ((f.enkel = true), q),
    then: (ok: (x: unknown) => unknown, nok?: (e: unknown) => unknown) => Promise.resolve(uitvoeren()).then(ok, nok),
  };
  return q;
}

const kanaal = {
  on: (_: string, __: unknown, cb: (p: { eventType: string; new: unknown }) => void) => ((realtime = cb), kanaal),
  subscribe: (cb: (s: string) => void) => (setTimeout(() => cb('SUBSCRIBED'), 0), kanaal),
};
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'host' } } } }) },
    from: (t: string) => query(t),
    channel: () => kanaal,
    removeChannel: async () => undefined,
  }),
}));
const { supabaseBackend } = await import('../src/live/supabase');

const VRAGEN = [{ tekst: 'Hoeveel is 2+2?', type: 'open' }];

async function maakEnVolg(url: string) {
  const be = supabaseBackend(url, 'sleutel');
  const s = await be.maakSessie({ titel: 'Test', namen: [], vrijeNaam: true, aantalVragen: 999, timer: null, modus: 'escape', vragen: VRAGEN as never, kwadratentoren: { versie: 1 } } as never);
  let laatste: Awaited<ReturnType<typeof be.maakSessie>> | null = null;
  const stop = be.volgSessie(s.id, (x) => (laatste = x));
  await vi.waitFor(() => expect(laatste).not.toBeNull());
  return { s, stop, laatste: () => laatste! };
}

describe('de vragen apart van de sessie', () => {
  beforeEach(() => {
    tabellen = {};
    opvragingen.length = 0;
    realtime = null;
  });

  it('nieuw schema: de vragen in live_vragen, de rij zonder vragen, één keer opgehaald', async () => {
    metVragentabel = true;
    const { s, stop, laatste } = await maakEnVolg('https://nieuw.example');
    expect(s.vragen).toEqual(VRAGEN);
    expect(tabellen.live_sessies[0].vragen).toBeNull();
    expect((tabellen.live_vragen[0].data as { vragen: unknown }).vragen).toEqual(VRAGEN);
    expect(laatste().vragen).toEqual(VRAGEN);
    expect(laatste().kwadratentoren).toEqual({ versie: 1 });
    // De rij zelf wordt zonder vragen opgevraagd.
    expect(opvragingen.filter((o) => o.startsWith('live_sessies:'))).not.toContain('live_sessies:*');
    // Een wijziging van de stand (zonder vragen in het bericht): de vragen blijven.
    realtime!({ eventType: 'UPDATE', new: { ...tabellen.live_sessies[0], vragen: null, stand: [{ naam: 'An', punten: 3, juist: 3 }] } });
    expect(laatste().stand[0].naam).toBe('An');
    expect(laatste().vragen).toEqual(VRAGEN);
    expect(opvragingen.filter((o) => o.startsWith('live_vragen:'))).toHaveLength(1);
    stop();
  });

  it('oud schema (geen live_vragen): de vragen in de rij zelf, alles werkt zoals vroeger', async () => {
    metVragentabel = false;
    const { s, stop, laatste } = await maakEnVolg('https://oud.example');
    expect(s.vragen).toEqual(VRAGEN);
    expect((tabellen.live_sessies[0].vragen as { vragen: unknown }).vragen).toEqual(VRAGEN);
    expect(laatste().vragen).toEqual(VRAGEN);
    expect(laatste().kwadratentoren).toEqual({ versie: 1 });
    stop();
  });
  it('quiz met afbeeldingen: enkel de afbeeldingen apart (één keer), de vragen niet', async () => {
    metVragentabel = true;
    const be = supabaseBackend('https://quiz.example', 'sleutel');
    const s = await be.maakSessie({ titel: 'Quiz', namen: [], vrijeNaam: true, aantalVragen: 2, timer: null, modus: 'quiz', afbeeldingen: [null, 'data:image/webp;base64,AAAA'] });
    expect(s.vragen).toBeNull();
    expect(s.afbeeldingen).toEqual([null, 'data:image/webp;base64,AAAA']);
    expect(tabellen.live_vragen[0].data).toEqual({ vragen: null, afbeeldingen: [null, 'data:image/webp;base64,AAAA'] });
    // Zonder afbeeldingen: niets apart, zoals vroeger.
    const zonder = await be.maakSessie({ titel: 'Quiz', namen: [], vrijeNaam: true, aantalVragen: 2, timer: null, modus: 'quiz', afbeeldingen: [null, null] });
    expect(zonder.afbeeldingen).toBeNull();
    expect(tabellen.live_vragen).toHaveLength(1);
  });
});
