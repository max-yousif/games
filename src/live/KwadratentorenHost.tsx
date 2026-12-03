import { useEffect, useMemo, useRef, useState } from 'react';
import { AfsluitKnoppen } from '../components/AfsluitKnoppen';
import { Button, Notice } from '../components/ui';
import { bevestig } from '../lib/bevestig';
import { exporteerSessie, tijdTekst } from '../lib/exportResults';
import { speel, useMuziek } from '../lib/geluid';
import { beeindig } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { Blokje } from './Blokje';
import { ACTIE_BASIS, vraagIndex } from './codekraker';
import { backend } from './config';
import { basisUiterlijk, isCheckpoint, titelVan, klimmerUit, kwadraatBeoordelingen, rangschik, volgendCheckpoint, type Klimmer } from './kwadratentoren';
import { Wachtruimte } from './LiveHost';
import { beurtenGelijk, schermNaam, synchroniseer } from './logic';
import { ReactiesOpBord } from './Reacties';
import { LiveFout, type Beoordeling, type LiveAntwoord, type LiveSessie, type LiveSpeler, type StandRij } from './types';

const SYNC_MS = 10_000;

type Props = { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void };

/** Kwadratentoren op het bord: de toren met alle poppetjes, de klok en de top 10. */
export function KwadratentorenHost(props: Props) {
  if (props.sessie.live!.afgesloten) return <Einde sessie={props.sessie} onBewaar={props.onBewaar} onVerwijder={props.onVerwijder} />;
  return <Actief {...props} />;
}

interface Speler {
  id: string;
  naam: string;
  k: Klimmer;
  huid: string;
  shirt: string;
}

