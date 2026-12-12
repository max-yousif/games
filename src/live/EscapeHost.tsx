import { useEffect, useMemo, useRef, useState } from 'react';
import { AfsluitKnoppen } from '../components/AfsluitKnoppen';
import { Button, Notice } from '../components/ui';
import { exporteerSessie, tijdTekst } from '../lib/exportResults';
import { beeindig, korteNaamVan, resultatenPerLeerling } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { ReactiesOpBord } from './Reacties';
import { backend } from './config';
import { escapeActieBeoordelingen, escapeAlsAntwoorden, escapeStaat, escapeStaatStand, escapeStand, escapeVoortgang, slotVraag, type EscapeStaat, type EscapeVoortgang } from './escape';
import { whodunitBeoordelingen } from './whodunit';
import { OplossingTabel } from './Whodunit';
import { Wachtruimte } from './Wachtruimte';
import { beurtenGelijk, leerlingenVan, schermNaam, synchroniseer } from './logic';
import { LiveFout, type LiveAntwoord, type LiveSessie, type LiveSpeler } from './types';
import { useTeamspel } from './TeamspelHost';
import { teamId, voorLeden } from './teamspel';
import { speel, useMuziek } from '../lib/geluid';
import { bevestig } from '../lib/bevestig';

/** Escape room en whodunit: elke leerling werkt in eigen tempo; de leerkracht volgt de voortgang. */
/** Antwoorden per vraag in plaats van per slot (elke leerling heeft de vragen in een andere volgorde). */
const perVraag = (antwoorden: readonly LiveAntwoord[], vragen: readonly Vraag[]) =>
  antwoorden.map((a) => (a.vraagNr >= 0 ? { ...a, vraagNr: slotVraag(a.spelerId, a.vraagNr, vragen) } : a));

export function EscapeHost({ sessie, onUpdate, onBewaar, onVerwijder }: { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void }) {
  if (sessie.live!.afgesloten) return <EscapeEinde sessie={sessie} onBewaar={onBewaar} onVerwijder={onVerwijder} />;
  return <EscapeHostActief sessie={sessie} onUpdate={onUpdate} onBewaar={onBewaar} onVerwijder={onVerwijder} />;
}

/** Tijd tot ontsnappen per leerlingnaam (bij een groepje voor elke leerling), voor de resultaten en de Excel-export. */
function ontsnaptPerNaam(sessie: Sessie, voortgang: readonly Pick<EscapeVoortgang, 'speler' | 'ontsnaptMs'>[]): Record<string, number> {
  return Object.fromEntries(voortgang.filter((v) => v.ontsnaptMs !== null).flatMap((v) => leerlingenVan(sessie, v.speler.naam).map((n) => [n, v.ontsnaptMs!])));
}

