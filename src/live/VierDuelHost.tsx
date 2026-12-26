import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Notice } from '../components/ui';
import { bevestig } from '../lib/bevestig';
import { speel, useMuziek } from '../lib/geluid';
import { beeindig } from '../lib/session';
import type { Sessie } from '../lib/types';
import { backend } from './config';
import { Wachtruimte } from './Wachtruimte';
import { beurtenGelijk, schermNaam, synchroniseer } from './logic';
import { ReactiesOpBord } from './Reacties';
import { maxPerTeam, verwerkKeuzes, vulAan } from './teamkeuze';
import { aantalTouwTeams, KEUZE_NR, rustIn, schema, teamStand, TOUW_TEAMS } from './touwtrek';
import { maakTouwTeams, Stand, TeamNaam, TouwtrekEinde } from './TouwtrekHost';
import { LiveFout, type Beoordeling, type LiveAntwoord, type LiveSessie, type LiveSpeler, type StandRij } from './types';
import { VierBord } from './VierBord';
import { bordLive, leesVierBeloning, nieuweBorden, vierStap, vierUitslag, VRAAG_SEC, ZET_SEC, type Bord, type VierLive } from './vierduel';
import { useNakijken } from './useNakijken';
import { useAfstand } from './AfstandBord';

type Props = { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void };
type Toestand = NonNullable<NonNullable<Sessie['live']>['vierduel']>;

const kleur = (team: number) => TOUW_TEAMS[team].kleur;
const aantalTeamsVan = (t: Toestand) => t.aantalTeams ?? Math.max(2, ...Object.values(t.teamVan).map((x) => x + 1));

/** Vier op een rij in duels: een paar borden tegelijk, teams van 2 of 3 op de laptops. */
export function VierDuelHost(props: Props) {
  if (props.sessie.live!.afgesloten) return <TouwtrekEinde sessie={props.sessie} onBewaar={props.onBewaar} onVerwijder={props.onVerwijder} icoon="🔴🏆" />;
  return <VierDuelActief {...props} />;
}