function Actief({ sessie, onUpdate, onBewaar, onVerwijder }: Props) {
  const live = sessie.live!;
  const be = backend(live.backend);
  const [server, setServer] = useState<LiveSessie | null | undefined>(undefined);
  const [spelers, setSpelers] = useState<LiveSpeler[]>([]);
  const [antwoorden, setAntwoorden] = useState<LiveAntwoord[]>([]);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  useEffect(() => be.volgSessie(live.sessieId, setServer), [be, live.sessieId]);
  useEffect(() => be.volgSpelers(live.sessieId, setSpelers), [be, live.sessieId]);
  useEffect(() => be.volgAntwoorden(live.sessieId, setAntwoorden), [be, live.sessieId]);

  const vragen = useMemo(() => sessie.vraagVolgorde.map((id) => sessie.vragen.find((v) => v.id === id)).filter((v): v is Vraag => !!v), [sessie]);
  // Al beslist maar nog niet terug van de server: niet opnieuw beslissen.
  const beslist = useRef(new Map<string, Beoordeling>());
  const bekend = useMemo(
    () =>
      antwoorden.map((a) => {
        const b = a.juist === null ? beslist.current.get(a.id) : undefined;
        return b ? { ...a, juist: b.juist, punten: b.punten, beloning: b.beloning ?? null } : a;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [antwoorden, beslist.current.size],
  );

  const nakijken = useRef(false);
  const [ronde, setRonde] = useState(0);
  useEffect(() => {
    if (server?.status !== 'bezig' || nakijken.current) return;
    const items = kwadraatBeoordelingen(vragen, bekend);
    if (!items.length) return;
    nakijken.current = true;
    void (async () => {
      try {
        await be.beoordeel(live.sessieId, items);
        for (const i of items) beslist.current.set(i.id, i);
        setFout(null);
      } catch (e) {
        setFout(e instanceof LiveFout ? e.message : 'Nakijken mislukt; nieuwe poging binnen enkele seconden.');
        await new Promise((r) => window.setTimeout(r, 3000));
      } finally {
        nakijken.current = false;
        setRonde((r) => r + 1);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bekend, server?.status, ronde]);

  // Iedereen met de eigen toestand, gerangschikt.
  // Per leerling enkel opnieuw rekenen als er bij die leerling iets veranderde (een lange les: veel antwoorden).
  const klimCache = useRef(new Map<string, { sleutel: string; k: Klimmer }>());
  const lijst: Speler[] = useMemo(() => {
    const per = new Map<string, LiveAntwoord[]>();
    for (const a of bekend) {
      const l = per.get(a.spelerId);
      if (l) l.push(a);
      else per.set(a.spelerId, [a]);
    }
    const klimmer = (id: string) => {
      const l = per.get(id) ?? [];
      let nagekeken = 0;
      for (const a of l) if (a.juist !== null) nagekeken++;
      const sleutel = `${l.length}:${nagekeken}`;
      const oud = klimCache.current.get(id);
      if (oud?.sleutel === sleutel) return oud.k;
      const k = klimmerUit(l);
      klimCache.current.set(id, { sleutel, k });
      return k;
    };
    return rangschik(spelers.map((s) => ({ id: s.id, naam: schermNaam(s), k: klimmer(s.id), ...basisUiterlijk(s.id) })));
  }, [bekend, spelers]);

  // De stand naar de laptops (enkel als ze verandert): hoogte, juist en fouten.
  const stand: StandRij[] = lijst.map((p) => ({ id: p.id, naam: p.naam, punten: p.k.hoogte, juist: p.k.juist }));
  const standJson = JSON.stringify(stand);
  useEffect(() => {
    if (server?.status !== 'bezig') return;
    void be.wijzigSessie(live.sessieId, { stand }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [standJson, server?.status]);

  // Geluid: iemand haalt een nieuw checkpoint.
  // Wie een nieuw checkpoint haalt, doet zijn dansje (als hij er een kocht).
  const [dansers, setDansers] = useState<Record<string, number>>({});
  const vorigeCp = useRef<Record<string, number>>({});
  useEffect(() => {
    const nieuw: Record<string, number> = {};
    for (const p of lijst) {
      const cp = Math.floor(Math.sqrt(p.k.hoogste));
      if (vorigeCp.current[p.id] !== undefined && cp > vorigeCp.current[p.id] && p.k.draagt.dans) nieuw[p.id] = Date.now() + 2600;
      vorigeCp.current[p.id] = cp;
    }
    if (Object.keys(nieuw).length) setDansers((d) => ({ ...d, ...nieuw }));
  }, [lijst]);
  const dansVan = (p: Speler) => ((dansers[p.id] ?? 0) > nu ? p.k.draagt.dans : null);
  const checkpoints = lijst.reduce((n, p) => n + Math.floor(Math.sqrt(p.k.hoogste)), 0);
  const vorig = useRef(checkpoints);
  useEffect(() => {
    if (checkpoints > vorig.current) speel('punt');
    vorig.current = checkpoints;
  }, [checkpoints]);

  // Resultaten in de lokale sessie: de vragen per leerling (aankopen tellen niet).
  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;
  const alsBeurten = (l: readonly LiveAntwoord[]) => l.filter((a) => a.vraagNr < ACTIE_BASIS && a.juist !== null).map((a) => ({ ...a, vraagNr: vraagIndex(a.spelerId, a.vraagNr, vragen.length) }));
  // Hoogstens om de 10 s: het bewaren van de hele sessie wordt duur als er veel antwoorden zijn (op het einde alles).
  const recent = useRef({ spelers, bekend });
  recent.current = { spelers, bekend };
  const laatsteSync = useRef(0);
  const syncTimer = useRef<number | null>(null);
  useEffect(() => () => void (syncTimer.current !== null && window.clearTimeout(syncTimer.current)), []);
  useEffect(() => {
    const doe = () => {
      laatsteSync.current = Date.now();
      const huidig = sessieRef.current;
      const s = synchroniseer(huidig, recent.current.spelers, alsBeurten(recent.current.bekend), huidig.vraagVolgorde);
      if (!beurtenGelijk(s.beurten, huidig.beurten) || s.teams[0].leerlingen.length !== huidig.teams[0].leerlingen.length) onUpdate(s);
    };
    const wacht = laatsteSync.current + SYNC_MS - Date.now();
    if (wacht <= 0) doe();
    else if (syncTimer.current === null)
      syncTimer.current = window.setTimeout(() => {
        syncTimer.current = null;
        doe();
      }, wacht);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spelers, bekend, onUpdate]);

  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const verstreken = server?.vraagStart ? Math.max(0, nu - new Date(server.vraagStart).getTime()) : 0;
  const resterend = sessie.timer ? sessie.timer * 1000 - verstreken : null;

  useMuziek(server?.status === 'lobby' ? 'wacht' : server?.status === 'bezig' ? 'spel' : null);
  const vorigeStatus = useRef(server?.status);
  useEffect(() => {
    if (vorigeStatus.current && server?.status !== vorigeStatus.current) {
      if (server?.status === 'bezig') speel('start');
      if (server?.status === 'einde') speel('fanfare');
    }
    vorigeStatus.current = server?.status;
  }, [server?.status]);

  async function actie(f: () => Promise<void>) {
    setBezig(true);
    setFout(null);
    try {
      await f();
    } catch (e) {
      setFout(e instanceof LiveFout ? e.message : 'Er ging iets mis met de verbinding. Probeer opnieuw.');
    } finally {
      setBezig(false);
    }
  }

  async function einde() {
    await be.wijzigSessie(live.sessieId, { status: 'einde', stand });
    const s = synchroniseer(sessieRef.current, spelers, alsBeurten(bekend), sessie.vraagVolgorde);
    onUpdate(beeindig({ ...s, live: { ...s.live!, eindstand: lijst.map((p) => ({ naam: p.naam, punten: p.k.hoogte, juist: p.k.juist })) } }));
  }

  const afsluiten = async () => {
    onUpdate({ ...sessie, live: { ...live, afgesloten: true } });
    await be.verwijderSessie(live.sessieId);
  };

  // Automatisch stoppen als de tijd om is.
  const gestopt = useRef(false);
  useEffect(() => {
    if (server?.status === 'bezig' && resterend !== null && resterend < -3000 && !gestopt.current) {
      gestopt.current = true;
      void actie(einde);
    }
  });

  if (server === undefined) return <div className="p-10 text-center text-xl text-slate-500">Verbinden met de server…</div>;
  if (server === null) {
    return (
      <div className="mx-auto max-w-xl p-10">
        <Notice tone="warn">Dit spel bestaat niet meer op de server (gewist na 2 dagen of afgesloten). De bewaarde resultaten vind je onder Resultaten.</Notice>
        <Button className="mt-4" onClick={() => onUpdate({ ...beeindig(sessie), live: { ...live, afgesloten: true } })}>
          Toon de bewaarde resultaten
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-6">
      {server.status !== 'einde' && <ReactiesOpBord be={be} sessieId={live.sessieId} />}
      {fout && (
        <div className="mb-3">
          <Notice tone="warn">{fout}</Notice>
        </div>
      )}

      {server.status === 'lobby' && (
        <Wachtruimte
          sessie={sessie}
          spelers={spelers}
          bezig={bezig}
          startTekst="Start de Kwadratentoren"
          onStart={() => actie(() => be.startEscape(live.sessieId))}
          onOntkoppel={(id) => actie(() => be.ontkoppel(id))}
          onWisBijnaam={(id) => actie(() => be.wisBijnaam(id))}
        />
      )}

      {server.status === 'bezig' && (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className={`rounded-2xl px-5 py-2 font-mono text-4xl font-bold ${resterend !== null && resterend < 60000 ? 'bg-red-100 text-red-700' : 'bg-surface'}`}>
              ⏱ {tijdTekst(resterend !== null ? Math.max(0, resterend) : verstreken)}
            </span>
            <span className="text-3xl font-black">🟧 Kwadratentoren</span>
            <span className="ml-auto font-mono text-slate-500">code {live.code}</span>
            <Button variant="primary" disabled={bezig} onClick={() => void bevestig('De Kwadratentoren nu beëindigen?', { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
              ⏹ Beëindigen
            </Button>
          </div>
          <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_20rem]">
            <Toren spelers={lijst} dansVan={dansVan} />
            <Top lijst={lijst} />
          </div>
        </div>
      )}

      {server.status === 'einde' && <Einde sessie={sessie} lijst={lijst} onAfsluiten={afsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />}
    </div>
  );
}

/**
 * Hoe de toren past op het bord: verdiepingen van 10 platformen, maar na een lange les (sterke
 * leerlingen op platform 60, 80 ...) meer platformen per verdieping, zodat iedereen altijd in beeld
 * blijft (hoogstens 5 verdiepingen, nooit scrollen).
 */
export function torenIndeling(max: number): { top: number; per: number; verdiepen: number } {
  const top = Math.max(20, Math.ceil(volgendCheckpoint(max + 1) / 10) * 10);
  const per = top <= 50 ? 10 : Math.ceil(top / 5 / 5) * 5;
  return { top, per, verdiepen: Math.ceil(top / per) };
}

/** De toren: verdiepingen (zigzag naar boven), de checkpoints op de kwadraten, elk poppetje met de naam eronder. */
function Toren({ spelers, dansVan }: { spelers: Speler[]; dansVan: (p: Speler) => string | null | undefined }) {
  const max = Math.max(0, ...spelers.map((p) => p.k.hoogte));
  const { per, verdiepen } = torenIndeling(max);
  const op = (h: number) => spelers.filter((p) => p.k.hoogte === h);
  const grootte = verdiepen <= 2 ? 60 : verdiepen === 3 ? 52 : 44;
  const perPlatform = per <= 10 ? 3 : per <= 15 ? 2 : 1;
  return (
    <div className="flex h-full min-h-[28rem] flex-col gap-1 rounded-3xl bg-gradient-to-b from-indigo-400 via-sky-300 to-orange-300 p-3 shadow-inner" data-toren>
      {Array.from({ length: verdiepen }, (_, i) => verdiepen - 1 - i).map((v) => {
        const platformen = Array.from({ length: per }, (_, i) => v * per + i + 1);
        if (v % 2) platformen.reverse();
        return (
          <div key={v} className="grid min-h-0 flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${per}, minmax(0, 1fr))` }}>
            {platformen.map((h) => (
              <Platform key={h} h={h} spelers={op(h)} grootte={grootte} max={perPlatform} kort={per > 10} dansVan={dansVan} />
            ))}
          </div>
        );
      })}
      <div className="flex min-h-16 flex-wrap items-end gap-x-1 rounded-xl bg-gradient-to-t from-orange-600 to-amber-400 px-3 pt-1" data-platform={0}>
        <span className="mr-2 self-center font-bold text-white">🌋 Start</span>
        {op(0).map((p) => (
          <Poppetje key={p.id} p={p} grootte={grootte} dans={dansVan(p)} />
        ))}
      </div>
    </div>
  );
}

/** Een poppetje op het bord met de naam eronder (zo vindt elke leerling zichzelf). */
function Poppetje({ p, grootte, dans }: { p: Speler; grootte: number; dans?: string | null }) {
  return (
    <span className="pop flex flex-col items-center" style={{ maxWidth: grootte * 1.15 }}>
      <Blokje huid={p.huid} shirt={p.shirt} draagt={p.k.draagt} hoogte={grootte} titel={p.naam} dans={dans} />
      <span className="-mt-1 max-w-full truncate rounded bg-white/85 px-1 text-[11px] leading-4 font-bold text-slate-800">{p.naam}</span>
    </span>
  );
}

function Platform({ h, spelers, grootte, max, kort, dansVan }: { h: number; spelers: Speler[]; grootte: number; max: number; kort: boolean; dansVan: (p: Speler) => string | null | undefined }) {
  const cp = isCheckpoint(h);
  // Wie danst, eerst in beeld; de rest met +n (de namen in de tooltip).
  const gesorteerd = [...spelers].sort((a, b) => Number(!!dansVan(b)) - Number(!!dansVan(a)));
  const toon = gesorteerd.slice(0, max);
  const rest = gesorteerd.slice(max);
  return (
    <div className="flex min-h-0 flex-col justify-end" data-platform={h}>
      <div className="flex items-end justify-center">
        {toon.map((p) => (
          <Poppetje key={p.id} p={p} grootte={grootte} dans={dansVan(p)} />
        ))}
        {rest.length > 0 && (
          <span className="mb-1 self-end rounded-full bg-slate-900/80 px-1.5 text-xs font-bold text-white" title={rest.map((p) => p.naam).join(', ')}>
            +{rest.length}
          </span>
        )}
      </div>
      <div
        className={`mx-0.5 truncate rounded-md border-b-4 text-center font-mono text-xs leading-5 font-bold shadow-md ${cp ? 'border-amber-700 bg-amber-400 text-amber-950' : 'border-slate-600 bg-slate-300 text-slate-700'}`}
      >
        {cp ? (kort ? `🚩${h}` : `🚩 ${h} = ${Math.sqrt(h)}²`) : h}
      </div>
    </div>
  );
}

function Top({ lijst }: { lijst: Speler[] }) {
  return (
    <ol className="space-y-1.5 overflow-y-auto" data-top>
      {lijst.slice(0, 10).map((p, i) => (
        <li key={p.id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-1 shadow-sm">
          <span className="w-7 text-center font-bold text-slate-500">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
          <Blokje huid={p.huid} shirt={p.shirt} draagt={p.k.draagt} hoogte={34} />
          <span className="min-w-0 flex-1 truncate text-lg font-semibold">
            {p.naam}
            {titelVan(p.k.draagt) && <span className="ml-2 rounded-full bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">{titelVan(p.k.draagt)}</span>}
          </span>
          <span className="font-mono text-lg font-bold">{p.k.hoogte}</span>
        </li>
      ))}
      {lijst.length === 0 && <li className="text-slate-500">Nog niemand aangemeld.</li>}
    </ol>
  );
}

function Einde({ sessie, lijst, onAfsluiten, onBewaar, onVerwijder }: { sessie: Sessie; lijst?: Speler[]; onAfsluiten?: () => Promise<void>; onBewaar: () => void; onVerwijder: () => void }) {
  const rijen = lijst?.map((p) => ({ naam: p.naam, punten: p.k.hoogte, juist: p.k.juist, fout: p.k.fout as number | undefined })) ?? (sessie.live?.eindstand ?? []).map((r) => ({ ...r, fout: undefined }));
  return (
    <div className="mx-auto w-full max-w-4xl py-6">
      <div className="text-center text-6xl">🟧🏆</div>
      {lijst && (
        <div className="mt-6 flex items-end justify-center gap-6">
          {[1, 0, 2].map(
            (i) =>
              lijst[i] && (
                <div key={i} className="pop flex w-52 flex-col items-center" style={{ animationDelay: `${(2 - i) * 0.15}s` }}>
                  <Blokje huid={lijst[i].huid} shirt={lijst[i].shirt} draagt={lijst[i].k.draagt} hoogte={i === 0 ? 150 : 115} />
                  <div className="mt-1 text-center text-xl font-bold">{lijst[i].naam}</div>
                  {titelVan(lijst[i].k.draagt) && <div className="rounded-full bg-slate-900 px-3 text-sm font-bold text-white">{titelVan(lijst[i].k.draagt)}</div>}
                  <div className="font-mono text-lg">platform {lijst[i].k.hoogte}</div>
                  <div className={`mt-2 w-full rounded-t-xl bg-amber-400 text-center text-3xl ${['h-28', 'h-20', 'h-12'][i]}`}>{['🥇', '🥈', '🥉'][i]}</div>
                </div>
              ),
          )}
        </div>
      )}
      <table className="mt-8 w-full overflow-hidden rounded-xl bg-surface text-left shadow-sm" data-eindstand>
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Naam</th>
            <th className="px-4 py-2 text-right">Platform</th>
            <th className="px-4 py-2 text-right">Juist</th>
            {lijst && <th className="px-4 py-2 text-right">Fout</th>}
          </tr>
        </thead>
        <tbody>
          {rijen.map((r, i) => (
            <tr key={r.naam} className="border-t border-slate-100">
              <td className="px-4 py-2 font-bold text-slate-400">{i + 1}</td>
              <td className="px-4 py-2 font-medium">{r.naam}</td>
              <td className="px-4 py-2 text-right font-mono font-bold">{r.punten}</td>
              <td className="px-4 py-2 text-right">{r.juist}</td>
              {lijst && <td className="px-4 py-2 text-right">{r.fout}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={() => exporteerSessie(sessie)}>⬇ Resultaten exporteren (Excel)</Button>
        <AfsluitKnoppen serverWissen={onAfsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />
      </div>
    </div>
  );
}
