import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { leesOpdracht, leesToestand } from './afstand';
import { zetVerbinding } from './verbinding';
import { isGeldigeReactie, LiveFout, type Beoordeling, type FoutCode, type LiveAntwoord, type LiveBackend, type LiveSessie, type LiveSpeler, type Reactie, type SessieInfo } from './types';


const CODES: FoutCode[] = [
  'onbekende_code',
  'gesloten',
  'ongeldige_naam',
  'naam_bezet',
  'bijnaam_bezet',
  'geen_vraag',
  'al_geantwoord',
  'al_opgelost',
  'te_laat',
  'geen_speler',
  'niet_aangemeld',
  'wacht',
  'te_snel',
];

/** Zet een databasefout om naar een LiveFout met een Nederlandstalige uitleg. */
const isNetwerkfout = (e: { name?: string }) => e.name === 'AuthRetryableFetchError';

export function vertaal(error: { message?: string; code?: string; status?: number } | null): never {
  const msg = error?.message ?? '';
  // Supabase laat standaard 30 nieuwe (anonieme) aanmeldingen per uur toe per IP-adres, en op
  // school delen alle laptops één adres (Authentication → Rate Limits).
  if (error?.status === 429 || error?.code === 'over_request_rate_limit' || /rate limit/i.test(msg)) throw new LiveFout('te_veel_laptops');
  // Functie of kolom bestaat nog niet: het schema werd niet opnieuw uitgevoerd na een update.
  if (error?.code === 'PGRST202' || error?.code === 'PGRST204' || error?.code === 'PGRST205' || error?.code === '42703' || error?.code === '42P01' || error?.code === '42883' || /could not find the function/i.test(msg)) throw new LiveFout('schema_oud');
  const code = CODES.find((c) => msg.includes(c));
  if (code) throw new LiveFout(code);
  if (/anonymous sign-ins are disabled/i.test(msg)) throw new LiveFout('anoniem_uit');
  if (/row-level security/i.test(msg)) throw new LiveFout('geen_leerkracht');
  throw new LiveFout('verbinding');
}

/**
 * Een rij uit live_sessies als LiveSessie. `statisch` = de vragen en wat het spel nodig heeft (uit
 * live_vragen, één keer opgehaald); oudere sessies hebben die nog in de kolom vragen zelf.
 */
function sessieUit(r: any, statisch?: unknown): LiveSessie {
  const v: any = r.vragen ?? statisch ?? null;
  return {
    id: r.id,
    code: r.code,
    titel: r.titel,
    modus: r.modus ?? 'quiz',
    namen: r.namen ?? [],
    vrijeNaam: r.vrije_naam,
    status: r.status,
    vraagNr: r.vraag_nr,
    aantalVragen: r.aantal_vragen,
    vraag: r.vraag,
    // Whodunit: de vragen en het raadsel samen in de kolom vragen ({ vragen, raadsel }).
    vragen: (Array.isArray(v) ? v : v?.vragen) ?? null,
    raadsel: Array.isArray(v) ? null : (v?.raadsel ?? null),
    codekraker: Array.isArray(v) ? null : (v?.codekraker ?? null),
    kwadratentoren: Array.isArray(v) ? null : (v?.kwadratentoren ?? null),
    cluedo: Array.isArray(v) ? null : (v?.cluedo ?? null),
    territorium: Array.isArray(v) ? null : (v?.territorium ?? null),
    grafiekjacht: Array.isArray(v) ? null : (v?.grafiekjacht ?? null),
    puzzel: Array.isArray(v) ? null : (v?.puzzel ?? null),
    challenger: Array.isArray(v) ? null : (v?.challenger ?? null),
    overblijver: Array.isArray(v) ? null : (v?.overblijver ?? null),
    codewedstrijd: Array.isArray(v) ? null : (v?.codewedstrijd ?? null),
    touwtrek: Array.isArray(v) ? null : (v?.touwtrek ?? null),
    vierduel: Array.isArray(v) ? null : (v?.vierduel ?? null),
    teamspel: Array.isArray(v) ? null : (v?.teamspel ?? null),
    afbeeldingen: Array.isArray(v) ? null : (v?.afbeeldingen ?? null),
    wachttijd: r.wachttijd ?? 0,
    vraagStart: r.vraag_start,
    timer: r.timer,
    oplossing: r.oplossing,
    stand: r.stand ?? [],
    pauze: r.pauze === true,
  };
}

