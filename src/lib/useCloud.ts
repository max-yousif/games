import { useCallback, useEffect, useRef, useState } from 'react';
import { cloud } from '../live/config';
import { LiveFout } from '../live/types';
import { beschermLokaal, naUpload, teUploaden, verdachtWissen, verwerkDownload, type Gesync, type Lokaal, type ServerItem } from './cloudSync';
import { opslagVol } from './storage';
import { VOORSTEL } from './voorstel';

const sleutel = (uid: string) => `games.v1.cloud.${uid}`;

interface Toestand {
  /** Tijd van de server van het recentste opgehaalde item. */
  laatstePull: string | null;
  gesync: Gesync;
  /** Per item ("soort:id") de servertijd van de versie die hier al is: die niet opnieuw downloaden. */
  versies?: Record<string, string>;
}

type Lijstitem = Pick<ServerItem, 'soort' | 'id' | 'verwijderd' | 'bijgewerkt'>;

function lees(uid: string): Toestand {
  try {
    const t = JSON.parse(localStorage.getItem(sleutel(uid)) ?? 'null') as Toestand | null;
    if (t && typeof t.gesync === 'object') return t;
  } catch {
    // opnieuw beginnen
  }
  return { laatstePull: null, gesync: {} };
}

function bewaar(uid: string, t: Toestand) {
  if (opslagVol()) return vergeetCloud(uid);
  try {
    localStorage.setItem(sleutel(uid), JSON.stringify(t));
  } catch {
    // geen opslag: bij het volgende openen wordt alles opnieuw vergeleken
  }
}

/** Vergeet wat met de cloud gesynchroniseerd werd (bij afmelden en lokale gegevens wissen). */
export function vergeetCloud(uid: string) {
  try {
    localStorage.removeItem(sleutel(uid));
  } catch {
    // niets te doen
  }
}

export type CloudStatus = 'uit' | 'bezig' | 'ok' | 'fout';

export interface Cloud {
  status: CloudStatus;
  melding: string | null;
  /** Tijdstip van de laatste geslaagde synchronisatie. */
  laatsteSync: Date | null;
  /** Meteen synchroniseren; true als daarna alles in de cloud staat. */
  nu(): Promise<boolean>;
}

const PAGINA = 500;
// Wijzigingen van vlak voor de vorige keer opnieuw ophalen: een trage schrijfactie kan een iets
// oudere servertijd krijgen. Dubbel ophalen is onschuldig.
const MARGE_MS = 10_000;

const foutTekst = (e: unknown) => (e instanceof LiveFout ? e.message : 'De cloud kon niet bereikt worden. Je wijzigingen worden later bewaard.');

/**
 * Houdt vragensets, klassen en resultaten gelijk met de cloud (Supabase) zolang een leerkracht
 * aangemeld is: ophalen bij het openen, bij terugkeer naar het tabblad en elke minuut; elke
 * wijziging wordt na 2 seconden bewaard. Per item wint de laatste wijziging.
 */
