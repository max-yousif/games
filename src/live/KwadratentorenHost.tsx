import { useEffect, useMemo, useRef, useState } from 'react';
import { AfsluitKnoppen } from '../components/AfsluitKnoppen';
import { Button, Notice } from '../components/ui';
import { bevestig } from '../lib/bevestig';
import { exporteerSessie, tijdTekst } from '../lib/exportResults';
import { speel, useMuziek } from '../lib/geluid';
import { beeindig } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { Blokje } from './Blokje';
import { ACTIE_BASIS } from './codekraker';
import { backend } from './config';
import { basisUiterlijk, isWeg, WEG_STRAF, eindGoud, kwadraatVraag, metStrafpunten, scoreVan, GELUID_EFFECT, GOUD_MS, goudNu, isCheckpoint, itemVan, klimmerUit, kwadraatBeoordelingen, rangschik, REEKS, titelVan, volgendCheckpoint, type Klimmer } from './kwadratentoren';
import { Wachtruimte } from './Wachtruimte';
import { beurtenGelijk, schermNaam, synchroniseer } from './logic';
import { ReactiesOpBord } from './Reacties';
import { LiveFout, type Beoordeling, type LiveAntwoord, type LiveSessie, type LiveSpeler, type StandRij } from './types';
import { useNakijken } from './useNakijken';
import { useAfstand } from './AfstandBord';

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
  // Afstandsbediening: pauzeren kan altijd tijdens het spel.
  useAfstand({}, {}, server);
  useEffect(() => be.volgSpelers(live.sessieId, setSpelers), [be, live.sessieId]);
  useEffect(() => be.volgAntwoorden(live.sessieId, setAntwoorden), [be, live.sessieId]);

  // De gouden minuten die de leerkracht zelf startte en de laatste minuut (die na 15 en 30 minuten
  // zitten in de spelregels).
  const goud = useMemo(() => [...(live.kwadraatGoud ?? []), ...eindGoud(sessie.timer)], [live.kwadraatGoud, sessie.timer]);
  const goudSleutel = JSON.stringify(goud);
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

  useNakijken(() => (server?.status === 'bezig' ? kwadraatBeoordelingen(vragen, bekend, goud) : []), [bekend, server?.status], { be, sessieId: live.sessieId, setFout, beslist });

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
      const sleutel = `${l.length}:${nagekeken}:${goudSleutel}`;
      const oud = klimCache.current.get(id);
      if (oud?.sleutel === sleutel) return oud.k;
      const k = klimmerUit(l, goud);
      klimCache.current.set(id, { sleutel, k });
      return k;
    };
    return rangschik(spelers.map((s) => ({ id: s.id, naam: schermNaam(s), k: klimmer(s.id), ...basisUiterlijk(s.id) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bekend, spelers, goudSleutel]);

  // De extra gouden minuten naar de laptops (die rekenen er zelf mee).
  useEffect(() => {
    if (server?.status !== 'bezig' || !goud.length) return;
    void be.wijzigSessie(live.sessieId, { oplossing: { juisteOptie: null, antwoord: '', uitleg: '', kwadraat: { goud } } }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goudSleutel, server?.status]);

  // De stand naar de laptops (enkel als ze verandert): hoogte, juist en fouten.
  const stand: StandRij[] = lijst.map((p) => ({ id: p.id, naam: p.naam, punten: p.k.hoogte, juist: p.k.juist }));
  const standJson = JSON.stringify(stand);
  useEffect(() => {
    if (server?.status !== 'bezig') return;
    void be.wijzigSessie(live.sessieId, { stand }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [standJson, server?.status]);

  // Wie een nieuw checkpoint haalt: het dansje en het geluid dat hij kocht (alle geluiden tegelijk:
  // daar betalen ze voor), anders een muntje. Plus het nieuws: checkpoints, reeksen en aankopen.
  const [dansers, setDansers] = useState<Record<string, number>>({});
  const [nieuws, setNieuws] = useState<{ id: number; tekst: string }[]>([]);
  const vorigeStaat = useRef<Record<string, { cp: number; reeks: number; bezit: number; weg: number }>>({});
  const nieuwsNr = useRef(0);
  useEffect(() => {
    const dans: Record<string, number> = {};
    const berichten: string[] = [];
    let muntje = false;
    let kassa = false;
    for (const p of lijst) {
      const cp = Math.floor(Math.sqrt(p.k.hoogste));
      const oud = vorigeStaat.current[p.id];
      vorigeStaat.current[p.id] = { cp, reeks: p.k.reeks, bezit: p.k.bezit.length, weg: p.k.weg };
      if (!oud) continue;
      if (cp > oud.cp) {
        berichten.push(`🚩 ${p.naam} haalde checkpoint ${cp * cp} = ${cp}²!`);
        if (p.k.draagt.dans) dans[p.id] = Date.now() + 2600;
        const effect = p.k.draagt.geluid ? GELUID_EFFECT[p.k.draagt.geluid] : undefined;
        if (effect) speel(effect);
        else muntje = true;
      }
      if (p.k.weg > oud.weg) berichten.push(`🙈 ${p.naam} verliet het spel: −${WEG_STRAF} platformen`);
      if (p.k.reeks > oud.reeks && p.k.reeks >= REEKS && p.k.reeks % 5 === 0) berichten.push(`🔥 ${p.naam}: ${p.k.reeks} juist op rij!`);
      if (p.k.bezit.length > oud.bezit) {
        const item = itemVan(p.k.bezit.at(-1)!);
        kassa = true;
        if (item) berichten.push(`🛒 ${p.naam} kocht ${item.icoon ? `${item.icoon} ` : ''}${item.naam}`);
      }
    }
    if (muntje) speel('punt');
    if (kassa) speel('kassa');
    if (Object.keys(dans).length) setDansers((d) => ({ ...d, ...dans }));
    if (berichten.length) setNieuws((n) => [...berichten.map((tekst) => ({ id: ++nieuwsNr.current, tekst })).reverse(), ...n].slice(0, 6));
  }, [lijst]);
  const dansVan = (p: Speler) => ((dansers[p.id] ?? 0) > nu ? p.k.draagt.dans : null);

  // Resultaten in de lokale sessie: de vragen per leerling (aankopen tellen niet).
  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;
  // Elke tweede fout van een leerling kost 1 punt in de resultaten (tegen gokken).
  const alsBeurten = (l: readonly LiveAntwoord[]) => metStrafpunten(l.filter((a) => a.vraagNr < ACTIE_BASIS && a.juist !== null)).map((a) => ({ ...a, vraagNr: kwadraatVraag(a.spelerId, a.vraagNr, vragen) }));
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
  // Gouden minuut: nu bezig? (automatisch na 15 en 30 minuten, of gestart met de knop)
  const goudBezig = server?.status === 'bezig' ? goudNu(verstreken, goud) : null;
  const wasGoud = useRef(false);
  useEffect(() => {
    if (goudBezig && !wasGoud.current) speel('fanfare');
    wasGoud.current = !!goudBezig;
  }, [goudBezig]);
  // Starten net na het laatste antwoord dat de server al mat (de tijden van de antwoorden komen van de
  // server, niet van de klok van dit bord): zo telt een antwoord van vóór de klik nooit dubbel.
  const startGoud = () => {
    const laatsteTijd = bekend.reduce((m, a) => Math.max(m, a.tijdMs), -1);
    const van = laatsteTijd >= 0 ? laatsteTijd + 1 : verstreken;
    onUpdate({ ...sessieRef.current, live: { ...sessieRef.current.live!, kwadraatGoud: [...(sessieRef.current.live!.kwadraatGoud ?? []), [van, van + GOUD_MS]] } });
  };

  useMuziek(server?.status === 'lobby' ? 'wacht' : server?.status === 'bezig' ? 'spel' : null);
  const vorigeStatus = useRef(server?.status);
  useEffect(() => {
    if (vorigeStatus.current && server?.status !== vorigeStatus.current) {
      if (server?.status === 'bezig') speel('start');
      if (server?.status === 'einde') speel('fanfare');
    }
    vorigeStatus.current = server?.status;
  }, [server?.status]);

  // Wie het spel verliet: de leerkracht beslist (−WEG_STRAF platformen of geen straf).
  const wegOpen = bekend.filter((a) => a.juist === null && isWeg(a.antwoord)).sort((a, b) => a.tijdMs - b.tijdMs);
  const beslisWeg = (a: LiveAntwoord, straffen: boolean) =>
    actie(async () => {
      const b: Beoordeling = { id: a.id, juist: straffen, punten: 0 };
      await be.beoordeel(live.sessieId, [b]);
      beslist.current.set(a.id, b);
    });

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
    onUpdate(beeindig({ ...s, live: { ...s.live!, eindstand: lijst.map((p) => ({ naam: p.naam, punten: p.k.hoogte, juist: p.k.juist, fout: p.k.fout })) } }));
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

  // Afstandsbediening: gouden minuut, straffen en beëindigen.
  const afstandActies: Record<string, () => unknown> = {};
  const afstandKnop = (id: string, f: () => unknown) => {
    afstandActies[id] = () => !bezig && f();
    return id;
  };
  useAfstand(
    server?.status === 'bezig'
      ? {
          kop: goudBezig ? '⭐ Gouden minuut' : `${spelers.filter((s) => s.verbonden).length} klimmers`,
          info: lijst.slice(0, 3).map((p, i) => `${i + 1}. ${p.naam}: ${p.k.hoogte}`),
          tot: resterend !== null && server.vraagStart ? new Date(server.vraagStart).getTime() + sessie.timer! * 1000 : null,
          vanaf: resterend === null && server.vraagStart ? new Date(server.vraagStart).getTime() : null,
          knoppen: [
            ...(goudBezig ? [] : [{ id: afstandKnop(`goud:${goud.length}`, startGoud), tekst: '⭐ Gouden minuut' }]),
            { id: afstandKnop('einde', () => actie(einde)), tekst: '⏹ Beëindigen', soort: 'gevaar' as const, bevestig: 'De Kwadratentoren nu beëindigen?' },
          ],
          rijenTitel: wegOpen.length ? 'Verliet het spel' : undefined,
          rijen: wegOpen.flatMap((a) => {
            const p = lijst.find((x) => x.id === a.spelerId);
            return p
              ? [
                  {
                    id: a.id,
                    tekst: `🙈 ${p.naam}${p.k.weg > 0 ? ` (al ${p.k.weg}×)` : ''}: −${WEG_STRAF} platformen?`,
                    knoppen: [
                      { id: afstandKnop(`straf:${a.id}`, () => beslisWeg(a, true)), tekst: 'Straf', soort: 'primair' as const },
                      { id: afstandKnop(`geen:${a.id}`, () => beslisWeg(a, false)), tekst: 'Geen straf' },
                    ],
                  },
                ]
              : [];
          }),
        }
      : {},
    afstandActies,
  );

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
          {wegOpen.map((a) => {
            const p = lijst.find((x) => x.id === a.spelerId);
            if (!p) return null;
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-2 text-red-900" data-weg-beslis>
                <span className="text-lg">
                  🙈 <strong>{p.naam}</strong> verliet het spel{p.k.weg > 0 ? ` (al ${p.k.weg}× gestraft)` : ''}. Straf: −{WEG_STRAF} platformen?
                </span>
                <span className="ml-auto flex gap-2">
                  <Button variant="primary" disabled={bezig} onClick={() => void beslisWeg(a, true)}>
                    Straf geven
                  </Button>
                  <Button disabled={bezig} onClick={() => void beslisWeg(a, false)}>
                    Geen straf
                  </Button>
                </span>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-4">
            <span className={`rounded-2xl px-5 py-2 font-mono text-4xl font-bold ${resterend !== null && resterend < 60000 ? 'bg-red-100 text-red-700' : 'bg-surface'}`}>
              ⏱ {tijdTekst(resterend !== null ? Math.max(0, resterend) : verstreken)}
            </span>
            <span className="text-3xl font-black">🟧 Kwadratentoren</span>
            <span className="ml-auto font-mono text-slate-500">code {live.code}</span>
            {/* Een onopvallend sterretje: de klas hoeft niet te zien dat de leerkracht een gouden minuut kan starten. */}
            <button
              type="button"
              disabled={!!goudBezig}
              onClick={startGoud}
              className="cursor-pointer px-1 text-lg text-slate-400 opacity-40 hover:opacity-100 disabled:cursor-default disabled:opacity-10"
              aria-label="Gouden minuut"
              data-goud-knop
            >
              ☆
            </button>
            <Button variant="primary" disabled={bezig} onClick={() => void bevestig('De Kwadratentoren nu beëindigen?', { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
              ⏹ Beëindigen
            </Button>
          </div>
          {goudBezig && (
            <div className="pop rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 px-6 py-2 text-center text-3xl font-black text-amber-950 shadow-md" data-goud>
              ⭐ GOUDEN MINUUT: dubbele wortels! <span className="font-mono">{Math.max(0, Math.ceil((goudBezig[1] - verstreken) / 1000))} s</span>
            </div>
          )}
          <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_20rem]">
            <Toren spelers={lijst} dansVan={dansVan} />
            <div className="flex min-h-0 flex-col gap-3">
              <Top lijst={lijst} />
              {nieuws.length > 0 && (
                <ul className="space-y-1 rounded-2xl bg-gray-900 p-3 text-sm text-white shadow-sm" data-nieuws>
                  {nieuws.map((n, i) => (
                    <li key={n.id} className={`pop truncate ${i === 0 ? 'font-semibold text-amber-300' : 'opacity-80'}`}>
                      {n.tekst}
                    </li>
                  ))}
                </ul>
              )}
            </div>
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
      <span className="-mt-1 max-w-full truncate rounded bg-black/75 px-1 text-[11px] leading-4 font-bold text-white">
        {p.k.reeks >= REEKS && '🔥'}
        {p.k.weg > 0 && `🙈${p.k.weg} `}
        {p.naam}
      </span>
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
          <span className="mb-1 self-end rounded-full bg-black/75 px-1.5 text-xs font-bold text-white" title={rest.map((p) => p.naam).join(', ')}>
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
    <ol className="min-h-0 space-y-1.5 overflow-y-auto" data-top>
      {lijst.slice(0, 8).map((p, i) => (
        <li key={p.id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-1 shadow-sm">
          <span className="w-7 text-center font-bold text-slate-500">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
          <Blokje huid={p.huid} shirt={p.shirt} draagt={p.k.draagt} hoogte={34} />
          <span className="min-w-0 flex-1 truncate text-lg font-semibold">
            {p.naam}
            {titelVan(p.k.draagt) && <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-black">{titelVan(p.k.draagt)}</span>}
          </span>
          {p.k.reeks >= REEKS && (
            <span className="text-sm font-bold text-orange-600" title="juist op rij">
              🔥{p.k.reeks}
            </span>
          )}
          <span className="font-mono text-lg font-bold">{p.k.hoogte}</span>
        </li>
      ))}
      {lijst.length === 0 && <li className="text-slate-500">Nog niemand aangemeld.</li>}
    </ol>
  );
}

function Einde({ sessie, lijst, onAfsluiten, onBewaar, onVerwijder }: { sessie: Sessie; lijst?: Speler[]; onAfsluiten?: () => Promise<void>; onBewaar: () => void; onVerwijder: () => void }) {
  const rijen = lijst?.map((p) => ({ naam: p.naam, punten: p.k.hoogte, juist: p.k.juist, fout: p.k.fout as number | undefined })) ?? sessie.live?.eindstand ?? [];
  const metFout = rijen.some((r) => r.fout !== undefined);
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
                  {titelVan(lijst[i].k.draagt) && <div className="rounded-full bg-amber-400 px-3 text-sm font-bold text-black">{titelVan(lijst[i].k.draagt)}</div>}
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
            {metFout && <th className="px-4 py-2 text-right">Fout</th>}
            {metFout && (
              <th className="px-4 py-2 text-right" title="Juist min 1 per 2 foute antwoorden">
                Score
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rijen.map((r, i) => (
            <tr key={r.naam} className="border-t border-slate-100">
              <td className="px-4 py-2 font-bold text-slate-400">{i + 1}</td>
              <td className="px-4 py-2 font-medium">{r.naam}</td>
              <td className="px-4 py-2 text-right font-mono font-bold">{r.punten}</td>
              <td className="px-4 py-2 text-right">{r.juist}</td>
              {metFout && <td className="px-4 py-2 text-right">{r.fout}</td>}
              {metFout && <td className="px-4 py-2 text-right font-semibold">{r.fout !== undefined ? scoreVan({ juist: r.juist, fout: r.fout }) : ''}</td>}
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