/** De kolommen van live_sessies die een laptop opvraagt (niet de vragen: die komen één keer uit live_vragen). */
const SESSIE_KOLOMMEN = 'id,code,titel,modus,namen,vrije_naam,status,vraag_nr,aantal_vragen,vraag,wachttijd,vraag_start,timer,oplossing,stand';
/** Met de pauze (schema 7); een oudere database kent die kolom nog niet. */
let metPauze = true;

const spelerUit = (r: any): LiveSpeler => ({ id: r.id, naam: r.naam, bijnaam: r.bijnaam ?? null, verbonden: r.uid !== null });

const antwoordUit = (r: any): LiveAntwoord => ({
  id: r.id,
  spelerId: r.speler_id,
  vraagNr: r.vraag_nr,
  antwoord: r.antwoord,
  tijdMs: r.tijd_ms,
  juist: r.juist,
  punten: r.punten,
  poging: r.poging ?? 1,
  beloning: r.beloning ?? null,
});

// Eén client en één anonieme aanmelding per browser, gedeeld door alle tabbladen, de live spellen
// en de cloudopslag van de leerkracht. Zo is één browser altijd één leerling: in een tweede tabblad een andere
// naam kiezen geeft de eerste naam vrij.
const clients = new Map<string, Promise<SupabaseClient>>();
const aanmeldingen = new Map<string, Promise<string>>();

export interface SupabaseVerbinding {
  sb: () => Promise<SupabaseClient>;
  /** Id van de aangemelde gebruiker; meldt zo nodig anoniem aan (leerlingen). */
  uid: () => Promise<string>;
  /** Aanmelden als leerkracht (e-mail en wachtwoord); geeft het id terug. */
  aanmelden: (email: string, wachtwoord: string) => Promise<string>;
  afmelden: () => Promise<void>;
  /** De huidige gebruiker zonder anoniem aan te melden, of null. */
  gebruiker: () => Promise<{ id: string; anoniem: boolean } | null>;
}

export function supabaseClient(url: string, key: string): SupabaseVerbinding {
  const sleutel = url;
  // De bibliotheek wordt pas geladen wanneer ze nodig is (snellere startpagina).
  const sb = () => {
    let c = clients.get(sleutel);
    if (!c) {
      c = import('@supabase/supabase-js').then(({ createClient }) =>
        createClient(url, key, { auth: { persistSession: true, storageKey: 'klasspelen-live-auth' } }),
      );
      clients.set(sleutel, c);
    }
    return c;
  };
  /** Anoniem aanmelden (één keer per browser; de sessie blijft bewaard). */
  const uid = () => {
    let a = aanmeldingen.get(sleutel);
    if (!a) {
      a = (async () => {
        const c = await sb();
        const { data, error: fout } = await c.auth.getSession();
        // Geen verbinding om de sessie te verlengen: niet als nieuwe (anonieme) gebruiker verdergaan.
        if (fout && isNetwerkfout(fout)) {
          aanmeldingen.delete(sleutel);
          vertaal(fout);
        }
        if (data.session) return data.session.user.id;
        const { data: d, error } = await c.auth.signInAnonymously();
        if (error || !d.user) {
          aanmeldingen.delete(sleutel);
          vertaal(error);
        }
        return d.user!.id;
      })();
      aanmeldingen.set(sleutel, a);
    }
    return a;
  };
  const aanmelden = async (email: string, wachtwoord: string) => {
    const c = await sb();
    const { data, error } = await c.auth.signInWithPassword({ email, password: wachtwoord });
    if (error || !data.user) {
      if (error && /invalid login credentials|invalid_credentials/i.test(`${error.message} ${error.code ?? ''}`)) throw new LiveFout('login_fout');
      vertaal(error);
    }
    aanmeldingen.set(sleutel, Promise.resolve(data.user!.id));
    return data.user!.id;
  };
  const afmelden = async () => {
    const c = await sb();
    await c.auth.signOut();
    aanmeldingen.delete(sleutel);
  };
  const gebruiker = async () => {
    const { data, error } = await (await sb()).auth.getSession();
    // Geen verbinding is niet hetzelfde als afgemeld.
    if (error && isNetwerkfout(error)) vertaal(error);
    const u = data.session?.user;
    return u ? { id: u.id, anoniem: u.is_anonymous ?? false } : null;
  };
  return { sb, uid, aanmelden, afmelden, gebruiker };
}