function EscapeHostActief({ sessie, onUpdate: onUpdateProp, onBewaar, onVerwijder }: { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void }) {
  const live = sessie.live!;
  const code = live.escapeCode ?? '';
  const be = backend(live.backend);
  const [server, setServer] = useState<LiveSessie | null | undefined>(undefined);
  const [alleSpelers, setSpelers] = useState<LiveSpeler[]>([]);
  const [alleAntwoorden, setAntwoorden] = useState<LiveAntwoord[]>([]);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [toonCode, setToonCode] = useState(false);
  const whodunit = sessie.spelType === 'whodunit';
  const spelNaam = whodunit ? 'De whodunit' : 'De escape room';

  useEffect(() => be.volgSessie(live.sessieId, setServer), [be, live.sessieId]);
  useEffect(() => be.volgSpelers(live.sessieId, setSpelers), [be, live.sessieId]);
  useEffect(() => be.volgAntwoorden(live.sessieId, setAntwoorden), [be, live.sessieId]);

  // Teams (gedeelde voortgang): het bord rekent met de teams als spelers.
  const tsp = useTeamspel({ sessie, onUpdate: onUpdateProp, be, server, spelers: alleSpelers, antwoorden: alleAntwoorden });
  const spelers = tsp.spelersT;
  const antwoorden = tsp.antwoordenT;
  /** Voor de resultaten: per leerling (in teams: de antwoorden van het team voor elk lid). */
  const perLeerling = (lijst: LiveAntwoord[]) => (tsp.actief ? voorLeden(lijst, tsp.teamVan) : lijst);
  const vragen = useMemo(() => sessie.vraagVolgorde.map((id) => sessie.vragen.find((v) => v.id === id)).filter((v): v is Vraag => !!v), [sessie]);
  const voortgang = useMemo(() => escapeVoortgang(spelers, antwoorden), [spelers, antwoorden]);
  // Escape room: elk antwoord geeft een cijfer, de code testen geeft straftijd als ze fout is.
  const wachttijd = server?.wachttijd ?? 0;
  const staat = useMemo(() => escapeStaat(vragen, spelers, antwoorden, wachttijd), [vragen, spelers, antwoorden, wachttijd]);
  const klaar = whodunit ? voortgang : staat;
  // Ontsnapt of opgelost per leerling (in teams: elk lid van het team).
  const klaarLeden = tsp.actief
    ? klaar.flatMap((v) => alleSpelers.filter((sp) => teamId(tsp.teamVan[sp.id] ?? -1) === v.speler.id).map((sp) => ({ speler: sp, ontsnaptMs: v.ontsnaptMs })))
    : klaar;
  // Resultaten per vraag: whodunit per poging, escape room de laatste keuze per slot.
  const alsBeurten = (lijst: readonly LiveAntwoord[], st: readonly EscapeStaat[]) => (whodunit ? perVraag(lijst, vragen) : escapeAlsAntwoorden(vragen, st));

  // Nieuwe pogingen meteen nakijken (de leerling wacht op het resultaat).
  const nakijken = useRef(false);
  // Na elke ronde opnieuw kijken: pogingen die binnenkwamen tijdens het nakijken.
  const [ronde, setRonde] = useState(0);
  useEffect(() => {
    if (!server) return;
    const items = whodunit && sessie.raadsel ? whodunitBeoordelingen(vragen, sessie.raadsel, antwoorden, wachttijd) : escapeActieBeoordelingen(vragen, code, wachttijd, antwoorden);
    if (items.length === 0 || nakijken.current) return;
    nakijken.current = true;
    void (async () => {
      try {
        await be.beoordeel(live.sessieId, items);
        const bijgewerkt = antwoorden.map((a) => {
          const i = items.find((x) => x.id === a.id);
          return i ? { ...a, juist: i.juist, punten: i.punten, beloning: i.beloning ?? null } : a;
        });
        await be.wijzigSessie(live.sessieId, { stand: whodunit ? escapeStand(escapeVoortgang(spelers, bijgewerkt)) : escapeStaatStand(escapeStaat(vragen, spelers, bijgewerkt, wachttijd)) });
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
  }, [antwoorden, vragen, code, be, live.sessieId, spelers, ronde, whodunit, sessie.raadsel, wachttijd, server === null || server === undefined]);

  // Resultaten bewaren in de lokale sessie.
  const sessieRef = tsp.sessieRef;
  useEffect(() => {
    const huidig = sessieRef.current;
    const s = synchroniseer(huidig, alleSpelers, perLeerling(alsBeurten(antwoorden, staat)), huidig.vraagVolgorde);
    const ontsnapt = ontsnaptPerNaam(huidig, klaarLeden);
    if (
      !beurtenGelijk(s.beurten, huidig.beurten) ||
      s.teams[0].leerlingen.length !== huidig.teams[0].leerlingen.length ||
      JSON.stringify(ontsnapt) !== JSON.stringify(huidig.live?.ontsnapt ?? {}) ||
      JSON.stringify(s.live?.bijnamen ?? {}) !== JSON.stringify(huidig.live?.bijnamen ?? {})
    ) {
      tsp.bewaarSessie({ ...s, live: { ...s.live!, ontsnapt } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alleSpelers, antwoorden, voortgang, staat, onUpdateProp]);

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
    await be.wijzigSessie(live.sessieId, { status: 'einde', stand: whodunit ? escapeStand(voortgang) : escapeStaatStand(staat) });
    const s = synchroniseer(sessieRef.current, alleSpelers, perLeerling(alsBeurten(antwoorden, staat)), sessie.vraagVolgorde);
    tsp.bewaarSessie(beeindig({ ...s, live: { ...s.live!, ontsnapt: ontsnaptPerNaam(sessie, klaarLeden) } }));
  }

  // Gegevens op de server wissen; de resultaten blijven in de lokale sessie.
  const afsluiten = async () => {
    tsp.bewaarSessie({ ...sessie, live: { ...live, afgesloten: true } });
    await be.verwijderSessie(live.sessieId);
  };

  // Muziek en geluid: wachtmuziek in de wachtruimte, spelmuziek tijdens het spel, een klank bij elke
  // leerling die ontsnapt of het raadsel oplost, fanfare op het einde.
  useMuziek(server?.status === 'lobby' ? 'wacht' : server?.status === 'bezig' ? 'spel' : null);
  const klaarAantal = klaar.filter((v) => v.ontsnaptMs !== null).length;
  const vorigKlaar = useRef(klaarAantal);
  useEffect(() => {
    if (klaarAantal > vorigKlaar.current) speel('juist');
    vorigKlaar.current = klaarAantal;
  }, [klaarAantal]);
  const vorigeStatus = useRef(server?.status);
  useEffect(() => {
    if (vorigeStatus.current && server?.status !== vorigeStatus.current) {
      if (server?.status === 'bezig') speel('start');
      if (server?.status === 'einde') speel('fanfare');
    }
    vorigeStatus.current = server?.status;
  }, [server?.status]);

  // Klok: verstreken (of resterende) tijd sinds de start.
  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const verstreken = server?.vraagStart ? Math.max(0, nu - new Date(server.vraagStart).getTime()) : 0;
  const resterend = sessie.timer ? sessie.timer * 1000 - verstreken : null;

  // Automatisch stoppen als de tijd om is (met wat speling voor late antwoorden).
  const gestopt = useRef(false);
  useEffect(() => {
    if (server?.status === 'bezig' && !tsp.keuze && resterend !== null && resterend < -3000 && !gestopt.current) {
      gestopt.current = true;
      void actie(einde);
    }
  });

  if (server === undefined) return <div className="p-10 text-center text-xl text-slate-500">Verbinden met de server…</div>;
  if (server === null) {
    return (
      <div className="mx-auto max-w-xl p-10">
        <Notice tone="warn">{whodunit ? 'Deze whodunit' : 'Deze escape room'} bestaat niet meer op de server (gewist na 2 dagen of afgesloten). De bewaarde resultaten vind je onder Resultaten.</Notice>
        <Button className="mt-4" onClick={() => tsp.bewaarSessie({ ...beeindig(sessie), live: { ...live, afgesloten: true } })}>
          Toon de bewaarde resultaten
        </Button>
      </div>
    );
  }

  const verbonden = klaar.filter((v) => v.speler.verbonden);
  const ontsnapt = verbonden.filter((v) => v.ontsnaptMs !== null).length;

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
          spelers={alleSpelers}
          bezig={bezig}
          startTekst={tsp.metTeams && sessie.live?.teamspel?.zelfKiezen ? '🙋 Teams kiezen' : whodunit ? 'Start de whodunit' : 'Start de escape room'}
          onStart={() => actie(() => tsp.start(() => be.startEscape(live.sessieId)))}
          onOntkoppel={(id) => actie(() => be.ontkoppel(id))}
          onWisBijnaam={(id) => actie(() => be.wisBijnaam(id))}
        />
      )}

      {server.status === 'bezig' && tsp.keuze && tsp.keuzeScherm}

      {server.status === 'bezig' && !tsp.keuze && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <span className={`rounded-2xl px-5 py-2 font-mono text-5xl font-bold ${resterend !== null && resterend < 60000 ? 'bg-red-100 text-red-700' : 'bg-surface'}`}>
              ⏱ {tijdTekst(resterend !== null ? Math.max(0, resterend) : verstreken)}
            </span>
            <span className="text-3xl font-semibold">
              {whodunit ? `🕵️ ${ontsnapt} / ${verbonden.length} opgelost` : `🚪 ${ontsnapt} / ${verbonden.length} ontsnapt`}
            </span>
            <span className="ml-auto font-mono text-slate-500">code {live.code}</span>
            {whodunit ? (
              <Button onClick={() => setToonCode((t) => !t)}>{toonCode ? 'Verberg oplossing' : 'Toon oplossing'}</Button>
            ) : (
              <Button onClick={() => setToonCode((t) => !t)}>{toonCode ? `Geheime code: ${code}` : 'Toon geheime code'}</Button>
            )}
            <Button variant="primary" disabled={bezig} onClick={() => void bevestig(`${spelNaam} nu beëindigen?`, { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
              ⏹ Beëindigen
            </Button>
          </div>
          {whodunit && toonCode && sessie.raadsel && <OplossingTabel raadsel={sessie.raadsel} />}
          {whodunit ? (
            <>
              <VoortgangTabel voortgang={voortgang} vragen={vragen} whodunit />
              <p className="text-sm text-slate-500">🔒 nog niet opgelost · ⏳ wordt nagekeken · ✗ aantal foute pogingen · ✅ juist (hint verdiend). 🕵️ = tijd tot de tabel klopt.</p>
            </>
          ) : (
            <EscapeTabel staat={staat} aantal={vragen.length} verstreken={verstreken} />
          )}
        </div>
      )}

      {server.status === 'einde' && <EscapeEinde sessie={sessie} voortgang={whodunit ? voortgang : undefined} staat={whodunit ? undefined : staat} onAfsluiten={afsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />}
    </div>
  );
}

/**
 * Escape room op het bord: per leerling welke sloten een cijfer hebben (niet of het juist is: het
 * bord is voor iedereen zichtbaar), foute codes en straftijd.
 */
function EscapeTabel({ staat, aantal, verstreken }: { staat: EscapeStaat[]; aantal: number; verstreken: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-surface shadow-sm">
      <table className="w-full text-left">
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Naam</th>
            <th className="px-4 py-2">Sloten ingevuld</th>
            <th className="px-4 py-2 text-center">Foute codes</th>
            <th className="px-4 py-2 text-center">🚪</th>
          </tr>
        </thead>
        <tbody>
          {staat.map((s, i) => {
            const straf = Math.ceil((s.strafTot - verstreken) / 1000);
            return (
              <tr key={s.speler.id} className={`border-t border-slate-100 text-lg ${s.speler.verbonden ? '' : 'opacity-40'}`}>
                <td className="px-4 py-2 font-bold text-slate-400">{i + 1}</td>
                <td className="px-4 py-2 font-medium">{schermNaam(s.speler)}</td>
                <td className="px-4 py-2">
                  <span className="flex gap-1" aria-label={`${s.cijfers.size} van ${aantal}`}>
                    {Array.from({ length: aantal }, (_, nr) => (
                      <span key={nr} className={`h-4 w-4 rounded-full ${s.cijfers.has(nr) ? 'bg-amber-400' : 'bg-slate-200'}`} />
                    ))}
                  </span>
                </td>
                <td className="px-4 py-2 text-center">
                  {s.fout > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-sm font-semibold text-red-700">✗{s.fout}</span>}
                  {straf > 0 && s.ontsnaptMs === null && <span className="ml-2 text-sm text-red-600">⛔ {straf}s</span>}
                </td>
                <td className="px-4 py-2 text-center font-mono font-bold">{s.ontsnaptMs !== null ? <span className="text-emerald-700">{tijdTekst(s.ontsnaptMs)}</span> : '—'}</td>
              </tr>
            );
          })}
          {staat.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                Nog niemand aangemeld.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function VoortgangTabel({ voortgang, vragen, whodunit }: { voortgang: EscapeVoortgang[]; vragen: Vraag[]; whodunit: boolean }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-surface shadow-sm">
      <table className="w-full text-left">
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Naam</th>
            {vragen.map((v, i) => (
              <th key={v.id} className="px-2 py-2 text-center" title={`${v.categorie ? `${v.categorie}: ` : ''}${v.tekst}`}>
                {whodunit ? `Oef ${i + 1}` : `Slot ${i + 1}`}
              </th>
            ))}
            <th className="px-4 py-2 text-center">{whodunit ? '🕵️' : '🚪'}</th>
          </tr>
        </thead>
        <tbody>
          {voortgang.map((v, i) => (
            <tr key={v.speler.id} className={`border-t border-slate-100 text-lg ${v.speler.verbonden ? '' : 'opacity-40'}`}>
              <td className="px-4 py-2 font-bold text-slate-400">{i + 1}</td>
              <td className="px-4 py-2 font-medium" title={v.speler.bijnaam ? v.speler.naam : undefined}>
                {schermNaam(v.speler)}
              </td>
              {vragen.map((vraag, nr) => {
                const fouten = v.fout.get(nr) ?? 0;
                return (
                  <td key={vraag.id} className="px-2 py-2 text-center">
                    {v.opgelost.has(nr) ? (
                      <span title={fouten ? `${fouten} foute poging(en)` : undefined}>✅</span>
                    ) : v.bezig.has(nr) ? (
                      '⏳'
                    ) : fouten ? (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-sm font-semibold text-red-700">✗{fouten}</span>
                    ) : (
                      <span className="opacity-40">🔒</span>
                    )}
                  </td>
                );
              })}
              <td className="px-4 py-2 text-center font-mono font-bold">
                {v.ontsnaptMs !== null ? <span className="text-emerald-700">{tijdTekst(v.ontsnaptMs)}</span> : !whodunit && v.opgelost.size === vragen.length ? '🔑' : '—'}
              </td>
            </tr>
          ))}
          {voortgang.length === 0 && (
            <tr>
              <td colSpan={vragen.length + 3} className="px-4 py-6 text-center text-slate-500">
                Nog niemand aangemeld.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function EscapeEinde({
  sessie,
  voortgang,
  staat,
  onAfsluiten,
  onBewaar,
  onVerwijder,
}: {
  sessie: Sessie;
  voortgang?: EscapeVoortgang[];
  staat?: EscapeStaat[];
  onAfsluiten?: () => Promise<void>; onBewaar: () => void; onVerwijder: () => void }) {
  const ontsnapt = sessie.live?.ontsnapt ?? {};
  const aantalSloten = sessie.vraagVolgorde.length;
  const whodunit = sessie.spelType === 'whodunit';
  // Zonder server: rangschikking uit de bewaarde resultaten.
  const rijen = resultatenPerLeerling(sessie).filter((r) => r.naam !== '(hele team)');
  const ranking = staat
    ? staat.map((v) => ({ naam: schermNaam(v.speler), sloten: v.juist, tijd: v.ontsnaptMs }))
    : voortgang
    ? voortgang.map((v) => ({ naam: schermNaam(v.speler), sloten: v.opgelost.size, tijd: v.ontsnaptMs }))
    : rijen
        .map((r) => ({ naam: sessie.live?.bijnamen?.[r.naam] ?? korteNaamVan(sessie)(r.naam), sloten: r.juist, tijd: ontsnapt[r.naam] ?? null }))
        .sort((a, b) => (a.tijd ?? Infinity) - (b.tijd ?? Infinity) || b.sloten - a.sloten);
  const podium = ranking.filter((r) => r.tijd !== null).slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-4xl py-6">
      <div className="text-center text-6xl">{whodunit ? '🕵️' : '🗝️'}</div>
      <h2 className="mt-2 text-center text-3xl font-bold">
        {podium.length > 0
          ? `${podium.length === ranking.length ? 'Iedereen' : `${ranking.filter((r) => r.tijd !== null).length} van de ${ranking.length}`} ${whodunit ? 'loste het raadsel op' : 'ontsnapt'}!`
          : whodunit
            ? 'Niemand loste het raadsel op…'
            : 'Niemand is ontsnapt…'}
      </h2>
      {podium.length > 0 && (
        <div className="mt-6 flex items-end justify-center gap-4">
          {[1, 0, 2].map(
            (i) =>
              podium[i] && (
                <div key={i} className="pop flex w-56 flex-col items-center" style={{ animationDelay: `${(2 - i) * 0.15}s` }}>
                  <div className="text-4xl">{['🥇', '🥈', '🥉'][i]}</div>
                  <div className="mt-1 text-center text-xl font-bold">{podium[i].naam}</div>
                  <div className="font-mono text-2xl">{tijdTekst(podium[i].tijd!)}</div>
                  <div className={`mt-2 w-full rounded-t-xl bg-[var(--accent)] ${['h-32', 'h-20', 'h-12'][i]}`} />
                </div>
              ),
          )}
        </div>
      )}
      <table className="mt-8 w-full overflow-hidden rounded-xl bg-surface text-left shadow-sm">
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Naam</th>
            <th className="px-4 py-2 text-right">{whodunit ? 'Oefeningen juist' : 'Sloten juist'}</th>
            <th className="px-4 py-2 text-right">{whodunit ? 'Opgelost na' : 'Ontsnapt na'}</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map((r, i) => (
            <tr key={r.naam} className="border-t border-slate-100">
              <td className="px-4 py-2 font-bold text-slate-400">{i + 1}</td>
              <td className="px-4 py-2 font-medium">{r.naam}</td>
              <td className="px-4 py-2 text-right">
                {r.sloten} / {aantalSloten}
              </td>
              <td className="px-4 py-2 text-right font-mono">{r.tijd !== null ? tijdTekst(r.tijd) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {whodunit && sessie.raadsel && (
        <div className="mt-8">
          <h3 className="mb-2 text-xl font-semibold">De oplossing</h3>
          <OplossingTabel raadsel={sessie.raadsel} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="primary" onClick={() => exporteerSessie(sessie)}>
          ⬇ Resultaten exporteren (Excel)
        </Button>
        <AfsluitKnoppen serverWissen={onAfsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />
      </div>
    </div>
  );
}
