import { useEffect, useMemo, useRef, useState } from 'react';
import { AfsluitKnoppen } from '../components/AfsluitKnoppen';
import { Button, Notice } from '../components/ui';
import { bevestig } from '../lib/bevestig';
import { exporteerSessie, tijdTekst } from '../lib/exportResults';
import { speel, useMuziek } from '../lib/geluid';
import { stopPython, testPython, warmPython } from '../lib/python';
import { beeindig } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { alsBeurten, beoordeelCode, codeStand, codeStandRijen, type Deelnemer } from './codewedstrijd';
import { backend } from './config';
import { beurtenGelijk, synchroniseer } from './logic';
import { ReactiesOpBord } from './Reacties';
import { LiveFout, type Beoordeling, type LiveAntwoord, type LiveSessie, type LiveSpeler } from './types';
import { Wachtruimte } from './Wachtruimte';
import { useAfstand } from './AfstandBord';

const SYNC_MS = 10_000;
/** Zoveel inzendingen tegelijk testen. */
const TEGELIJK = 2;

type Props = { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void };

/** Codewedstrijd op het bord: wie welke opdracht al oploste. De laptop van de leerkracht test elke inzending. */
export function CodewedstrijdHost(props: Props) {
  if (props.sessie.live!.afgesloten) return <Einde sessie={props.sessie} onBewaar={props.onBewaar} onVerwijder={props.onVerwijder} />;
  return <Actief {...props} />;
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
  // Afstandsbediening: pauzeren kan altijd tijdens het spel.
  useAfstand({}, {}, server);
  useEffect(() => be.volgSpelers(live.sessieId, setSpelers), [be, live.sessieId]);
  useEffect(() => be.volgAntwoorden(live.sessieId, setAntwoorden), [be, live.sessieId]);
  // Python alvast laden (dat duurt een paar seconden), en alles stoppen na het spel of bij het verlaten.
  const pythonNodig = server?.status === 'lobby' || server?.status === 'bezig';
  useEffect(() => {
    if (!pythonNodig) return;
    warmPython();
    return () => stopPython();
  }, [pythonNodig]);

  const opdrachten = useMemo(() => sessie.vraagVolgorde.map((id) => sessie.vragen.find((v) => v.id === id)).filter((v): v is Vraag => !!v), [sessie.vraagVolgorde, sessie.vragen]);
  // Al beslist maar nog niet terug van de server: niet opnieuw testen.
  const beslist = useRef(new Map<string, Beoordeling>());
  const [ronde, setRonde] = useState(0);
  const bekend = useMemo(
    () =>
      antwoorden.map((a) => {
        const b = a.juist === null ? beslist.current.get(a.id) : undefined;
        return b ? { ...a, juist: b.juist, punten: b.punten, beloning: b.beloning ?? null } : a;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [antwoorden, ronde],
  );

  // Nakijken: de oudste inzendingen eerst, elk in een eigen Python.
  const bezigMet = useRef(new Set<string>());
  const wachtrij = bekend.filter((a) => a.juist === null).sort((a, b) => a.tijdMs - b.tijdMs);
  const wachtSleutel = wachtrij.map((a) => a.id).join(',');
  useEffect(() => {
    if (server?.status !== 'bezig') return;
    for (const a of wachtrij) {
      if (bezigMet.current.size >= TEGELIJK) break;
      if (bezigMet.current.has(a.id)) continue;
      bezigMet.current.add(a.id);
      void kijkNa(a).finally(() => {
        bezigMet.current.delete(a.id);
        setRonde((r) => r + 1);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wachtSleutel, server?.status, ronde]);

  async function kijkNa(a: LiveAntwoord) {
    const code = opdrachten[a.vraagNr]?.code;
    try {
      let b: Beoordeling;
      if (!code) b = { id: a.id, juist: false, punten: 0, beloning: JSON.stringify({ fout: 'Deze opdracht bestaat niet.', r: [], v: { ok: 0, van: 0 } }) };
      else {
        const uitslag = await testPython(a.antwoord, code.functie, code.tests);
        const { juist, beloning } = beoordeelCode(uitslag, code.tests);
        b = { id: a.id, juist, punten: juist ? 1 : 0, beloning };
      }
      await be.beoordeel(live.sessieId, [b]);
      beslist.current.set(a.id, b);
      if (b.juist) speel('punt');
      setFout(null);
    } catch (e) {
      setFout(e instanceof LiveFout ? e.message : e instanceof Error && /python|pyodide|wasm/i.test(e.message) ? `Python kon niet starten op deze laptop (${e.message}).` : 'Nakijken mislukt; nieuwe poging binnen enkele seconden.');
      await new Promise((r) => window.setTimeout(r, 3000));
    }
  }

  const lijst = useMemo(() => codeStand(spelers, bekend), [spelers, bekend]);

  // De stand naar de laptops (enkel als ze verandert).
  const stand = codeStandRijen(lijst);
  const standJson = JSON.stringify(stand);
  useEffect(() => {
    if (server?.status !== 'bezig') return;
    void be.wijzigSessie(live.sessieId, { stand }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [standJson, server?.status]);

  // Resultaten in de lokale sessie (hoogstens om de 10 s: een lange les heeft veel inzendingen).
  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;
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

  useMuziek(server?.status === 'lobby' ? 'wacht' : null);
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
    onUpdate(beeindig({ ...s, live: { ...s.live!, eindstand: lijst.map((d) => ({ naam: d.naam, punten: d.opgelost.size, juist: d.opgelost.size, fout: d.pogingen - d.opgelost.size })) } }));
  }

  const afsluiten = async () => {
    onUpdate({ ...sessie, live: { ...live, afgesloten: true } });
    await be.verwijderSessie(live.sessieId);
  };

  // Automatisch stoppen als de tijd om is.
  const gestopt = useRef(false);
  useEffect(() => {
    if (server?.status === 'bezig' && resterend !== null && resterend < -3000 && !server.pauze && !gestopt.current) {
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
          startTekst="Start de Codewedstrijd"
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
            <span className="text-3xl font-black">🐍 Codewedstrijd</span>
            {wachtrij.length > 0 && (
              <span className="text-lg text-slate-600" data-wachtrij>
                ⏳ {wachtrij.length} {wachtrij.length === 1 ? 'inzending' : 'inzendingen'} testen…
              </span>
            )}
            <span className="ml-auto font-mono text-slate-500">code {live.code}</span>
            <Button variant="primary" disabled={bezig} onClick={() => void bevestig('De Codewedstrijd nu beëindigen?', { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
              ⏹ Beëindigen
            </Button>
          </div>
          <Overzicht lijst={lijst} aantal={opdrachten.length} />
        </div>
      )}

      {server.status === 'einde' && <Einde sessie={sessie} lijst={lijst} onAfsluiten={afsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />}
    </div>
  );
}

/** Per leerling en opdracht: opgelost (✓), geprobeerd (✗) of nog niet. */
function Overzicht({ lijst, aantal }: { lijst: Deelnemer[]; aantal: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-surface shadow-sm">
      <table className="w-full text-left" data-overzicht>
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="w-12 px-3 py-2">#</th>
            <th className="px-3 py-2">Naam</th>
            {Array.from({ length: aantal }, (_, i) => (
              <th key={i} className="w-12 px-1 py-2 text-center">
                {i + 1}
              </th>
            ))}
            <th className="w-24 px-3 py-2 text-right">Opgelost</th>
          </tr>
        </thead>
        <tbody>
          {lijst.map((d, i) => (
            <tr key={d.id} className="border-t border-slate-100" data-deelnemer={d.naam}>
              <td className="px-3 py-1.5 font-bold text-slate-500">{d.opgelost.size ? (['🥇', '🥈', '🥉'][i] ?? i + 1) : ''}</td>
              <td className="max-w-64 truncate px-3 py-1.5 text-lg font-semibold">{d.naam}</td>
              {Array.from({ length: aantal }, (_, nr) => (
                <td key={nr} className="px-1 py-1.5 text-center">
                  {d.opgelost.has(nr) ? (
                    <span className="inline-block w-9 rounded-md bg-emerald-500 font-bold text-white">✓</span>
                  ) : d.geprobeerd.has(nr) ? (
                    <span className="inline-block w-9 rounded-md bg-amber-200 text-amber-900">…</span>
                  ) : (
                    <span className="inline-block w-9 rounded-md bg-slate-100 text-slate-300">·</span>
                  )}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-mono text-xl font-bold">{d.opgelost.size}</td>
            </tr>
          ))}
          {lijst.length === 0 && (
            <tr>
              <td colSpan={aantal + 3} className="px-3 py-4 text-slate-500">
                Nog niemand aangemeld.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Einde({ sessie, lijst, onAfsluiten, onBewaar, onVerwijder }: { sessie: Sessie; lijst?: Deelnemer[]; onAfsluiten?: () => Promise<void>; onBewaar: () => void; onVerwijder: () => void }) {
  const rijen: { naam: string; punten: number; fout?: number }[] = lijst?.map((d) => ({ naam: d.naam, punten: d.opgelost.size, fout: d.pogingen - d.opgelost.size })) ?? sessie.live?.eindstand ?? [];
  return (
    <div className="mx-auto w-full max-w-4xl py-6">
      <div className="text-center text-6xl">🐍🏆</div>
      <div className="mt-6 flex items-end justify-center gap-6">
        {[1, 0, 2].map(
          (i) =>
            rijen[i] &&
            rijen[i].punten > 0 && (
              <div key={i} className="pop flex w-52 flex-col items-center" style={{ animationDelay: `${(2 - i) * 0.15}s` }}>
                <div className="text-center text-xl font-bold">{rijen[i].naam}</div>
                <div className="font-mono text-lg">{rijen[i].punten} opgelost</div>
                <div className={`mt-2 w-full rounded-t-xl bg-amber-400 text-center text-3xl ${['h-28', 'h-20', 'h-12'][i]}`}>{['🥇', '🥈', '🥉'][i]}</div>
              </div>
            ),
        )}
      </div>
      <table className="mt-8 w-full overflow-hidden rounded-xl bg-surface text-left shadow-sm" data-eindstand>
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Naam</th>
            <th className="px-4 py-2 text-right">Opgelost</th>
            <th className="px-4 py-2 text-right">Foute pogingen</th>
          </tr>
        </thead>
        <tbody>
          {rijen.map((r, i) => (
            <tr key={r.naam} className="border-t border-slate-100">
              <td className="px-4 py-2 font-bold text-slate-400">{i + 1}</td>
              <td className="px-4 py-2 font-medium">{r.naam}</td>
              <td className="px-4 py-2 text-right font-mono font-bold">{r.punten}</td>
              <td className="px-4 py-2 text-right">{r.fout ?? ''}</td>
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
