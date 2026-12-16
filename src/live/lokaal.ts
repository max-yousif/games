import { leesOpdracht, leesToestand, type AfstandToestand } from './afstand';
import { zetVerbinding } from './verbinding';
import { BONUS_NR } from './challenger';
import { isGeldigeReactie, LiveFout, type Beoordeling, type LiveAntwoord, type LiveBackend, type LiveSessie, type LiveSpeler, type PubliekeVraag } from './types';

/*
 * Lokale demo van de live server: alles staat in de opslag van deze browser en elk tabblad
 * telt als een aparte laptop. Zo kan de leerkracht live spelen uitproberen (leerlingenscherm in
 * een tweede tabblad) zonder Supabase. De regels volgen supabase/schema.sql.
 */

interface Rijen {
  sessies: (LiveSessie & { host: string; aangemaakt: number; vraagStartMs: number | null })[];
  spelers: (LiveSpeler & { sessieId: string; uid: string | null })[];
  antwoorden: (LiveAntwoord & { sessieId: string; aangemaaktMs: number })[];
  /** Bijlage per sessie (de foto van de puzzel). */
  bijlagen?: Record<string, string>;
  /** Afstandsbediening: wat het bord te bedienen geeft, per sessie. */
  afstand?: Record<string, AfstandToestand>;
}

const SLEUTEL = 'klasspelen.lokaal-live';
const TEKENS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GELDIG = 2 * 24 * 3600 * 1000;

/** De gegevens met een volgnummer dat bij elke wijziging stijgt. */
export interface Stand {
  versie: number;
  data: string | null;
}

export interface Opslag {
  lees(): Promise<Stand>;
  /** Lezen, aanpassen en terugschrijven in één keer: geen ander tabblad schrijft ertussen. */
  wijzig(f: (oud: string | null) => string): Promise<Stand>;
  /** Geeft de nieuwe stand na een wijziging door een ander tabblad. */
  luister(cb: (s: Stand) => void): () => void;
}

/**
 * In IndexedDB, niet in localStorage: daar kunnen twee tabbladen die tegelijk schrijven (het bord
 * dat nakijkt en een leerling die antwoordt) elkaars wijziging overschrijven. Een transactie in
 * IndexedDB leest en schrijft in één keer, ook over tabbladen heen. De nieuwe stand gaat meteen
 * mee naar de andere tabbladen, zodat die niet opnieuw moeten lezen.
 */
function browserOpslag(): Opslag {
  let db: Promise<IDBDatabase> | null = null;
  const open = () =>
    (db ??= new Promise((ok, nok) => {
      const r = indexedDB.open('klasspelen-lokaal', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('live');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => nok(r.error);
    }));
  const leeg: Stand = { versie: 0, data: null };
  const kanaal = new BroadcastChannel(SLEUTEL);
  return {
    async lees() {
      const d = await open();
      return new Promise((ok, nok) => {
        const r = d.transaction('live').objectStore('live').get(SLEUTEL);
        r.onsuccess = () => ok((r.result as Stand | undefined) ?? leeg);
        r.onerror = () => nok(r.error);
      });
    },
    async wijzig(f) {
      const d = await open();
      const nieuw = await new Promise<Stand>((ok, nok) => {
        // Een demo- en testserver: niet wachten tot alles fysiek op de schijf staat.
        const tx = d.transaction('live', 'readwrite', { durability: 'relaxed' });
        const winkel = tx.objectStore('live');
        let fout: unknown = null;
        let uit = leeg;
        const r = winkel.get(SLEUTEL);
        r.onsuccess = () => {
          const oud = (r.result as Stand | undefined) ?? leeg;
          try {
            uit = { versie: oud.versie + 1, data: f(oud.data) };
            winkel.put(uit, SLEUTEL);
          } catch (e) {
            fout = e;
            tx.abort();
          }
        };
        tx.oncomplete = () => ok(uit);
        tx.onabort = () => nok(fout ?? tx.error);
      });
      kanaal.postMessage(nieuw);
      return nieuw;
    },
    luister: (cb) => {
      const f = (e: MessageEvent<Stand>) => cb(e.data);
      kanaal.addEventListener('message', f);
      return () => kanaal.removeEventListener('message', f);
    },
  };
}

/** Elk tabblad is een andere "laptop". */
function tabbladId(): string {
  let id = sessionStorage.getItem('klasspelen.lokaal-uid');
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem('klasspelen.lokaal-uid', id);
  }
  return id;
}