export function supabaseBackend(url: string, key: string): LiveBackend {
  const { sb, uid } = supabaseClient(url, key);

  /**
   * Volgt een tabel: haalt alles op bij het starten, na een onderbreking en elke minuut als vangnet
   * (voor het geval een realtime-bericht verloren gaat). Bij een wijziging wordt de meegestuurde rij
   * gebruikt als dat kan (`uitBericht`), anders wordt alles opnieuw opgehaald: zo gaat niet bij elke
   * wijziging alles opnieuw naar elke laptop.
   */
  // Stand die nog doorgestuurd moet worden, per sessie (zie wijzigSessie). Elke wijziging gaat naar
  // elke laptop: om de 5 s is vlot genoeg voor de plaats en de ranglijst, en scheelt veel verkeer.
  const STAND_MS = 5000;
  /** Territorium: het veld iets sneller (anderen zien je tekening dan vlotter), maar het is groot. */
  const VELD_MS = 2500;
  const TOUW_MS = 1500;
  /** Per sessie: de lijsten met antwoorden die een beoordeling van dit bord meteen moeten tonen. */
  const nagekeken = new Map<string, Set<(items: Beoordeling[]) => void>>();
  const standWacht = new Map<string, { patch: Partial<Pick<LiveSessie, 'status' | 'oplossing' | 'stand' | 'pauze' | 'vraagStart'>>; timer: number }>();
  const standLaatst = new Map<string, number>();

  function volg<T>(
    tabel: string,
    filter: string,
    ophalen: () => Promise<T>,
    cb: (t: T) => void,
    uitBericht?: (p: { eventType: string; new: unknown }) => T | undefined,
  ): () => void {
    let actief = true;
    let bezig = false;
    let opnieuw = false;
    const verversen = async () => {
      if (bezig) {
        opnieuw = true;
        return;
      }
      bezig = true;
      try {
        const t = await ophalen();
        if (actief) cb(t);
        zetVerbinding('verbonden');
      } catch {
        // Volgende poging bij de volgende wijziging, bij terugkeer van het internet of na 15 seconden.
        zetVerbinding('verbinden');
      } finally {
        bezig = false;
        if (opnieuw && actief) {
          opnieuw = false;
          void verversen();
        }
      }
    };
    let kanaal: ReturnType<SupabaseClient['channel']> | null = null;
    void Promise.all([sb(), uid()]).then(
      ([c]) => {
        if (!actief) return;
        kanaal = c
          .channel(`${tabel}:${filter}:${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: tabel, filter }, (p: { eventType: string; new: unknown }) => {
            const t = uitBericht?.(p);
            if (t === undefined) void verversen();
            else if (actief) cb(t);
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') void verversen();
            else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') zetVerbinding('verbinden');
          });
        void verversen();
      },
      () => zetVerbinding('verbinden'),
    );
    // Meteen bijwerken als het internet terug is of de laptop uit slaapstand komt.
    const wakker = () => {
      if (document.visibilityState === 'visible') void verversen();
    };
    window.addEventListener('online', wakker);
    document.addEventListener('visibilitychange', wakker);
    const interval = window.setInterval(() => void verversen(), 60_000);
    return () => {
      actief = false;
      window.clearInterval(interval);
      window.removeEventListener('online', wakker);
      document.removeEventListener('visibilitychange', wakker);
      if (kanaal) void sb().then((c) => c.removeChannel(kanaal!));
    };
  }

  /**
   * Een lange lijst rijen volgen (bv. de antwoorden): de wijzigingen komen één per één binnen via
   * realtime en worden in de lijst verwerkt, zonder telkens alles op te halen. Bij het starten, na een
   * onderbreking en elke 5 minuten wordt alles opnieuw opgehaald (in blokken, zonder grens) als controle.
   */
  function volgRijen<T extends { id: string }>(tabel: string, filter: string, allesOphalen: () => Promise<T[]>, uitRij: (r: unknown) => T, cb: (t: T[]) => void): () => void {
    let actief = true;
    const rijen = new Map<string, T>();
    // Meerdere wijzigingen kort na elkaar: één keer doorgeven.
    let gepland = 0;
    const doorgeven = () => {
      if (gepland || !actief) return;
      gepland = window.setTimeout(() => {
        gepland = 0;
        if (actief) cb([...rijen.values()]);
      }, 80);
    };
    let bezig = false;
    let opnieuw = false;
    // Wijzigingen die binnenkomen terwijl alles opgehaald wordt, zijn nieuwer dan dat overzicht:
    // die mogen niet overschreven worden (anders staat een nagekeken antwoord weer open).
    let tijdensOphalen: Map<string, T | null> | null = null;
    const verversen = async () => {
      if (bezig) {
        opnieuw = true;
        return;
      }
      bezig = true;
      tijdensOphalen = new Map();
      try {
        const alles = await allesOphalen();
        rijen.clear();
        for (const r of alles) rijen.set(r.id, r);
        for (const [id, r] of tijdensOphalen) {
          if (r) rijen.set(id, r);
          else rijen.delete(id);
        }
        doorgeven();
        zetVerbinding('verbonden');
      } catch {
        zetVerbinding('verbinden');
      } finally {
        bezig = false;
        tijdensOphalen = null;
        if (opnieuw && actief) {
          opnieuw = false;
          void verversen();
        }
      }
    };
    let kanaal: ReturnType<SupabaseClient['channel']> | null = null;
    void Promise.all([sb(), uid()]).then(
      ([c]) => {
        if (!actief) return;
        kanaal = c
          .channel(`${tabel}:${filter}:${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: tabel, filter }, (p: { eventType: string; new: unknown; old: unknown }) => {
            if (p.eventType === 'DELETE') {
              const id = (p.old as { id?: string } | null)?.id;
              if (id) {
                rijen.delete(id);
                tijdensOphalen?.set(id, null);
              }
            } else if (p.new) {
              const r = uitRij(p.new);
              rijen.set(r.id, r);
              tijdensOphalen?.set(r.id, r);
            }
            doorgeven();
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') void verversen();
            else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') zetVerbinding('verbinden');
          });
        void verversen();
      },
      () => zetVerbinding('verbinden'),
    );
    const wakker = () => {
      if (document.visibilityState === 'visible') void verversen();
    };
    window.addEventListener('online', wakker);
    document.addEventListener('visibilitychange', wakker);
    // Alles opnieuw ophalen is duur bij een lang spel (duizenden rijen): enkel als vangnet.
    const interval = window.setInterval(() => void verversen(), 5 * 60_000);
    return () => {
      actief = false;
      window.clearTimeout(gepland);
      window.clearInterval(interval);
      window.removeEventListener('online', wakker);
      document.removeEventListener('visibilitychange', wakker);
      if (kanaal) void sb().then((c) => c.removeChannel(kanaal!));
    };
  }

  /** Alle rijen ophalen in blokken van 1000 (Supabase geeft er hoogstens 1000 per keer). */
  async function inBlokken(maak: (van: number, tot: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>): Promise<unknown[]> {
    const uit: unknown[] = [];
    for (let van = 0; ; van += 1000) {
      const { data, error } = await maak(van, van + 999);
      if (error) vertaal(error as never);
      uit.push(...(data ?? []));
      if (!data || data.length < 1000) return uit;
    }
  }

  /** Een broadcast-kanaal per team (gedeelde voortgang), gedeeld door zenden en ontvangen. */
  const teamKanalen = new Map<string, { kanaal: Promise<RealtimeChannel>; luisteraars: Set<(d: unknown) => void> }>();
  function teamKanaal(sessieId: string, team: number) {
    const sleutel = `${sessieId}:${team}`;
    let k = teamKanalen.get(sleutel);
    if (!k) {
      const luisteraars = new Set<(d: unknown) => void>();
      const kanaal = Promise.all([sb(), uid()]).then(
        ([c]) =>
          new Promise<RealtimeChannel>((klaar, mislukt) => {
            const ch = c
              .channel(`team:${sleutel}`, { config: { broadcast: { self: false } } })
              .on('broadcast', { event: 'staat' }, ({ payload }) => luisteraars.forEach((l) => l(payload)))
              .subscribe((status) => {
                if (status === 'SUBSCRIBED') klaar(ch);
                else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                  teamKanalen.delete(sleutel);
                  void c.removeChannel(ch);
                  mislukt(new LiveFout('verbinding'));
                }
              });
          }),
      );
      k = { kanaal, luisteraars };
      teamKanalen.set(sleutel, k);
    }
    return k;
  }

  /** Eén broadcast-kanaal per sessie voor reacties, gedeeld door zenden en ontvangen. */
  const reactieKanalen = new Map<string, { kanaal: Promise<RealtimeChannel>; luisteraars: Set<(r: Reactie) => void> }>();
  function reactieKanaal(sessieId: string) {
    let k = reactieKanalen.get(sessieId);
    if (!k) {
      const luisteraars = new Set<(r: Reactie) => void>();
      const kanaal = Promise.all([sb(), uid()]).then(
        ([c]) =>
          new Promise<RealtimeChannel>((klaar, mislukt) => {
            const ch = c
              .channel(`reacties:${sessieId}`, { config: { broadcast: { self: false } } })
              .on('broadcast', { event: 'reactie' }, ({ payload }) => {
                if (isGeldigeReactie(payload)) luisteraars.forEach((l) => l({ emoji: payload.emoji, naam: payload.naam.slice(0, 30) }));
              })
              .subscribe((status) => {
                if (status === 'SUBSCRIBED') klaar(ch);
                else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                  reactieKanalen.delete(sessieId);
                  void c.removeChannel(ch);
                  mislukt(new LiveFout('verbinding'));
                }
              });
          }),
      );
      k = { kanaal, luisteraars };
      reactieKanalen.set(sessieId, k);
    }
    return k;
  }

  return {
    soort: 'supabase',

    async zendTeam(sessieId, team, data) {
      const ch = await teamKanaal(sessieId, team).kanaal;
      await ch.send({ type: 'broadcast', event: 'staat', payload: data });
    },

    volgTeam(sessieId, team, cb) {
      const k = teamKanaal(sessieId, team);
      k.luisteraars.add(cb);
      k.kanaal.catch(() => {});
      return () => k.luisteraars.delete(cb);
    },

    async meld(sessieId, soort) {
      const { error } = await (await sb()).rpc('live_melding', { p_sessie: sessieId, p_soort: soort });
      if (error) vertaal(error);
    },

    volgMeldingen(sessieId, cb) {
      let actief = true;
      let kanaal: RealtimeChannel | null = null;
      void sb().then((c) => {
        if (!actief) return;
        kanaal = c
          .channel(`live_meldingen:${sessieId}:${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_meldingen', filter: `sessie_id=eq.${sessieId}` }, (p: { new: { naam?: string; soort?: string } }) => {
            if (typeof p.new?.naam === 'string' && p.new.soort === 'weg') cb({ naam: p.new.naam, soort: 'weg' });
          })
          .subscribe();
      });
      return () => {
        actief = false;
        if (kanaal) void sb().then((c) => c.removeChannel(kanaal!));
      };
    },

    async mijnSessies() {
      const ik = await uid();
      const { data, error } = await (await sb()).from('live_sessies').select('id,titel,code').eq('host', ik).neq('status', 'einde').order('aangemaakt', { ascending: false }).limit(10);
      if (error) vertaal(error);
      return (data ?? []) as { id: string; titel: string; code: string }[];
    },

    async zetAfstand(sessieId, toestand) {
      const { error } = await (await sb()).from('live_afstand').upsert({ sessie_id: sessieId, toestand, bijgewerkt: new Date().toISOString() });
      if (error) vertaal(error);
    },

    volgAfstand(sessieId, cb) {
      return volg(
        'live_afstand',
        `sessie_id=eq.${sessieId}`,
        async () => {
          const { data, error } = await (await sb()).from('live_afstand').select('toestand').eq('sessie_id', sessieId).maybeSingle();
          if (error) vertaal(error);
          return leesToestand((data as { toestand?: unknown } | null)?.toestand);
        },
        cb,
        (p) => (p.eventType === 'DELETE' ? null : p.new ? (leesToestand((p.new as { toestand?: unknown }).toestand) ?? undefined) : undefined),
      );
    },

    async stuurOpdracht(sessieId, opdracht) {
      const { error } = await (await sb()).from('live_opdrachten').insert({ sessie_id: sessieId, opdracht });
      if (error) vertaal(error);
    },

    volgOpdrachten(sessieId, cb) {
      let actief = true;
      let kanaal: RealtimeChannel | null = null;
      void sb().then((c) => {
        if (!actief) return;
        kanaal = c
          .channel(`live_opdrachten:${sessieId}:${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_opdrachten', filter: `sessie_id=eq.${sessieId}` }, (p: { new: { opdracht?: unknown } }) => {
            const o = leesOpdracht(p.new?.opdracht);
            if (o) cb(o);
          })
          .subscribe();
      });
      return () => {
        actief = false;
        if (kanaal) void sb().then((c) => c.removeChannel(kanaal!));
      };
    },

    async reageer(sessieId, reactie) {
      const ch = await reactieKanaal(sessieId).kanaal;
      await ch.send({ type: 'broadcast', event: 'reactie', payload: reactie });
    },

    volgReacties(sessieId, cb) {
      const k = reactieKanaal(sessieId);
      k.luisteraars.add(cb);
      k.kanaal.catch(() => {});
      return () => k.luisteraars.delete(cb);
    },

    async maakSessie(input) {
      await uid();
      const c = await sb();
      // Whodunit, Codekraker, detectivezaak, Territorium en Grafiekjacht: de vragen samen met wat het spel nodig heeft.
      const spel =
        input.raadsel || input.codekraker || input.kwadratentoren || input.cluedo || input.territorium || input.grafiekjacht || input.puzzel || input.challenger || input.overblijver || input.codewedstrijd || input.touwtrek || input.vierduel || input.teamspel;
      // Een quiz met afbeeldingen: enkel de afbeeldingen (de vragen zelf gaan één per één naar de laptops).
      const statisch =
        spel || input.afbeeldingen?.some(Boolean)
          ? {
              vragen: input.vragen ?? (spel ? [] : null),
              ...(input.afbeeldingen?.some(Boolean) ? { afbeeldingen: input.afbeeldingen } : {}),
              ...(input.raadsel ? { raadsel: input.raadsel } : {}),
              ...(input.codekraker ? { codekraker: input.codekraker } : {}),
              ...(input.kwadratentoren ? { kwadratentoren: input.kwadratentoren } : {}),
              ...(input.cluedo ? { cluedo: input.cluedo } : {}),
              ...(input.territorium ? { territorium: input.territorium } : {}),
              ...(input.grafiekjacht ? { grafiekjacht: input.grafiekjacht } : {}),
              ...(input.puzzel ? { puzzel: input.puzzel } : {}),
              ...(input.challenger ? { challenger: input.challenger } : {}),
              ...(input.overblijver ? { overblijver: input.overblijver } : {}),
              ...(input.codewedstrijd ? { codewedstrijd: input.codewedstrijd } : {}),
              ...(input.touwtrek ? { touwtrek: input.touwtrek } : {}),
              ...(input.vierduel ? { vierduel: input.vierduel } : {}),
              ...(input.teamspel ? { teamspel: input.teamspel } : {}),
            }
          : (input.vragen ?? null);
      const { data, error } = await c
        .from('live_sessies')
        .insert({
          titel: input.titel,
          namen: input.namen,
          vrije_naam: input.vrijeNaam,
          aantal_vragen: input.aantalVragen,
          timer: input.timer,
          modus: input.modus ?? 'quiz',
          // De vragen staan in live_vragen (zie hieronder), niet in deze rij: die gaat bij elke wijziging naar elke laptop.
          vragen: null,
          wachttijd: input.wachttijd ?? 0,
        })
        .select()
        .single();
      if (error) vertaal(error);
      if (statisch !== null) {
        const { error: e2 } = await c.from('live_vragen').insert({ sessie_id: data.id, data: statisch });
        if (e2) {
          // Schema nog niet bijgewerkt (geen tabel live_vragen): de vragen in de rij zelf, zoals vroeger.
          const { error: e3 } = await c.from('live_sessies').update({ vragen: statisch }).eq('id', data.id);
          if (e3) vertaal(e3);
        }
      }
      return sessieUit(data, statisch);
    },

    async startVraag(sessieId, nr, vraag) {
      const { error } = await (await sb()).rpc('live_start_vraag', { p_sessie: sessieId, p_vraag_nr: nr, p_vraag: vraag });
      if (error) vertaal(error);
    },

    async startEscape(sessieId) {
      const { error } = await (await sb()).rpc('live_start_escape', { p_sessie: sessieId });
      if (error) vertaal(error);
    },

    async wijzigSessie(sessieId, patch) {
      // Enkel de stand (en het veld): samenvoegen en hoogstens om de STAND_MS doorsturen. Elke
      // wijziging gaat naar elke laptop, dus na elk nagekeken antwoord zou dat te veel verkeer geven.
      const alleenStand = Object.keys(patch).every((k) => k === 'stand' || k === 'oplossing');
      const w = standWacht.get(sessieId);
      if (!alleenStand) {
        // Iets anders (bv. het einde): meteen, samen met wat nog wachtte.
        if (w) {
          window.clearTimeout(w.timer);
          standWacht.delete(sessieId);
          patch = { ...w.patch, ...patch };
        }
        standLaatst.set(sessieId, Date.now());
        const { vraagStart, ...rest } = patch;
        const rij = vraagStart === undefined ? rest : { ...rest, vraag_start: vraagStart };
        const { error } = await (await sb()).from('live_sessies').update(rij).eq('id', sessieId);
        if (error) vertaal(error);
        return;
      }
      if (w) {
        w.patch = { ...w.patch, ...patch };
        return;
      }
      // Touwtrekken: het touw moet vlot bewegen (kleine toestand, dus weinig verkeer).
      const tussen = patch.oplossing?.touwtrek || patch.oplossing?.vierduel ? TOUW_MS : 'oplossing' in patch ? VELD_MS : STAND_MS;
      const wacht = Math.max(0, (standLaatst.get(sessieId) ?? 0) + tussen - Date.now());
      const nieuw = {
        patch,
        timer: window.setTimeout(() => {
          standWacht.delete(sessieId);
          standLaatst.set(sessieId, Date.now());
          void sb().then((c) => c.from('live_sessies').update(nieuw.patch).eq('id', sessieId));
        }, wacht),
      };
      standWacht.set(sessieId, nieuw);
    },

    async beoordeel(sessieId, items) {
      if (items.length === 0) return;
      const { error } = await (await sb()).rpc('live_beoordeel', { p_sessie: sessieId, p_items: items });
      if (error) vertaal(error);
      for (const pas of nagekeken.get(sessieId) ?? []) pas(items);
    },

    async ontkoppel(spelerId) {
      const { error } = await (await sb()).from('live_spelers').update({ uid: null }).eq('id', spelerId);
      if (error) vertaal(error);
    },

    async wisBijnaam(spelerId) {
      const { error } = await (await sb()).from('live_spelers').update({ bijnaam: null }).eq('id', spelerId);
      if (error) vertaal(error);
    },

    async zetBijlage(sessieId, data) {
      const { error } = await (await sb()).from('live_bijlagen').insert({ sessie_id: sessieId, data });
      if (error) vertaal(error);
    },

    async bijlage(sessieId) {
      const { data, error } = await (await sb()).from('live_bijlagen').select('data').eq('sessie_id', sessieId).maybeSingle();
      if (error) vertaal(error);
      return (data?.data as string | undefined) ?? null;
    },

    async verwijderSessie(sessieId) {
      const { error } = await (await sb()).from('live_sessies').delete().eq('id', sessieId);
      if (error) vertaal(error);
    },

    volgSpelers(sessieId, cb) {
      return volg(
        'live_spelers',
        `sessie_id=eq.${sessieId}`,
        async () => {
          const { data, error } = await (await sb()).from('live_spelers').select('*').eq('sessie_id', sessieId).order('naam');
          if (error) vertaal(error);
          return (data ?? []).map(spelerUit);
        },
        cb,
      );
    },

    volgAntwoorden(sessieId, cb) {
      // Wat dit bord net nakeek, staat meteen in de lijst (niet pas als realtime het bevestigt):
      // anders kijkt het bord dezelfde antwoorden opnieuw na zolang de bevestiging onderweg is, en
      // elke herhaling maakt realtime nog trager. Nakijken zet nooit terug op "open", dus een
      // eigen beoordeling geldt zolang de server het antwoord nog als open toont.
      const eigen = new Map<string, Beoordeling>();
      let laatste: LiveAntwoord[] | null = null;
      const door = () => {
        if (!laatste) return;
        cb(
          laatste.map((a) => {
            const b = a.juist === null ? eigen.get(a.id) : undefined;
            return b ? { ...a, juist: b.juist, punten: b.punten, beloning: b.beloning ?? null } : a;
          }),
        );
      };
      const pas = (items: Beoordeling[]) => {
        for (const i of items) eigen.set(i.id, i);
        door();
      };
      const lijst = nagekeken.get(sessieId) ?? new Set();
      nagekeken.set(sessieId, lijst.add(pas));
      // Kan in een spel in eigen tempo duizenden rijen worden: per wijziging bijwerken, niet telkens alles.
      const stop = volgRijen(
        'live_antwoorden',
        `sessie_id=eq.${sessieId}`,
        async () => {
          const c = await sb();
          const rijen = await inBlokken((van, tot) => c.from('live_antwoorden').select('*').eq('sessie_id', sessieId).order('aangemaakt').order('id').range(van, tot));
          return rijen.map(antwoordUit);
        },
        antwoordUit,
        (rijen) => {
          laatste = rijen;
          // Door de server bevestigd: die beoordeling telt vanaf nu.
          for (const a of rijen) if (a.juist !== null) eigen.delete(a.id);
          door();
        },
      );
      return () => {
        stop();
        lijst.delete(pas);
        if (!lijst.size) nagekeken.delete(sessieId);
      };
    },

    async sessieInfo(code) {
      await uid();
      const { data, error } = await (await sb()).rpc('live_sessie_info', { p_code: code });
      if (error) vertaal(error);
      const r = (data as any[])[0];
      return r ? ({ id: r.id, titel: r.titel, vrijeNamen: r.vrije_namen ?? [], vrijeNaam: r.vrije_naam, status: r.status } satisfies SessieInfo) : null;
    },

    async deelnemen(code, naam) {
      await uid();
      const { data, error } = await (await sb()).rpc('live_deelnemen', { p_code: code, p_naam: naam });
      if (error) vertaal(error);
      const r = (data as any[])[0];
      return { sessieId: r.sessie_id, spelerId: r.speler_id, naam: r.naam };
    },

    async mijnSpeler(sessieId) {
      const ik = await uid();
      const { data, error } = await (await sb()).from('live_spelers').select('*').eq('sessie_id', sessieId).eq('uid', ik).maybeSingle();
      if (error) vertaal(error);
      return data ? spelerUit(data) : null;
    },

    async bijnaam(sessieId, bijnaam) {
      const { data, error } = await (await sb()).rpc('live_bijnaam', { p_sessie: sessieId, p_bijnaam: bijnaam });
      if (error) vertaal(error);
      return (data as string | null) ?? null;
    },

    async verlaten(sessieId) {
      const { error } = await (await sb()).rpc('live_verlaten', { p_sessie: sessieId });
      if (error) vertaal(error);
    },

    async antwoord(sessieId, vraagNr, antwoord) {
      const { error } = await (await sb()).rpc('live_antwoord', { p_sessie: sessieId, p_vraag_nr: vraagNr, p_antwoord: antwoord });
      if (error) vertaal(error);
    },

    volgSessie(sessieId, cb) {
      // De laatst bekende rij zoals de database ze gaf.
      let ruw: Record<string, unknown> | null = null;
      // De vragen en wat het spel nodig heeft: veranderen niet, dus één keer ophalen (undefined = nog niet).
      let statisch: unknown = undefined;
      const haalStatisch = async (c: SupabaseClient) => {
        const { data, error } = await c.from('live_vragen').select('data').eq('sessie_id', sessieId).maybeSingle();
        if (!error && data) return (data as { data: unknown }).data;
        // Oudere sessie of schema nog niet bijgewerkt: de vragen staan in de rij zelf.
        const oud = await c.from('live_sessies').select('vragen').eq('id', sessieId).maybeSingle();
        if (oud.error) vertaal(oud.error);
        return (oud.data as { vragen?: unknown } | null)?.vragen ?? null;
      };
      return volg(
        'live_sessies',
        `id=eq.${sessieId}`,
        async () => {
          const c = await sb();
          // Alles behalve de (grote) vragen: dit gebeurt ook elke minuut als vangnet.
          let { data, error } = await c.from('live_sessies').select(metPauze ? `${SESSIE_KOLOMMEN},pauze` : SESSIE_KOLOMMEN).eq('id', sessieId).maybeSingle();
          if (error?.code === '42703' && metPauze) {
            // Schema nog niet bijgewerkt: zonder pauze verder.
            metPauze = false;
            ({ data, error } = await c.from('live_sessies').select(SESSIE_KOLOMMEN).eq('id', sessieId).maybeSingle());
          }
          if (error) vertaal(error);
          if (data && statisch === undefined) statisch = await haalStatisch(c);
          ruw = data as Record<string, unknown> | null;
          return data ? sessieUit(data, statisch) : null;
        },
        cb,
        (p) => {
          if (p.eventType === 'DELETE') return null;
          // Grote kolommen die niet veranderden (bv. de vragen), stuurt de database niet altijd mee:
          // de meegestuurde kolommen samenvoegen met wat er al was. Nog niets? Dan alles ophalen.
          if (!ruw || !p.new) return undefined;
          const samen: Record<string, unknown> = { ...ruw };
          for (const [k, v] of Object.entries(p.new as Record<string, unknown>)) if (v !== undefined && v !== 'unchanged_toast') samen[k] = v;
          ruw = samen;
          return sessieUit(samen, statisch);
        },
      );
    },
  };
}
