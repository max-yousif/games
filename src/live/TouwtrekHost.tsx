import { useEffect, useMemo, useRef, useState } from 'react';
import { TeamTeken } from '../components/Schijf';
import { AfsluitKnoppen } from '../components/AfsluitKnoppen';
import { Button, Notice } from '../components/ui';
import { bevestig } from '../lib/bevestig';
import { exporteerSessie } from '../lib/exportResults';
import { speel, useMuziek } from '../lib/geluid';
import { shuffle } from '../lib/random';
import { beeindig } from '../lib/session';
import type { Sessie } from '../lib/types';
import { vraagIndex } from './codekraker';
import { backend } from './config';
import { Wachtruimte } from './Wachtruimte';
import { beurtenGelijk, schermNaam, synchroniseer } from './logic';
import { ReactiesOpBord } from './Reacties';
import { Touw } from './Touw';
import { aantalTouwTeams, DREMPEL, KEUZE_NR, positie, rustIn, schema, teamStand, touwBeoordelingen, TOUW_TEAMS, winnaarVan, type RondeUitslag, type TeamStand, type TouwLive } from './touwtrek';
import { maxPerTeam, verwerkKeuzes, vulAan } from './teamkeuze';
import { LiveFout, type Beoordeling, type LiveAntwoord, type LiveSessie, type LiveSpeler, type StandRij } from './types';

type Props = { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void };
type Toestand = NonNullable<NonNullable<Sessie['live']>['touwtrek']>;

/** Teams maken uit wie verbonden is: groepjes van 2 of 3, willekeurig. */
export function maakTouwTeams(spelerIds: readonly string[], groep: number): Record<string, number> {
  const aantal = aantalTouwTeams(spelerIds.length, groep);
  return Object.fromEntries(shuffle(spelerIds).map((id, i) => [id, i % aantal]));
}

const aantalTeamsVan = (t: Toestand) => t.aantalTeams ?? Math.max(2, ...Object.values(t.teamVan).map((x) => x + 1));

export function TouwtrekHost(props: Props) {
  if (props.sessie.live!.afgesloten) return <TouwtrekEinde sessie={props.sessie} onBewaar={props.onBewaar} onVerwijder={props.onVerwijder} />;
  return <TouwtrekActief {...props} />;
}