export function lokaalBackend(uid: string = tabbladId(), opslag: Opslag = browserOpslag(), klok: () => number = Date.now): LiveBackend {
  function ontleed(w: string | null): Rijen {
    try {
      const r = JSON.parse(w ?? '') as Rijen;
      if (Array.isArray(r.sessies)) return r;
    } catch {
      // leeg of ongeldig
    }
    return { sessies: [], spelers: [], antwoorden: [] };
  }

  const lees = async () => ontleed((await opslag.lees()).data);

  // De laatst gekende stand in dit tabblad, en wie die volgt. Een oudere stand (die later
  // binnenkomt) wordt overgeslagen.
  let laatste: Stand | null = null;
  const volgers = new Set<(data: string | null) => void>();
  function geef(s: Stand) {
    if (laatste && s.versie <= laatste.versie) return;
    laatste = s;
    for (const v of [...volgers]) v(s.data);
    zetVerbinding('verbonden');
  }
  opslag.luister(geef);

  async function wijzig<T>(f: (r: Rijen) => T): Promise<T> {
    let uit!: T;
    const s = await opslag.wijzig((w) => {
      const r = ontleed(w);
      uit = f(r);
      return JSON.stringify(r);
    });
    geef(s);
    return uit;
  }

  const sessie = (r: Rijen, id: string) => r.sessies.find((s) => s.id === id);
  const isHost = (r: Rijen, id: string) => sessie(r, id)?.host === uid;
  const isSpeler = (r: Rijen, id: string) => r.spelers.some((p) => p.sessieId === id && p.uid === uid);
  const zonderIntern = ({ host: _h, aangemaakt: _a, vraagStartMs: _v, ...s }: Rijen['sessies'][number]): LiveSessie => s;
  const naarSpeler = (p: Rijen['spelers'][number]): LiveSpeler => ({ id: p.id, naam: p.naam, bijnaam: p.bijnaam ?? null, verbonden: p.uid !== null });
  const naarAntwoord = ({ sessieId: _s, aangemaaktMs: _a, ...a }: Rijen['antwoorden'][number]): LiveAntwoord => a;

  function volg<T>(ophalen: (r: Rijen) => T, cb: (t: T) => void): () => void {
    let actief = true;
    const v = (data: string | null) => cb(ophalen(ontleed(data)));
    volgers.add(v);
    // De eerste keer: de gekende stand, of anders eerst lezen.
    if (laatste) {
      const s = laatste;
      queueMicrotask(() => actief && laatste === s && v(s.data));
    } else {
      void opslag.lees().then(
        // Kwam er intussen een nieuwere stand binnen, dan kreeg deze volger die al.
        (s) => actief && geef(s),
        () => zetVerbinding('verbinden'),
      );
    }
    return () => {
      actief = false;
      volgers.delete(v);
    };
  }

  const normNaam = (n: string) => n.replace(/\s+/g, ' ').trim();

  return {
    soort: 'lokaal',

    async zendTeam(sessieId, team, data) {
      const kanaal = new BroadcastChannel(`klasspelen-team-${sessieId}-${team}`);
      kanaal.postMessage(data);
      kanaal.close();
    },

    volgTeam(sessieId, team, cb) {
      const kanaal = new BroadcastChannel(`klasspelen-team-${sessieId}-${team}`);
      kanaal.onmessage = (e: MessageEvent) => cb(e.data);
      return () => kanaal.close();
    },

    async meld(sessieId, soort) {
      // Zoals de server: de naam van de eigen speler, niet wat de laptop zegt.
      const p = (await lees()).spelers.find((x) => x.sessieId === sessieId && x.uid === uid);
      if (!p) throw new LiveFout('geen_speler');
      const kanaal = new BroadcastChannel(`klasspelen-meldingen-${sessieId}`);
      kanaal.postMessage({ naam: p.bijnaam ?? p.naam, soort });
      kanaal.close();
    },

    volgMeldingen(sessieId, cb) {
      const kanaal = new BroadcastChannel(`klasspelen-meldingen-${sessieId}`);
      kanaal.onmessage = (e: MessageEvent) => {
        if (typeof e.data?.naam === 'string' && e.data.soort === 'weg') cb({ naam: e.data.naam, soort: 'weg' });
      };
      return () => kanaal.close();
    },

    // Afstandsbediening. In deze demo is elk tabblad een ander toestel: de gsm (een ander tabblad)
    // mag dus het bord van deze browser bedienen. Op de echte server enkel met hetzelfde account.
    async mijnSessies() {
      const r = await lees();
      return r.sessies
        .filter((s) => s.status !== 'einde')
        .sort((a, b) => b.aangemaakt - a.aangemaakt)
        .map((s) => ({ id: s.id, titel: s.titel, code: s.code }));
    },

    async zetAfstand(sessieId, toestand) {
      await wijzig((r) => {
        if (isHost(r, sessieId)) r.afstand = { ...r.afstand, [sessieId]: toestand };
      });
    },

    volgAfstand(sessieId, cb) {
      return volg((r) => (sessie(r, sessieId) ? leesToestand(r.afstand?.[sessieId]) : null), cb);
    },

    async stuurOpdracht(sessieId, opdracht) {
      const kanaal = new BroadcastChannel(`klasspelen-afstand-${sessieId}`);
      kanaal.postMessage(opdracht);
      kanaal.close();
    },

    volgOpdrachten(sessieId, cb) {
      const kanaal = new BroadcastChannel(`klasspelen-afstand-${sessieId}`);
      kanaal.onmessage = (e: MessageEvent) => {
        const o = leesOpdracht(e.data);
        if (o) cb(o);
      };
      return () => kanaal.close();
    },

    async reageer(sessieId, reactie) {
      // Andere tabbladen van deze browser (het bord) ontvangen de reactie.
      const kanaal = new BroadcastChannel(`klasspelen-reacties-${sessieId}`);
      kanaal.postMessage(reactie);
      kanaal.close();
    },

    volgReacties(sessieId, cb) {
      const kanaal = new BroadcastChannel(`klasspelen-reacties-${sessieId}`);
      kanaal.onmessage = (e: MessageEvent) => {
        if (isGeldigeReactie(e.data)) cb({ emoji: e.data.emoji, naam: e.data.naam.slice(0, 30) });
      };
      return () => kanaal.close();
    },

    async maakSessie(input) {
      return wijzig((r) => {
        const nu = klok();
        const oud = new Set(r.sessies.filter((s) => s.aangemaakt < nu - GELDIG).map((s) => s.id));
        r.sessies = r.sessies.filter((s) => !oud.has(s.id));
        r.spelers = r.spelers.filter((p) => !oud.has(p.sessieId));
        r.antwoorden = r.antwoorden.filter((a) => !oud.has(a.sessieId));
        let code = '';
        do code = Array.from({ length: 6 }, () => TEKENS[Math.floor(Math.random() * TEKENS.length)]).join('');
        while (r.sessies.some((s) => s.code === code));
        const s = {
          id: crypto.randomUUID(),
          code,
          titel: input.titel,
          modus: input.modus ?? ('quiz' as const),
          namen: input.namen,
          vrijeNaam: input.vrijeNaam,
          status: 'lobby' as const,
          vraagNr: -1,
          aantalVragen: input.aantalVragen,
          vraag: null,
          vragen: input.vragen ?? null,
          afbeeldingen: input.afbeeldingen?.some(Boolean) ? input.afbeeldingen : null,
          raadsel: input.raadsel ?? null,
          codekraker: input.codekraker ?? null,
          kwadratentoren: input.kwadratentoren ?? null,
          cluedo: input.cluedo ?? null,
          territorium: input.territorium ?? null,
          grafiekjacht: input.grafiekjacht ?? null,
          puzzel: input.puzzel ?? null,
          challenger: input.challenger ?? null,
          overblijver: input.overblijver ?? null,
          codewedstrijd: input.codewedstrijd ?? null,
          touwtrek: input.touwtrek ?? null,
          vierduel: input.vierduel ?? null,
          teamspel: input.teamspel ?? null,
          wachttijd: input.wachttijd ?? 0,
          vraagStart: null,
          timer: input.timer,
          oplossing: null,
          stand: [],
          host: uid,
          aangemaakt: nu,
          vraagStartMs: null,
        };
        r.sessies.push(s);
        return zonderIntern(s);
      });
    },

    async startVraag(sessieId: string, nr: number, vraag: PubliekeVraag) {
      await wijzig((r) => {
        const s = sessie(r, sessieId);
        if (!s || s.host !== uid) throw new Error('geen_host');
        Object.assign(s, { status: 'vraag', vraagNr: nr, vraag, vraagStart: new Date(klok()).toISOString(), vraagStartMs: klok(), oplossing: null });
      });
    },

    async startEscape(sessieId: string) {
      await wijzig((r) => {
        const s = sessie(r, sessieId);
        if (!s || s.host !== uid) throw new Error('geen_host');
        if (s.modus === 'escape') Object.assign(s, { status: 'bezig', vraagStart: new Date(klok()).toISOString(), vraagStartMs: klok() });
      });
    },

    async wijzigSessie(sessieId, patch) {
      await wijzig((r) => {
        const s = sessie(r, sessieId);
        if (s && s.host === uid) Object.assign(s, patch, patch.vraagStart ? { vraagStartMs: Date.parse(patch.vraagStart) } : {});
      });
    },

    async beoordeel(sessieId: string, items: Beoordeling[]) {
      await wijzig((r) => {
        if (!isHost(r, sessieId)) throw new Error('geen_host');
        for (const i of items) {
          const a = r.antwoorden.find((x) => x.id === i.id && x.sessieId === sessieId);
          if (a) Object.assign(a, { juist: i.juist, punten: i.punten, beloning: i.beloning ?? null });
        }
      });
    },

    async ontkoppel(spelerId) {
      await wijzig((r) => {
        const p = r.spelers.find((x) => x.id === spelerId);
        if (p && isHost(r, p.sessieId)) p.uid = null;
      });
    },

    async wisBijnaam(spelerId) {
      await wijzig((r) => {
        const p = r.spelers.find((x) => x.id === spelerId);
        if (p && isHost(r, p.sessieId)) p.bijnaam = null;
      });
    },

    async zetBijlage(sessieId, data) {
      await wijzig((r) => {
        if (!isHost(r, sessieId)) throw new LiveFout('geen_leerkracht');
        r.bijlagen = { ...r.bijlagen, [sessieId]: data };
      });
    },

    async bijlage(sessieId) {
      const r = await lees();
      return isHost(r, sessieId) || isSpeler(r, sessieId) ? (r.bijlagen?.[sessieId] ?? null) : null;
    },

    async verwijderSessie(sessieId) {
      await wijzig((r) => {
        if (!isHost(r, sessieId)) return;
        if (r.bijlagen) delete r.bijlagen[sessieId];
        if (r.afstand) delete r.afstand[sessieId];
        r.sessies = r.sessies.filter((s) => s.id !== sessieId);
        r.spelers = r.spelers.filter((p) => p.sessieId !== sessieId);
        r.antwoorden = r.antwoorden.filter((a) => a.sessieId !== sessieId);
      });
    },

    volgSpelers(sessieId, cb) {
      return volg((r) => {
        return r.spelers
          .filter((p) => p.sessieId === sessieId && (p.uid === uid || isHost(r, sessieId)))
          .sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
          .map(naarSpeler);
      }, cb);
    },

    volgAntwoorden(sessieId, cb) {
      return volg((r) => {
        const eigen = new Set(r.spelers.filter((p) => p.uid === uid).map((p) => p.id));
        return r.antwoorden.filter((a) => a.sessieId === sessieId && (isHost(r, sessieId) || eigen.has(a.spelerId))).map(naarAntwoord);
      }, cb);
    },

    async sessieInfo(code) {
      const r = await lees();
      const s = r.sessies.find((x) => x.code === code.trim().toUpperCase() && x.status !== 'einde');
      if (!s) return null;
      const bezet = new Set(r.spelers.filter((p) => p.sessieId === s.id && p.uid !== null && p.uid !== uid).map((p) => p.naam));
      return { id: s.id, titel: s.titel, vrijeNamen: s.namen.filter((n) => !bezet.has(n)).sort((a, b) => a.localeCompare(b, 'nl')), vrijeNaam: s.vrijeNaam, status: s.status };
    },

    async deelnemen(code, naam) {
      return wijzig((r) => {
        const s = r.sessies.find((x) => x.code === code.trim().toUpperCase());
        if (!s) throw new LiveFout('onbekende_code');
        if (s.status === 'einde') throw new LiveFout('gesloten');
        const n = normNaam(naam);
        if (!n || n.length > 60 || (!s.vrijeNaam && !s.namen.includes(n))) throw new LiveFout('ongeldige_naam');
        let p = r.spelers.find((x) => x.sessieId === s.id && x.naam === n);
        if (p && p.uid !== null && p.uid !== uid) throw new LiveFout('naam_bezet');
        for (const x of r.spelers) if (x.sessieId === s.id && x.uid === uid && x !== p) x.uid = null;
        if (p) p.uid = uid;
        else {
          p = { id: crypto.randomUUID(), sessieId: s.id, uid, naam: n, bijnaam: null, verbonden: true };
          r.spelers.push(p);
        }
        return { sessieId: s.id, spelerId: p.id, naam: p.naam };
      });
    },

    async mijnSpeler(sessieId) {
      const p = (await lees()).spelers.find((x) => x.sessieId === sessieId && x.uid === uid);
      return p ? naarSpeler(p) : null;
    },

    async bijnaam(sessieId, bijnaam) {
      return wijzig((r) => {
        const s = sessie(r, sessieId);
        const p = r.spelers.find((x) => x.sessieId === sessieId && x.uid === uid);
        if (!s || !p) throw new LiveFout('geen_speler');
        const b = normNaam(bijnaam).slice(0, 30) || null;
        const klein = b?.toLocaleLowerCase('nl');
        if (
          klein &&
          (s.namen.some((n) => n.toLocaleLowerCase('nl') === klein && n !== p.naam) ||
            r.spelers.some((o) => o.sessieId === sessieId && o.id !== p.id && (o.naam.toLocaleLowerCase('nl') === klein || o.bijnaam?.toLocaleLowerCase('nl') === klein)))
        ) {
          throw new LiveFout('bijnaam_bezet');
        }
        p.bijnaam = b;
        return b;
      });
    },

    async verlaten(sessieId) {
      await wijzig((r) => {
        for (const p of r.spelers) if (p.sessieId === sessieId && p.uid === uid) p.uid = null;
      });
    },

    async antwoord(sessieId, vraagNr, antwoord) {
      await wijzig((r) => {
        const s = sessie(r, sessieId);
        if (!s) throw new LiveFout('geen_vraag');
        const p = r.spelers.find((x) => x.sessieId === sessieId && x.uid === uid);
        if (!p) throw new LiveFout('geen_speler');
        const ms = Math.max(0, klok() - (s.vraagStartMs ?? klok()));
        const nieuw = (poging: number) => ({
          id: crypto.randomUUID(),
          sessieId,
          spelerId: p.id,
          vraagNr,
          poging,
          antwoord: antwoord.slice(0, 2000),
          tijdMs: ms,
          juist: null,
          punten: 0,
          beloning: null,
          aangemaaktMs: klok(),
        });

        if (s.modus === 'escape') {
          if (s.status !== 'bezig' || vraagNr < -1 || vraagNr >= s.aantalVragen) throw new LiveFout('geen_vraag');
          if (s.timer !== null && ms > (s.timer + 2) * 1000) throw new LiveFout('te_laat');
          const eigen = r.antwoorden.filter((a) => a.spelerId === p.id && a.vraagNr === vraagNr).sort((a, b) => a.poging - b.poging);
          if (eigen.some((a) => a.juist)) throw new LiveFout('al_opgelost');
          const laatste = eigen.at(-1);
          if (laatste && (laatste.juist === null || laatste.aangemaaktMs + s.wachttijd * 1000 > klok())) throw new LiveFout('wacht');
          r.antwoorden.push(nieuw((laatste?.poging ?? 0) + 1));
          return;
        }

        // Bonusvragen (Challenger): eigen nummers vanaf BONUS_NR, één antwoord per speler.
        if (vraagNr >= BONUS_NR) {
          if (s.status !== 'vraag') throw new LiveFout('geen_vraag');
          if (r.antwoorden.some((a) => a.spelerId === p.id && a.vraagNr === vraagNr)) throw new LiveFout('al_geantwoord');
          r.antwoorden.push(nieuw(1));
          return;
        }
        if (s.status !== 'vraag' || s.vraagNr !== vraagNr) throw new LiveFout('geen_vraag');
        if (s.timer !== null && ms > (s.timer + 2) * 1000) throw new LiveFout('te_laat');
        if (r.antwoorden.some((a) => a.spelerId === p.id && a.vraagNr === vraagNr)) throw new LiveFout('al_geantwoord');
        r.antwoorden.push(nieuw(1));
      });
    },

    volgSessie(sessieId, cb) {
      return volg((r) => {
        const s = sessie(r, sessieId);
        return s && (s.host === uid || isSpeler(r, sessieId)) ? zonderIntern(s) : null;
      }, cb);
    },
  };
}