function VierDuelActief({ sessie, onUpdate, onBewaar, onVerwijder }: Props) {
  const live = sessie.live!;
  const be = backend(live.backend);
  const t: Toestand = live.vierduel ?? { teamVan: {}, groep: 2, ronde: -1, fase: 'wacht', nr: 0, borden: [], uitslagen: [] };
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
  const huidigeToestand = () => sessieRef.current.live!.vierduel ?? t;
  const bewaar = (nieuw: Partial<Toestand>) => {
    const s = sessieRef.current;
    const ns = { ...s, live: { ...s.live!, vierduel: { ...(s.live!.vierduel ?? t), ...nieuw } } };
    sessieRef.current = ns;
    onUpdate(ns);
  };
  // Afstandsbediening: pauzeren kan altijd tijdens het spel; na een pauze schuiven het einde van de ronde en de stap van elk bord op.
  useAfstand({}, {}, server, (ms) => {
    const nu = huidigeToestand();
    if (nu.fase === 'spel') bewaar({ ...(nu.eindeOm ? { eindeOm: nu.eindeOm + ms } : {}), borden: nu.borden.map((b) => ({ ...b, sinds: b.sinds + ms })) });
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

  // Wie later binnenkomt, gaat naar het kleinste team.
  const aantalTeams = aantalTeamsVan(t);
  const keuzeMax = maxPerTeam(spelers.filter((s) => s.verbonden).length, aantalTeams);
  useEffect(() => {
    if (t.fase === 'wacht' || t.fase === 'teamkeuze') return;
    const nieuw = spelers.filter((s) => s.verbonden && !(s.id in t.teamVan));
    if (nieuw.length) bewaar({ teamVan: vulAan(t.teamVan, nieuw.map((s) => s.id), aantalTeams) });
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
  const vragen = sessie.vragen.length ? sessie.vraagVolgorde.map((id) => sessie.vragen.find((v) => v.id === id)!).filter(Boolean) : [];
  const verbondenIn = (team: number) => spelers.filter((s) => s.verbonden && t.teamVan[s.id] === team).length;

  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  // Nakijken en de borden verder zetten (ook na de tijd van een stap).
  // Wat een ronde nakijken met de borden doet, bewaard tot na het nakijken.
  const naNakijken = useRef<(() => void) | null>(null);
  useNakijken(() => {
    // Tijdens de pauze loopt de tijd van een stap niet; wat nog binnenkomt, wordt daarna nagekeken.
    if (server?.status !== 'bezig' || server.pauze) return [];
    const tt = huidigeToestand();
    const keuzes = bekend.filter((a) => a.vraagNr === KEUZE_NR && a.juist === null).sort((a, b) => a.tijdMs - b.tijdMs);
    let keuzeItems: Beoordeling[] = [];
    if (keuzes.length) {
      const { teamVan } = verwerkKeuzes(tt.teamVan, tt.fase === 'teamkeuze' ? keuzes.map((a) => ({ spelerId: a.spelerId, team: Number(a.antwoord) })) : [], aantalTeams, keuzeMax);
      keuzeItems = keuzes.map((a) => ({ id: a.id, juist: teamVan[a.spelerId] !== undefined && tt.fase === 'teamkeuze', punten: 0 }));
      if (Object.keys(teamVan).length !== Object.keys(tt.teamVan).length) bewaar({ teamVan });
    }
    const stap =
      tt.fase === 'spel'
        ? vierStap({ borden: tt.borden, ronde: tt.ronde, vragen, antwoorden: bekend, teamVan: tt.teamVan, grootte: verbondenIn, nr: tt.nr, nu: Date.now() })
        : { borden: tt.borden, nr: tt.nr, items: [] as Beoordeling[] };
    const items = [...keuzeItems, ...stap.items];
    const veranderd = stap.nr !== tt.nr || JSON.stringify(stap.borden) !== JSON.stringify(tt.borden);
    if (!items.length) {
      if (veranderd) bewaar({ borden: stap.borden, nr: stap.nr });
      return [];
    }
    naNakijken.current = veranderd ? () => bewaar({ borden: stap.borden, nr: stap.nr }) : null;
    return items;
  }, [bekend, server?.status, server?.pauze, t.fase, t.ronde, nu], { be, sessieId: live.sessieId, setFout, beslist, daarna: () => naNakijken.current?.() });

  // Geluid: een schijf valt, een bord is gewonnen.
  const aantalZetten = t.borden.reduce((n, b) => n + b.zetten.length, 0);
  const aantalKlaar = t.borden.filter((b) => b.klaar).length;
  const vorig = useRef([aantalZetten, aantalKlaar]);
  useEffect(() => {
    if (aantalKlaar > vorig.current[1]) speel('juist');
    else if (aantalZetten > vorig.current[0]) speel('schijf');
    vorig.current = [aantalZetten, aantalKlaar];
  }, [aantalZetten, aantalKlaar]);

  // Einde van de ronde: alle borden beslist, of de tijd is om (wat niet af is: gelijkspel).
  const resterend = t.fase === 'spel' && t.eindeOm ? Math.max(0, t.eindeOm - nu) : null;
  const alleKlaar = t.borden.length > 0 && t.borden.every((b) => b.klaar);
  useEffect(() => {
    if (t.fase !== 'spel' || !(alleKlaar || (resterend !== null && resterend <= 0 && !server?.pauze))) return;
    bewaar({ fase: 'pauze', eindeOm: undefined, uitslagen: [...t.uitslagen.filter((u) => u.ronde !== t.ronde), vierUitslag(t.ronde, t.borden)] });
    speel('fanfare');
  });

  const stand = useMemo(() => teamStand(aantalTeams, t.uitslagen), [aantalTeams, t.uitslagen]);
  const namenIn = (team: number) => spelers.filter((s) => t.teamVan[s.id] === team).map(schermNaam);
  const duels = t.ronde >= 0 ? (rondes[t.ronde] ?? []) : [];

  // Naar de laptops: de borden en (in de pauze) de stand.
  const vierLive: VierLive = {
    versie: 1,
    ronde: t.ronde,
    aantalRondes: rondes.length,
    fase: t.fase,
    ...(t.fase === 'teamkeuze' ? { keuze: { max: keuzeMax, leden: Array.from({ length: aantalTeams }, (_, i) => spelers.filter((s) => t.teamVan[s.id] === i).map((s) => ({ id: s.id, naam: schermNaam(s) }))) } } : {}),
    ...(t.eindeOm ? { eindeOm: t.eindeOm } : {}),
    borden: t.borden.map(bordLive),
    rust: t.ronde >= 0 ? rustIn(duels, aantalTeams) : [],
    ...(t.fase === 'spel' ? {} : { stand }),
  };
  const standRijen: StandRij[] = spelers
    .filter((s) => s.id in t.teamVan)
    .map((s) => ({ id: s.id, naam: schermNaam(s), team: t.teamVan[s.id], punten: stand.find((x) => x.team === t.teamVan[s.id])?.punten ?? 0, juist: 0 }));
  const liveJson = JSON.stringify([vierLive, standRijen]);
  const verstuurd = useRef('');
  useEffect(() => {
    if (!server || server.status !== 'bezig' || liveJson === verstuurd.current) return;
    verstuurd.current = liveJson;
    void be.wijzigSessie(live.sessieId, { stand: standRijen, oplossing: { juisteOptie: null, antwoord: '', uitleg: '', vierduel: vierLive } }).catch(() => (verstuurd.current = ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveJson, server?.status]);

  // Resultaten in de lokale sessie: per leerling de vragen die hij beantwoordde.
  const alsBeurten = (lijst: readonly LiveAntwoord[]) =>
    lijst.flatMap((a) => {
      const v = a.juist === null ? undefined : leesVierBeloning(a.beloning)?.v;
      return v === undefined ? [] : [{ ...a, vraagNr: v }];
    });
  useEffect(() => {
    const huidig = sessieRef.current;
    const s = synchroniseer(huidig, spelers, alsBeurten(bekend), huidig.vraagVolgorde);
    if (!beurtenGelijk(s.beurten, huidig.beurten) || s.teams[0].leerlingen.length !== huidig.teams[0].leerlingen.length) onUpdate({ ...s, live: { ...s.live!, vierduel: huidig.live?.vierduel } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spelers, bekend, onUpdate]);

  useMuziek(server?.status === 'lobby' ? 'wacht' : server?.status === 'bezig' && t.fase === 'spel' ? 'spel' : null);

  const rondeSec = server?.vierduel?.rondeSec ?? 600;
  function startRonde(ronde: number, teamVan = huidigeToestand().teamVan) {
    const n = aantalTeamsVan({ ...huidigeToestand(), teamVan });
    const { borden, nr } = nieuweBorden(schema(n)[ronde] ?? [], ronde, huidigeToestand().nr, Date.now(), vragen.length);
    bewaar({ teamVan, ronde, fase: 'spel', borden, nr, eindeOm: Date.now() + rondeSec * 1000 });
    speel('start');
  }

  function start() {
    void actie(async () => {
      const ids = spelers.filter((s) => s.verbonden).map((s) => s.id);
      await be.startEscape(live.sessieId);
      if (t.zelfKiezen) {
        bewaar({ teamVan: {}, aantalTeams: aantalTouwTeams(ids.length, t.groep), ronde: -1, fase: 'teamkeuze', uitslagen: [], borden: [] });
        return;
      }
      const teamVan = maakTouwTeams(ids, t.groep);
      bewaar({ aantalTeams: aantalTouwTeams(ids.length, t.groep), uitslagen: [] });
      startRonde(0, teamVan);
    });
  }

  const zonderTeam = spelers.filter((s) => s.verbonden && !(s.id in t.teamVan));
  const vulRestAan = () => bewaar({ teamVan: vulAan(t.teamVan, spelers.filter((s) => s.verbonden).map((s) => s.id), aantalTeams) });

  async function einde() {
    const s0 = sessieRef.current;
    const tt = huidigeToestand();
    const uitslagen = tt.fase === 'spel' ? [...tt.uitslagen.filter((u) => u.ronde !== tt.ronde), vierUitslag(tt.ronde, tt.borden)] : tt.uitslagen;
    const eind = teamStand(aantalTeams, uitslagen);
    const live2: VierLive = { ...vierLive, fase: 'einde', stand: eind, borden: [], rust: [] };
    await be.wijzigSessie(live.sessieId, { status: 'einde', stand: standRijen, oplossing: { juisteOptie: null, antwoord: '', uitleg: '', vierduel: live2 } });
    const s = synchroniseer(s0, spelers, alsBeurten(bekend), s0.vraagVolgorde);
    onUpdate(
      beeindig({
        ...s,
        live: {
          ...s.live!,
          vierduel: { ...tt, fase: 'einde', eindeOm: undefined, uitslagen },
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
          startTekst={t.zelfKiezen ? '🙋 Teams kiezen' : 'Start Vier op een rij'}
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
              <div key={i} className="rounded-2xl border-4 bg-surface p-4" style={{ borderColor: kleur(i) }} data-keuze-team={i}>
                <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: kleur(i) }}>
                  {TOUW_TEAMS[i].naam}
                  <span className="font-mono text-base text-slate-500">
                    {namenIn(i).length}/{keuzeMax}
                  </span>
                </div>
                <div className="mt-2 text-lg">{namenIn(i).join(', ')}</div>
              </div>
            ))}
          </div>
          {zonderTeam.length > 0 && (
            <p className="text-center text-lg text-slate-600" data-zonder-team>
              Nog geen team: {zonderTeam.map(schermNaam).join(', ')}
            </p>
          )}
          <div className="flex justify-center gap-3">
            <Button disabled={!zonderTeam.length} onClick={vulRestAan}>
              🎲 Vul de rest random aan
            </Button>
            <Button
              variant="primary"
              className="px-8 py-3 text-lg"
              onClick={() => startRonde(0, vulAan(t.teamVan, spelers.filter((s) => s.verbonden).map((s) => s.id), aantalTeams))}
            >
              ▶ Start de eerste ronde
            </Button>
          </div>
        </div>
      )}

      {server.status === 'bezig' && t.fase !== 'teamkeuze' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-3xl font-black">
              🔴 Ronde {t.ronde + 1} / {rondes.length}
            </span>
            {resterend !== null && (
              <span className={`rounded-2xl px-5 py-2 font-mono text-4xl font-bold ${resterend < 60000 ? 'bg-red-100 text-red-700' : 'bg-surface'}`} data-klok>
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
                <Button variant="primary" className="px-6 py-3 text-lg" disabled={bezig} onClick={() => startRonde(t.ronde + 1)}>
                  Volgende ronde ▶
                </Button>
              ))}
            <Button disabled={bezig} onClick={() => void bevestig('Vier op een rij nu beëindigen?', { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
              ⏹ Beëindigen
            </Button>
          </div>

          <div className={`grid gap-4 md:grid-cols-2 ${t.borden.length > 3 ? 'lg:grid-cols-3 2xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
            {t.borden.map((b, i) => (
              <BordKaart key={i} b={b} nu={nu} namenIn={namenIn} gestopt={t.fase !== 'spel'} mini={t.borden.length > 3} />
            ))}
          </div>
          {t.ronde >= 0 && rustIn(duels, aantalTeams).length > 0 && (
            <div className="text-lg text-slate-600">
              Rust: {rustIn(duels, aantalTeams).map((x) => `${TOUW_TEAMS[x].naam} (${namenIn(x).join(', ')})`).join(' · ')}
            </div>
          )}
          {t.fase === 'pauze' && <Stand stand={stand} namenIn={namenIn} />}
        </div>
      )}

      {server.status === 'einde' && <TouwtrekEinde sessie={sessie} onAfsluiten={afsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} icoon="🔴🏆" />}
    </div>
  );
}

function BordKaart({ b, nu, namenIn, gestopt, mini }: { b: Bord; nu: number; namenIn: (team: number) => string[]; gestopt: boolean; mini: boolean }) {
  const over = Math.max(0, Math.ceil((b.sinds + (b.fase === 'vraag' ? VRAAG_SEC : ZET_SEC) * 1000 - nu) / 1000));
  const naam = TOUW_TEAMS[b.beurt].naam;
  return (
    <div className={`rounded-2xl bg-surface shadow-sm ${mini ? 'p-3' : 'p-4'}`} data-bord>
      <div className={`mb-2 flex items-start justify-between gap-3 ${mini ? 'text-base' : 'text-lg'}`}>
        <TeamNaam team={b.a} namen={namenIn(b.a)} winst={b.klaar === true && b.winnaar === b.a} />
        <TeamNaam team={b.b} namen={namenIn(b.b)} winst={b.klaar === true && b.winnaar === b.b} rechts />
      </div>
      <VierBord zetten={b.zetten} kleur={kleur} maat={mini ? 'mini' : 'klein'} />
      <div className="mt-2 min-h-7 text-center font-semibold" style={{ color: b.klaar ? undefined : kleur(b.beurt) }} data-bord-status>
        {b.klaar
          ? b.winnaar === null || b.winnaar === undefined
            ? 'Gelijkspel'
            : `🏆 ${TOUW_TEAMS[b.winnaar].naam} wint!`
          : gestopt
            ? 'Gelijkspel (tijd om)'
            : b.fase === 'vraag'
              ? `${naam} beantwoordt een vraag · ${over} s`
              : `✓ ${naam} kiest een kolom · ${over} s`}
      </div>
    </div>
  );
}