function TouwtrekActief({ sessie, onUpdate, onBewaar, onVerwijder }: Props) {
  const live = sessie.live!;
  const be = backend(live.backend);
  const t: Toestand = live.touwtrek ?? { teamVan: {}, groep: 2, ronde: -1, fase: 'wacht', uitslagen: [] };
  const [server, setServer] = useState<LiveSessie | null | undefined>(undefined);
  const [spelers, setSpelers] = useState<LiveSpeler[]>([]);
  const [antwoorden, setAntwoorden] = useState<LiveAntwoord[]>([]);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  useEffect(() => be.volgSessie(live.sessieId, setServer), [be, live.sessieId]);
  useEffect(() => be.volgSpelers(live.sessieId, setSpelers), [be, live.sessieId]);
  useEffect(() => be.volgAntwoorden(live.sessieId, setAntwoorden), [be, live.sessieId]);

  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;
  const bewaar = (nieuw: Partial<Toestand>) => {
    const s = sessieRef.current;
    const oud = s.live!.touwtrek ?? t;
    const ns = { ...s, live: { ...s.live!, touwtrek: { ...oud, ...nieuw } } };
    sessieRef.current = ns;
    onUpdate(ns);
  };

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

  // Wie later binnenkomt, gaat naar het kleinste team.
  const aantalTeams = aantalTeamsVan(t);
  const keuzeMax = maxPerTeam(spelers.filter((s) => s.verbonden).length, aantalTeams);
  useEffect(() => {
    if (t.fase === 'wacht' || t.fase === 'teamkeuze') return;
    const nieuw = spelers.filter((s) => s.verbonden && !(s.id in t.teamVan));
    if (!nieuw.length) return;
    const teamVan = { ...t.teamVan };
    for (const s of nieuw) {
      const grootte = Array.from({ length: aantalTeams }, (_, i) => Object.values(teamVan).filter((x) => x === i).length);
      teamVan[s.id] = grootte.indexOf(Math.min(...grootte));
    }
    bewaar({ teamVan });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spelers, t.fase]);

  // Wat al beslist is, niet opnieuw nakijken (de database kan even achterlopen).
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

  const rondes = useMemo(() => schema(aantalTeams), [aantalTeams]);
  const duels = t.ronde >= 0 ? (rondes[t.ronde] ?? []) : [];
  const vragen = sessie.vragen.length ? sessie.vraagVolgorde.map((id) => sessie.vragen.find((v) => v.id === id)!).filter(Boolean) : [];
  const verbondenIn = (team: number) => spelers.filter((s) => s.verbonden && t.teamVan[s.id] === team).length;
  const posities = duels.map((d) => positie(d, t.ronde, bekend));

  // Nakijken: elk antwoord meteen; enkel tijdens een ronde trekt het aan het touw.
  const nakijken = useRef(false);
  const [beurt, setBeurt] = useState(0);
  useEffect(() => {
    if (server?.status !== 'bezig' || nakijken.current) return;
    // Teamkeuze: in volgorde van binnenkomen; een vol team wordt geweigerd (de leerling kiest opnieuw).
    const keuzes = bekend.filter((a) => a.vraagNr === KEUZE_NR && a.juist === null).sort((a, b) => a.tijdMs - b.tijdMs);
    let keuzeItems: Beoordeling[] = [];
    if (keuzes.length) {
      const { teamVan } = verwerkKeuzes(t.teamVan, t.fase === 'teamkeuze' ? keuzes.map((a) => ({ spelerId: a.spelerId, team: Number(a.antwoord) })) : [], aantalTeams, keuzeMax);
      keuzeItems = keuzes.map((a) => ({ id: a.id, juist: teamVan[a.spelerId] !== undefined && t.fase === 'teamkeuze', punten: 0 }));
      if (Object.keys(teamVan).length !== Object.keys(t.teamVan).length) bewaar({ teamVan });
    }
    const items = [...keuzeItems, ...touwBeoordelingen({ vragen, antwoorden: bekend, teamVan: t.teamVan, grootte: verbondenIn, ronde: t.fase === 'spel' ? t.ronde : null, duels })];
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
        setBeurt((x) => x + 1);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bekend, server?.status, t.fase, t.ronde, beurt]);

  // Klok en einde van de ronde: tijd om, of alle duels beslist.
  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const resterend = t.fase === 'spel' && t.eindeOm ? Math.max(0, t.eindeOm - nu) : null;
  const alleBeslist = duels.length > 0 && posities.every((p) => Math.abs(p) >= DREMPEL);
  const gewonnenVoor = useRef(new Set<string>());
  useEffect(() => {
    duels.forEach((_, i) => {
      const sleutel = `${t.ronde}:${i}`;
      if (Math.abs(posities[i]) >= DREMPEL && !gewonnenVoor.current.has(sleutel)) {
        gewonnenVoor.current.add(sleutel);
        speel('juist');
      }
    });
  });
  useEffect(() => {
    if (t.fase !== 'spel' || !(alleBeslist || (resterend !== null && resterend <= 0))) return;
    const uitslag: RondeUitslag = { ronde: t.ronde, duels: duels.map((d, i) => ({ ...d, pos: posities[i], winnaar: winnaarVan(d, posities[i], true) })) };
    bewaar({ fase: 'pauze', eindeOm: undefined, uitslagen: [...t.uitslagen.filter((u) => u.ronde !== t.ronde), uitslag] });
    speel('fanfare');
  });

  const stand = useMemo(() => teamStand(aantalTeams, t.uitslagen), [aantalTeams, t.uitslagen]);
  const namenIn = (team: number) => spelers.filter((s) => t.teamVan[s.id] === team).map(schermNaam);

  // Naar de laptops: de ronde, de touwen en de stand; per leerling het team.
  const touwLive: TouwLive = {
    versie: 1,
    ronde: t.ronde,
    aantalRondes: rondes.length,
    fase: t.fase,
    ...(t.fase === 'teamkeuze' ? { keuze: { max: keuzeMax, leden: Array.from({ length: aantalTeams }, (_, i) => spelers.filter((s) => t.teamVan[s.id] === i).map((s) => ({ id: s.id, naam: schermNaam(s) }))) } } : {}),
    ...(t.eindeOm ? { eindeOm: t.eindeOm } : {}),
    duels: duels.map((d, i) => {
      const u = t.uitslagen.find((x) => x.ronde === t.ronde)?.duels[i];
      return { ...d, pos: u?.pos ?? posities[i], winnaar: u ? u.winnaar : winnaarVan(d, posities[i], false), klaar: !!u || Math.abs(posities[i]) >= DREMPEL };
    }),
    rust: t.ronde >= 0 ? rustIn(duels, aantalTeams) : [],
    // De stand enkel als ze verandert (in de pauze): elk bericht gaat naar elke laptop.
    ...(t.fase === 'spel' ? {} : { stand }),
  };
  const standRijen: StandRij[] = spelers
    .filter((s) => s.id in t.teamVan)
    .map((s) => ({
      id: s.id,
      naam: schermNaam(s),
      team: t.teamVan[s.id],
      punten: stand.find((x) => x.team === t.teamVan[s.id])?.punten ?? 0,
      juist: 0,
    }));
  const liveJson = JSON.stringify([touwLive, standRijen]);
  const verstuurd = useRef('');
  useEffect(() => {
    if (!server || server.status !== 'bezig' || liveJson === verstuurd.current) return;
    verstuurd.current = liveJson;
    void be.wijzigSessie(live.sessieId, { stand: standRijen, oplossing: { juisteOptie: null, antwoord: '', uitleg: '', touwtrek: touwLive } }).catch(() => (verstuurd.current = ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveJson, server?.status]);

  // Resultaten in de lokale sessie (per leerling: juist en fout per vraag).
  useEffect(() => {
    const huidig = sessieRef.current;
    const n = huidig.vraagVolgorde.length;
    const s = synchroniseer(
      huidig,
      spelers,
      bekend.filter((a) => a.juist !== null && a.vraagNr !== KEUZE_NR).map((a) => ({ ...a, vraagNr: vraagIndex(a.spelerId, a.vraagNr, n) })),
      huidig.vraagVolgorde,
    );
    if (!beurtenGelijk(s.beurten, huidig.beurten) || s.teams[0].leerlingen.length !== huidig.teams[0].leerlingen.length) onUpdate({ ...s, live: { ...s.live!, touwtrek: huidig.live?.touwtrek } });
  }, [spelers, bekend, onUpdate]);

  useMuziek(server?.status === 'lobby' ? 'wacht' : server?.status === 'bezig' && t.fase === 'spel' ? 'spel' : null);

  function start() {
    void actie(async () => {
      const ids = spelers.filter((s) => s.verbonden).map((s) => s.id);
      if (t.zelfKiezen) {
        // Eerst kiezen de leerlingen hun team (het spel loopt al op de server, de rondes nog niet).
        await be.startEscape(live.sessieId);
        bewaar({ teamVan: {}, aantalTeams: aantalTouwTeams(ids.length, t.groep), ronde: -1, fase: 'teamkeuze', uitslagen: [] });
        return;
      }
      const teamVan = maakTouwTeams(ids, t.groep);
      await be.startEscape(live.sessieId);
      bewaar({ teamVan, ronde: 0, fase: 'spel', eindeOm: Date.now() + (server?.touwtrek?.rondeSec ?? 180) * 1000, uitslagen: [] });
      speel('start');
    });
  }

  const vulRestAan = () => bewaar({ teamVan: vulAan(t.teamVan, spelers.filter((s) => s.verbonden).map((s) => s.id), aantalTeams) });

  /** Na het kiezen: wie nog geen team heeft, willekeurig aanvullen, en de eerste ronde. */
  function startRondes() {
    bewaar({ teamVan: vulAan(t.teamVan, spelers.filter((s) => s.verbonden).map((s) => s.id), aantalTeams), ronde: 0, fase: 'spel', eindeOm: Date.now() + (server?.touwtrek?.rondeSec ?? 180) * 1000 });
    speel('start');
  }

  function volgendeRonde() {
    bewaar({ ronde: t.ronde + 1, fase: 'spel', eindeOm: Date.now() + (server?.touwtrek?.rondeSec ?? 180) * 1000 });
    speel('start');
  }

  async function einde() {
    const s0 = sessieRef.current;
    const tt = s0.live!.touwtrek ?? t;
    // Een ronde die nog loopt, telt mee zoals ze nu staat.
    const uitslagen =
      tt.fase === 'spel' ? [...tt.uitslagen.filter((u) => u.ronde !== tt.ronde), { ronde: tt.ronde, duels: duels.map((d, i) => ({ ...d, pos: posities[i], winnaar: winnaarVan(d, posities[i], true) })) }] : tt.uitslagen;
    const eind = teamStand(aantalTeams, uitslagen);
    const live2: TouwLive = { ...touwLive, fase: 'einde', stand: eind, duels: [], rust: [] };
    await be.wijzigSessie(live.sessieId, { status: 'einde', stand: standRijen, oplossing: { juisteOptie: null, antwoord: '', uitleg: '', touwtrek: live2 } });
    const s = synchroniseer(s0, spelers, bekend.filter((a) => a.juist !== null && a.vraagNr !== KEUZE_NR).map((a) => ({ ...a, vraagNr: vraagIndex(a.spelerId, a.vraagNr, s0.vraagVolgorde.length) })), s0.vraagVolgorde);
    onUpdate(
      beeindig({
        ...s,
        live: {
          ...s.live!,
          touwtrek: { ...tt, fase: 'einde', eindeOm: undefined, uitslagen },
          eindstand: eind.map((r) => ({ naam: `${TOUW_TEAMS[r.team].naam} (${namenIn(r.team).join(', ')})`, punten: r.punten, juist: r.gewonnen })),
        },
      }),
    );
  }

  const afsluiten = async () => {
    onUpdate({ ...sessie, live: { ...live, afgesloten: true } });
    await be.verwijderSessie(live.sessieId);
  };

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

  const laatsteRonde = t.ronde >= rondes.length - 1;
  const uitslagNu = t.uitslagen.find((u) => u.ronde === t.ronde);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 pb-8">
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
          startTekst={t.zelfKiezen ? '🙋 Teams kiezen' : 'Start Touwtrekken'}
          onStart={start}
          onOntkoppel={(id) => void actie(() => be.ontkoppel(id))}
          onWisBijnaam={(id) => void actie(() => be.wisBijnaam(id))}
        />
      )}

      {server.status === 'bezig' && t.fase === 'teamkeuze' && (
        <div className="flex flex-col gap-4">
          <h2 className="mt-2 text-center text-3xl font-black">🙋 Kies je team op je laptop</h2>
          <p className="text-center text-lg text-slate-600">
            Maximaal {keuzeMax} per team · code <span className="font-mono">{live.code}</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: aantalTeams }, (_, i) => (
              <div key={i} className="rounded-2xl border-4 bg-surface p-4" style={{ borderColor: TOUW_TEAMS[i].kleur }} data-keuze-team={i}>
                <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: TOUW_TEAMS[i].kleur }}>
                  {TOUW_TEAMS[i].naam}
                  <span className="font-mono text-base text-slate-500">
                    {namenIn(i).length}/{keuzeMax}
                  </span>
                </div>
                <div className="mt-2 text-lg">{namenIn(i).join(', ')}</div>
              </div>
            ))}
          </div>
          {spelers.some((s) => s.verbonden && !(s.id in t.teamVan)) && (
            <p className="text-center text-lg text-slate-600" data-zonder-team>
              Nog geen team:{' '}
              {spelers
                .filter((s) => s.verbonden && !(s.id in t.teamVan))
                .map(schermNaam)
                .join(', ')}
            </p>
          )}
          <div className="flex justify-center gap-3">
            <Button disabled={!spelers.some((s) => s.verbonden && !(s.id in t.teamVan))} onClick={vulRestAan}>
              🎲 Vul de rest random aan
            </Button>
            <Button variant="primary" className="px-8 py-3 text-lg" onClick={startRondes}>
              ▶ Start de eerste ronde
            </Button>
          </div>
        </div>
      )}

      {server.status === 'bezig' && t.fase !== 'teamkeuze' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-3xl font-black">
              🪢 Ronde {t.ronde + 1} / {rondes.length}
            </span>
            {resterend !== null && (
              <span className={`rounded-2xl px-5 py-2 font-mono text-4xl font-bold ${resterend < 30000 ? 'bg-red-100 text-red-700' : 'bg-surface'}`} data-klok>
                ⏱ {Math.floor(resterend / 60000)}:{String(Math.floor((resterend % 60000) / 1000)).padStart(2, '0')}
              </span>
            )}
            <span className="ml-auto font-mono text-slate-500">code {live.code}</span>
            {t.fase === 'pauze' &&
              (laatsteRonde ? (
                <Button variant="primary" className="px-6 py-3 text-lg" disabled={bezig} onClick={() => void actie(einde)}>
                  🏁 Eindstand
                </Button>
              ) : (
                <Button variant="primary" className="px-6 py-3 text-lg" disabled={bezig} onClick={volgendeRonde}>
                  Volgende ronde ▶
                </Button>
              ))}
            <Button disabled={bezig} onClick={() => void bevestig('Touwtrekken nu beëindigen?', { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
              ⏹ Beëindigen
            </Button>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            {duels.map((d, i) => {
              const u = uitslagNu?.duels[i];
              const pos = u?.pos ?? posities[i];
              const w = u ? u.winnaar : winnaarVan(d, pos, false);
              return (
                <div key={i} className="rounded-2xl bg-surface p-4 shadow-sm" data-duel={i}>
                  <div className="mb-1 flex items-start justify-between gap-3 text-lg">
                    <TeamNaam team={d.a} namen={namenIn(d.a)} winst={w === d.a} />
                    <TeamNaam team={d.b} namen={namenIn(d.b)} winst={w === d.b} rechts />
                  </div>
                  <Touw
                    pos={pos}
                    links={{ ...TOUW_TEAMS[d.a], aantal: verbondenIn(d.a) }}
                    rechts={{ ...TOUW_TEAMS[d.b], aantal: verbondenIn(d.b) }}
                    winnaar={w === d.a ? 'links' : w === d.b ? 'rechts' : null}
                  />
                  {u && w === null && <div className="text-center font-semibold text-slate-600">Gelijkspel</div>}
                </div>
              );
            })}
          </div>
          {t.ronde >= 0 && rustIn(duels, aantalTeams).length > 0 && (
            <div className="text-lg text-slate-600">
              Rust: {rustIn(duels, aantalTeams).map((x) => `${TOUW_TEAMS[x].naam} (${namenIn(x).join(', ')})`).join(' · ')}
            </div>
          )}
          {t.fase === 'pauze' && <Stand stand={stand} namenIn={namenIn} />}
        </div>
      )}

      {server.status === 'einde' && <TouwtrekEinde sessie={sessie} onAfsluiten={afsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />}
    </div>
  );
}

export function TeamNaam({ team, namen, winst, rechts = false }: { team: number; namen: string[]; winst: boolean; rechts?: boolean }) {
  return (
    <div className={`min-w-0 ${rechts ? 'text-right' : ''}`}>
      <div className="font-bold" style={{ color: TOUW_TEAMS[team].kleur }}>
        {winst && '🏆 '}
        <TeamTeken team={team} />
        {TOUW_TEAMS[team].naam}
      </div>
      <div className="truncate text-sm text-slate-600">{namen.join(', ')}</div>
    </div>
  );
}

export function Stand({ stand, namenIn }: { stand: TeamStand[]; namenIn: (team: number) => string[] }) {
  return (
    <table className="w-full overflow-hidden rounded-xl bg-surface text-left text-lg shadow-sm" data-stand>
      <thead className="bg-slate-100 text-sm text-slate-600">
        <tr>
          <th className="px-4 py-2">#</th>
          <th className="px-4 py-2">Team</th>
          <th className="px-4 py-2 text-center">W</th>
          <th className="px-4 py-2 text-center">G</th>
          <th className="px-4 py-2 text-center">V</th>
          <th className="px-4 py-2 text-right">Punten</th>
        </tr>
      </thead>
      <tbody>
        {stand.map((r, i) => (
          <tr key={r.team} className="border-t border-slate-100">
            <td className="px-4 py-2 font-bold text-slate-400">{['🥇', '🥈', '🥉'][i] ?? i + 1}</td>
            <td className="px-4 py-2">
              <span className="font-bold" style={{ color: TOUW_TEAMS[r.team].kleur }}>
                {TOUW_TEAMS[r.team].naam}
              </span>{' '}
              <span className="text-slate-500">{namenIn(r.team).join(', ')}</span>
            </td>
            <td className="px-4 py-2 text-center">{r.gewonnen}</td>
            <td className="px-4 py-2 text-center">{r.gelijk}</td>
            <td className="px-4 py-2 text-center">{r.verloren}</td>
            <td className="px-4 py-2 text-right font-mono font-bold">{r.punten}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TouwtrekEinde({ sessie, onAfsluiten, onBewaar, onVerwijder, icoon = '🪢🏆' }: { sessie: Sessie; onAfsluiten?: () => Promise<void>; onBewaar: () => void; onVerwijder: () => void; icoon?: string }) {
  const ranking = sessie.live?.eindstand ?? [];
  return (
    <div className="mx-auto w-full max-w-4xl py-6">
      <div className="text-center text-6xl">{icoon}</div>
      <h2 className="mt-2 text-center text-4xl font-black">{ranking[0] ? `${ranking[0].naam.split(' (')[0]} wint!` : 'Einde!'}</h2>
      <ol className="mt-6 space-y-2" data-eindstand>
        {ranking.map((r, i) => (
          <li key={r.naam} className="flex items-center gap-3 rounded-2xl bg-surface px-5 py-3 text-xl shadow-sm">
            <span className="w-10 font-bold text-slate-500">{['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`}</span>
            <span className="flex-1 font-semibold">{r.naam}</span>
            <span className="text-slate-500">{r.juist} gewonnen</span>
            <span className="w-24 text-right font-mono font-bold">{r.punten} ptn</span>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="primary" onClick={() => exporteerSessie(sessie)}>
          ⬇ Resultaten exporteren (Excel)
        </Button>
        <AfsluitKnoppen serverWissen={onAfsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />
      </div>
    </div>
  );
}