export function useCloud(uid: string | null, lokaal: Lokaal, zet: (l: Lokaal) => void): Cloud {
  const [status, setStatus] = useState<CloudStatus>(uid ? 'bezig' : 'uit');
  const [melding, setMelding] = useState<string | null>(null);
  const [laatsteSync, setLaatsteSync] = useState<Date | null>(null);
  const lokaalRef = useRef(lokaal);
  lokaalRef.current = lokaal;
  const zetRef = useRef(zet);
  zetRef.current = zet;
  const syncRef = useRef<() => Promise<boolean>>(async () => false);

  useEffect(() => {
    const c = cloud();
    if (!uid || !c) {
      setStatus('uit');
      syncRef.current = async () => false;
      return;
    }
    let actief = true;
    let toestand = lees(uid);
    let lopend: Promise<boolean> | null = null;
    let opnieuw = false;

    const fout = (error: { code?: string; message: string }) =>
      new LiveFout(error.code === '42P01' || error.code === 'PGRST205' ? 'schema_oud' : /row-level security/i.test(error.message) ? 'geen_leerkracht' : 'verbinding');

    async function ophalen() {
      const sb = await c!.sb();
      const vanaf = toestand.laatstePull ? new Date(new Date(toestand.laatstePull).getTime() - MARGE_MS).toISOString() : null;
      // Eerst enkel wat er veranderde (licht), dan de inhoud van wat hier nog niet is. Zonder dat
      // kwam door de marge het laatst gewijzigde item (bv. een groot spel) bij elke keer opnieuw mee.
      const lijst: Lijstitem[] = [];
      for (let van = 0; ; van += PAGINA) {
        let q = sb.from('leerkracht_items').select('soort, id, verwijderd, bijgewerkt').eq('eigenaar', uid!);
        if (vanaf) q = q.gt('bijgewerkt', vanaf);
        const { data, error } = await q.order('bijgewerkt').order('soort').order('id').range(van, van + PAGINA - 1);
        if (error) throw fout(error);
        lijst.push(...(data as Lijstitem[]));
        if (data.length < PAGINA) break;
      }
      const versies = toestand.versies ?? {};
      const nieuw = lijst.filter((it) => versies[`${it.soort}:${it.id}`] !== it.bijgewerkt);
      // Gewiste items hebben geen inhoud; de rest per soort ophalen, in blokken (lengte van de URL).
      const items: ServerItem[] = nieuw.filter((it) => it.verwijderd).map((it) => ({ ...it, data: null }));
      const metInhoud = nieuw.filter((it) => !it.verwijderd);
      for (const soort of new Set(metInhoud.map((it) => it.soort))) {
        const ids = metInhoud.filter((it) => it.soort === soort).map((it) => it.id);
        for (let i = 0; i < ids.length; i += 50) {
          const { data, error } = await sb.from('leerkracht_items').select('soort, id, data, verwijderd, bijgewerkt').eq('eigenaar', uid!).eq('soort', soort).in('id', ids.slice(i, i + 50));
          if (error) throw fout(error);
          items.push(...(data as ServerItem[]));
        }
      }
      items.sort((a, b) => (a.bijgewerkt < b.bijgewerkt ? -1 : a.bijgewerkt > b.bijgewerkt ? 1 : 0));
      if (!actief) return;
      // Vangnet: wat per vergissing op de server gewist werd, opnieuw opsturen in plaats van hier te wissen.
      const veilig = beschermLokaal(lokaalRef.current, items, toestand.gesync);
      const r = verwerkDownload(lokaalRef.current, veilig.server, veilig.gesync);
      if (r.gewijzigd) {
        lokaalRef.current = r.lokaal;
        zetRef.current(r.lokaal);
      }
      const laatste = [...lijst, ...items].reduce<string | null>((m, it) => (!m || it.bijgewerkt > m ? it.bijgewerkt : m), toestand.laatstePull);
      const nieuweVersies = { ...versies };
      for (const it of [...lijst, ...items]) {
        const k = `${it.soort}:${it.id}`;
        if (!nieuweVersies[k] || it.bijgewerkt > nieuweVersies[k]) nieuweVersies[k] = it.bijgewerkt;
      }
      toestand = { laatstePull: laatste, gesync: r.gesync, versies: nieuweVersies };
      bewaar(uid!, toestand);
    }

    async function opsturen() {
      // De testversie van een voorstel past niets aan in de cloud.
      if (VOORSTEL) return;
      let u = teUploaden(lokaalRef.current, toestand.gesync);
      if (verdachtWissen(u, toestand.gesync)) {
        // Veel tegelijk wissen is een vergissing (bv. lege lokale gegevens): niets wissen en de
        // volgende keer alles opnieuw ophalen.
        u = { ...u, wissen: [] };
        toestand = { laatstePull: null, versies: {}, gesync: Object.fromEntries(Object.entries(toestand.gesync).filter(([k]) => u.bewaren.some((b) => `${b.soort}:${b.id}` === k))) };
        bewaar(uid!, toestand);
        opnieuw = true;
      }
      if (!u.bewaren.length && !u.wissen.length) return;
      const rijen = [
        ...u.bewaren.map((b) => ({ eigenaar: uid, soort: b.soort, id: b.id, data: b.data, verwijderd: false })),
        ...u.wissen.map((w) => ({ eigenaar: uid, soort: w.soort, id: w.id, data: null, verwijderd: true })),
      ];
      const sb = await c!.sb();
      const versies = { ...(toestand.versies ?? {}) };
      for (let i = 0; i < rijen.length; i += 100) {
        // De nieuwe servertijd terugvragen: zo komt wat we net opstuurden niet nog eens terug.
        const { data, error } = await sb.from('leerkracht_items').upsert(rijen.slice(i, i + 100), { onConflict: 'eigenaar,soort,id' }).select('soort, id, bijgewerkt');
        if (error) throw fout(error);
        for (const it of (data ?? []) as Pick<ServerItem, 'soort' | 'id' | 'bijgewerkt'>[]) versies[`${it.soort}:${it.id}`] = it.bijgewerkt;
      }
      if (!actief) return;
      toestand = { ...toestand, versies, gesync: naUpload(toestand.gesync, u) };
      bewaar(uid!, toestand);
    }

    function sync(): Promise<boolean> {
      if (lopend) opnieuw = true;
      else lopend = ronde().finally(() => (lopend = null));
      return lopend;
    }

    async function ronde(): Promise<boolean> {
      setStatus('bezig');
      try {
        do {
          opnieuw = false;
          await ophalen();
          if (actief) await opsturen();
        } while (opnieuw && actief);
        if (actief) {
          setStatus('ok');
          setMelding(null);
          setLaatsteSync(new Date());
        }
        return actief;
      } catch (e) {
        if (actief) {
          setStatus('fout');
          setMelding(foutTekst(e));
        }
        return false;
      }
    }

    syncRef.current = sync;
    void sync();
    const wakker = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    window.addEventListener('online', wakker);
    window.addEventListener('focus', wakker);
    document.addEventListener('visibilitychange', wakker);
    const interval = window.setInterval(() => void sync(), 60_000);
    return () => {
      actief = false;
      syncRef.current = async () => false;
      window.clearInterval(interval);
      window.removeEventListener('online', wakker);
      window.removeEventListener('focus', wakker);
      document.removeEventListener('visibilitychange', wakker);
    };
  }, [uid]);

  // Elke wijziging na 2 seconden bewaren.
  const eerste = useRef(true);
  useEffect(() => {
    if (eerste.current) {
      eerste.current = false;
      return;
    }
    const t = window.setTimeout(() => void syncRef.current(), 2000);
    return () => window.clearTimeout(t);
  }, [lokaal.sets, lokaal.klassen, lokaal.sessies]);

  const nu = useCallback(() => syncRef.current(), []);
  return { status: uid ? status : 'uit', melding, laatsteSync, nu };
}
