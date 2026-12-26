import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Notice } from '../components/ui';
import { VraagWeergave } from '../components/VraagWeergave';
import { beeindig } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { tekstMetGaten } from '../lib/vraagtypes';
import { backend } from './config';
import { ReactiesOpBord } from './Reacties';
import { type AntwoordGroep, antwoordWeergave, groepeerAntwoorden, publiekeVraag, automatischeBeoordelingen, berekenStand, beurtenGelijk, oplossingVan, publiekeVraagIn, puntenVoor, synchroniseer, tussenstand } from './logic';
import { LiveFout, type Beoordeling, type LiveAntwoord, type LiveSessie, type LiveSpeler } from './types';
import { speel, useMuziek } from '../lib/geluid';
import { bevestig } from '../lib/bevestig';
import { SpelersRaster, Wachtruimte } from './Wachtruimte';
import { Antwoorden, LiveEinde, TussenstandScherm } from './LiveQuizScherm';
import { isGedaan, overblijvers, overblijverStand } from './overblijver';
import { LevensBord, LevensLijst, LevensUitslag } from './OverblijverBord';
import { VraagTekst } from '../components/VraagFiguur';
import { useAfstand } from './AfstandBord';
import { kort, platteTekst, verschil, type AfstandDeel } from './afstand';
import { metBeoordelingen, useNakijken } from './useNakijken';
import { isKeuzeVraag } from '../lib/vraagtypes';

/** Live quiz: elke leerling beantwoordt dezelfde vraag op de eigen laptop. */
export function LiveHost({ sessie, onUpdate, onBewaar, onVerwijder }: { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void }) {
  const live = sessie.live!;
  if (live.afgesloten) return <LiveEinde sessie={sessie} onBewaar={onBewaar} onVerwijder={onVerwijder} />;
  return <LiveHostActief sessie={sessie} onUpdate={onUpdate} onBewaar={onBewaar} onVerwijder={onVerwijder} />;
}

function LiveHostActief({ sessie, onUpdate, onBewaar, onVerwijder }: { sessie: Sessie; onUpdate: (s: Sessie) => void; onBewaar: () => void; onVerwijder: () => void }) {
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

  const vraagVan = useCallback((nr: number): Vraag | null => sessie.vragen.find((v) => v.id === sessie.vraagVolgorde[nr]) ?? null, [sessie]);
  const nr = server?.vraagNr ?? -1;
  const vraag = nr >= 0 ? vraagVan(nr) : null;
  const huidige = useMemo(() => antwoorden.filter((a) => a.vraagNr === nr), [antwoorden, nr]);
  // Last man standing: levens per leerling, na de vragen die al nagekeken zijn.
  const levens = live.overblijver?.levens;
  const afgewerkt = server?.status === 'antwoord' || server?.status === 'einde' ? nr + 1 : Math.max(0, nr);
  const ob = useMemo(() => (levens ? overblijvers(spelers, antwoorden, afgewerkt, levens) : null), [levens, spelers, antwoorden, afgewerkt]);
  const standVan = (ant: readonly LiveAntwoord[], tot: number) => (levens ? overblijverStand(overblijvers(spelers, ant, tot, levens)) : berekenStand(spelers, ant));

  // Beoordeelde antwoorden bewaren in de lokale sessie (voor Resultaten en Excel).
  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;
  useEffect(() => {
    const huidig = sessieRef.current;
    const s = synchroniseer(huidig, spelers, antwoorden, huidig.vraagVolgorde);
    if (
      !beurtenGelijk(s.beurten, huidig.beurten) ||
      s.teams[0].leerlingen.length !== huidig.teams[0].leerlingen.length ||
      JSON.stringify(s.live?.bijnamen ?? {}) !== JSON.stringify(huidig.live?.bijnamen ?? {})
    ) {
      onUpdate(s);
    }
  }, [spelers, antwoorden, onUpdate]);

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

  /** Slaat beoordelingen op en werkt de tussenstand bij. */
  async function beoordeel(items: Beoordeling[], extra: Partial<Pick<LiveSessie, 'status' | 'oplossing'>> = {}) {
    await be.beoordeel(live.sessieId, items);
    const bijgewerkt = antwoorden.map((a) => {
      const i = items.find((x) => x.id === a.id);
      return i ? { ...a, juist: i.juist, punten: i.punten } : a;
    });
    setAntwoorden(bijgewerkt);
    await be.wijzigSessie(live.sessieId, { ...extra, stand: standVan(bijgewerkt, nr + 1) });
  }

  const volgende = () =>
    actie(async () => {
      const v = vraagVan(nr + 1);
      if (!v) return einde();
      await be.startVraag(live.sessieId, nr + 1, publiekeVraagIn(v, sessie.vragen));
    });

  const getoond = useRef(-1);
  const toonAntwoord = () =>
    actie(async () => {
      if (!vraag || server?.status !== 'vraag' || getoond.current === nr) return;
      getoond.current = nr;
      try {
        await beoordeel(automatischeBeoordelingen(vraag, antwoorden, nr, sessie.timer, live.snelheidsbonus), { status: 'antwoord', oplossing: oplossingVan(vraag) });
      } catch (e) {
        getoond.current = -1; // opnieuw proberen mag
        throw e;
      }
    });

  // Een antwoord dat net bij het tonen nog binnenkwam: ook nakijken (één keer; daarna beslist de leerkracht).
  const laat = useRef(new Set<string>());
  useNakijken(
    () => {
      if (!vraag || server?.status !== 'antwoord' || bezig) return [];
      return automatischeBeoordelingen(vraag, antwoorden, nr, sessie.timer, live.snelheidsbonus).filter((i) => !laat.current.has(i.id));
    },
    [antwoorden, server?.status, nr, bezig],
    {
      be,
      sessieId: live.sessieId,
      setFout,
      daarna: async (items) => {
        for (const i of items) laat.current.add(i.id);
        const bijgewerkt = metBeoordelingen(antwoorden, items);
        setAntwoorden((huidig) => metBeoordelingen(huidig, items));
        await be.wijzigSessie(live.sessieId, { stand: standVan(bijgewerkt, nr + 1) });
      },
    },
  );

  const zetGroep = (groep: AntwoordGroep, juist: boolean) =>
    actie(() => beoordeel(groep.antwoorden.map((a) => ({ id: a.id, juist, punten: vraag ? puntenVoor(vraag, juist, a.tijdMs, sessie.timer, live.snelheidsbonus) : 0 }))));

  async function einde() {
    await be.wijzigSessie(live.sessieId, { status: 'einde', stand: standVan(antwoorden, afgewerkt) });
    const s = beeindig(synchroniseer(sessie, spelers, antwoorden, sessie.vraagVolgorde));
    // Last man standing: de rangschikking hangt af van de levens, niet van de punten.
    onUpdate(levens ? { ...s, live: { ...s.live!, eindstand: standVan(antwoorden, afgewerkt).map(({ id, naam, punten, juist }) => ({ id, naam, punten, juist })) } } : s);
  }

  // Gegevens op de server wissen; de resultaten blijven in de lokale sessie.
  const afsluiten = async () => {
    const s = beeindig(synchroniseer(sessie, spelers, antwoorden, sessie.vraagVolgorde));
    onUpdate({ ...s, live: { ...live, afgesloten: true } });
    await be.verwijderSessie(live.sessieId);
  };

  // Muziek: wachtmuziek in de wachtruimte, spelmuziek tijdens de quiz, stil bij de eindstand.
  useMuziek(server?.status === 'lobby' ? 'wacht' : server && server.status !== 'einde' ? 'spel' : null);
  // Geluiden: nieuwe vraag, juiste antwoord verschijnt, eindstand, iemand komt binnen.
  const vorigeStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const st = server?.status;
    if (vorigeStatus.current !== undefined && st !== vorigeStatus.current) {
      if (st === 'vraag') speel('start');
      else if (st === 'antwoord') speel('onthul');
      else if (st === 'einde') speel('fanfare');
    }
    vorigeStatus.current = st;
  }, [server?.status, nr]);
  const aantalVerbonden = spelers.filter((s) => s.verbonden).length;
  const vorigAantal = useRef(aantalVerbonden);
  useEffect(() => {
    if (aantalVerbonden > vorigAantal.current && server?.status === 'lobby') speel('binnen');
    vorigAantal.current = aantalVerbonden;
  }, [aantalVerbonden, server?.status]);

  // Tussenstand na een vraag (wie gestegen is, punten erbij); weer weg bij de volgende vraag.
  const [toonStand, setToonStand] = useState(false);
  useEffect(() => setToonStand(false), [nr]);

  // Automatisch het antwoord tonen als de tijd om is of iedereen geantwoord heeft.
  const [resterend, setResterend] = useState<number | null>(null);
  const startRef = useRef<{ nr: number; t: number; vanaf: string | null } | null>(null);
  const autoRef = useRef(-1);
  // Bij Last man standing wacht het bord enkel op wie nog meedoet.
  const verbonden = spelers.filter((s) => s.verbonden && (!ob || (ob.find((o) => o.id === s.id)?.levens ?? 1) > 0));
  const iedereen = verbonden.length > 0 && verbonden.every((s) => huidige.some((a) => a.spelerId === s.id));
  const gedaan = !!ob && server?.status === 'antwoord' && isGedaan(ob);
  useEffect(() => {
    if (server?.status !== 'vraag') {
      setResterend(null);
      return;
    }
    // Een nieuwe vraag: de tijd begint opnieuw. Na een pauze schuift de start op met de pauze.
    const vorig = startRef.current;
    if (vorig?.nr !== nr) startRef.current = { nr, t: Date.now(), vanaf: server.vraagStart };
    else if (vorig.vanaf !== server.vraagStart) startRef.current = { nr, t: Math.min(Date.now(), vorig.t + verschil(vorig.vanaf, server.vraagStart)), vanaf: server.vraagStart };
    if (!sessie.timer) return;
    const tik = () => setResterend(Math.max(0, sessie.timer! - Math.floor((Date.now() - startRef.current!.t) / 1000)));
    tik();
    const id = window.setInterval(tik, 250);
    return () => window.clearInterval(id);
  }, [server?.status, server?.vraagStart, nr, sessie.timer]);

  useEffect(() => {
    if (resterend !== null && resterend > 0 && resterend <= 5) speel('tik');
  }, [resterend]);

  // Afstandsbediening: de quiz verder zetten en afwijkende antwoorden goed- of afkeuren.
  const laatste = nr + 1 >= sessie.vraagVolgorde.length || gedaan;
  const afstand: AfstandDeel = {};
  const acties: Record<string, () => unknown> = {};
  const knop = (id: string, f: () => unknown) => {
    acties[id] = () => !bezig && f();
    return id;
  };
  if (vraag && server?.status === 'vraag') {
    const n = huidige.filter((a) => verbonden.some((s) => s.id === a.spelerId)).length;
    afstand.kop = `Vraag ${nr + 1} / ${sessie.vraagVolgorde.length}`;
    afstand.info = [platteTekst(vraag.tekst), `${n} / ${verbonden.length} ${ob ? 'overblijvers ' : ''}geantwoord`];
    afstand.tot = sessie.timer && startRef.current?.nr === nr ? startRef.current.t + sessie.timer * 1000 : null;
    afstand.knoppen = [{ id: knop(`toon:${nr}`, toonAntwoord), tekst: 'Toon antwoord', soort: 'primair' }];
  } else if (vraag && server?.status === 'antwoord') {
    afstand.kop = `Vraag ${nr + 1} / ${sessie.vraagVolgorde.length}: antwoord`;
    afstand.info = [`✓ ${platteTekst(oplossingVan(vraag).antwoord)}`, `${huidige.filter((a) => a.juist).length} van ${huidige.length} juist`];
    afstand.knoppen = [
      laatste
        ? { id: knop(`einde:${nr}`, () => actie(einde)), tekst: 'Eindstand 🏆', soort: 'primair' }
        : { id: knop(`volgende:${nr}`, volgende), tekst: 'Volgende vraag ▶', soort: 'primair' },
      { id: knop(`stand:${nr}:${toonStand ? 1 : 0}`, () => setToonStand((t) => !t)), tekst: toonStand ? '← Terug naar het antwoord' : '📊 Tussenstand' },
      ...(laatste ? [] : [{ id: knop(`stop:${nr}`, () => actie(einde)), tekst: '⏹ Nu stoppen', soort: 'gevaar' as const, bevestig: 'De quiz nu beëindigen en de eindstand tonen?' }]),
    ];
    if (!isKeuzeVraag(vraag)) {
      const publiek = publiekeVraag(vraag);
      afstand.rijenTitel = 'Antwoorden';
      afstand.rijen = groepeerAntwoorden(huidige).map((g) => {
        const k = kort(g.sleutel);
        return {
          id: k,
          tekst: `${g.juist ? '✅' : g.juist === false ? '❌' : '❔'} ${g.antwoorden.length}× ${platteTekst(antwoordWeergave(publiek, g.tekst), 80)}`,
          knoppen: [
            { id: knop(`goed:${nr}:${k}`, () => zetGroep(g, true)), tekst: '✓', soort: g.juist ? ('primair' as const) : undefined },
            { id: knop(`fout:${nr}:${k}`, () => zetGroep(g, false)), tekst: '✗', soort: g.juist === false ? ('gevaar' as const) : undefined },
          ],
        };
      });
    }
  }
  useAfstand(afstand, acties);
  const toonRef = useRef(toonAntwoord);
  toonRef.current = toonAntwoord;
  const moetTonen = server?.status === 'vraag' && !server.pauze && (iedereen || resterend === 0);
  useEffect(() => {
    if (!moetTonen || autoRef.current === nr) return;
    // Even wachten zodat antwoorden die net op tijd verstuurd werden nog binnenkomen.
    const id = window.setTimeout(
      () => {
        autoRef.current = nr;
        void toonRef.current();
      },
      iedereen ? 800 : 2500,
    );
    return () => window.clearTimeout(id);
  }, [moetTonen, nr, iedereen]);

  if (server === undefined) return <div className="p-10 text-center text-xl text-slate-500">Verbinden met de server…</div>;
  if (server === null) {
    return (
      <div className="mx-auto max-w-xl p-10">
        <Notice tone="warn">Dit live spel bestaat niet meer op de server (gewist na 2 dagen of afgesloten). De bewaarde resultaten vind je onder Resultaten.</Notice>
        <Button className="mt-4" onClick={() => onUpdate({ ...beeindig(sessie), live: { ...live, afgesloten: true } })}>
          Toon de bewaarde resultaten
        </Button>
      </div>
    );
  }

  const stand = server.stand.length ? server.stand : berekenStand(spelers, antwoorden);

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
          startTekst={levens ? 'Start Last man standing' : 'Start de quiz'}
          onStart={volgende}
          onOntkoppel={(id) => actie(() => be.ontkoppel(id))}
          onWisBijnaam={(id) => actie(() => be.wisBijnaam(id))}
        />
      )}

      {(server.status === 'vraag' || server.status === 'antwoord') && vraag && (
        <div className="flex flex-1 flex-col gap-5">
          <div className="flex items-center gap-4 text-lg text-slate-600">
            <span className="font-semibold">
              Vraag {nr + 1} / {sessie.vraagVolgorde.length}
            </span>
            {vraag.categorie && <span>{vraag.categorie}</span>}
            <span className="ml-auto font-mono">code {live.code}</span>
            {resterend !== null && (
              <span className={`rounded-full px-4 py-1 font-mono text-2xl font-bold ${resterend <= 5 ? 'bg-red-100 text-red-700' : 'bg-surface'}`}>{resterend}s</span>
            )}
          </div>
          {server.status === 'vraag' ? (
            <VraagWeergave vraag={vraag} groot />
          ) : vraag.type === 'ordenen' || vraag.type === 'koppelen' ? (
            <div className="text-2xl">
              <VraagWeergave vraag={vraag} getoond />
            </div>
          ) : (
            <VraagTekst vraag={{ tekst: vraag.type === 'invullen' ? tekstMetGaten(vraag.tekst) : vraag.tekst, figuur: vraag.figuur }} className="text-4xl leading-snug font-medium" groot />
          )}

          {server.status === 'vraag' ? (
            <>
              <div className="text-2xl font-semibold">
                {huidige.filter((a) => verbonden.some((s) => s.id === a.spelerId)).length} / {verbonden.length} {ob ? 'overblijvers ' : ''}geantwoord
              </div>
              {ob && levens ? (
                <LevensBord rijen={ob} max={levens} beantwoord={new Set(huidige.map((a) => a.spelerId))} />
              ) : (
                <SpelersRaster
                  sessie={sessie}
                  spelers={spelers}
                  beantwoord={new Set(huidige.map((a) => a.spelerId))}
                  onOntkoppel={(id) => actie(() => be.ontkoppel(id))}
                  onWisBijnaam={(id) => actie(() => be.wisBijnaam(id))}
                />
              )}
              <div className="mt-auto flex gap-3">
                <Button variant="primary" className="px-8 py-3 text-lg" disabled={bezig} onClick={toonAntwoord}>
                  Toon antwoord
                </Button>
              </div>
            </>
          ) : (
            <>
              {ob && levens && <LevensUitslag rijen={ob} nr={nr} gedaan={gedaan} />}
              {toonStand ? (
                ob && levens ? (
                  <LevensBord rijen={ob} max={levens} />
                ) : (
                  <TussenstandScherm rijen={tussenstand(spelers, antwoorden, nr)} nr={nr} aantal={sessie.vraagVolgorde.length} />
                )
              ) : (
                <Antwoorden
                  vraag={vraag}
                  antwoorden={huidige}
                  spelers={spelers}
                  stand={tussenstand(spelers, antwoorden, nr)}
                  rechts={ob && levens ? <LevensLijst rijen={ob} max={levens} /> : undefined}
                  bezig={bezig}
                  onZetGroep={zetGroep}
                />
              )}
            </>
          )}

          {server.status === 'antwoord' && (
            <div className="mt-auto flex gap-3">
              <Button variant="primary" className="px-8 py-3 text-lg" disabled={bezig} onClick={gedaan ? () => actie(einde) : volgende}>
                {nr + 1 < sessie.vraagVolgorde.length && !gedaan ? 'Volgende vraag ▶' : 'Eindstand 🏆'}
              </Button>
              <Button className="px-6 py-3 text-lg" onClick={() => setToonStand((t) => !t)}>
                {toonStand ? '← Terug naar het antwoord' : '📊 Tussenstand'}
              </Button>
              {nr + 1 < sessie.vraagVolgorde.length && !gedaan && (
                <Button className="ml-auto" disabled={bezig} onClick={() => void bevestig('De quiz nu beëindigen en de eindstand tonen?', { ja: 'Beëindigen' }).then((ok) => { if (ok) void actie(einde); })}>
                  ⏹ Nu stoppen
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {server.status === 'einde' && (
        <LiveEinde
          sessie={sessie}
          stand={levens ? stand.map((r) => ({ ...r, toon: r.levens ? '❤️'.repeat(r.levens) : `${r.juist} juist` })) : stand}
          onAfsluiten={afsluiten}
          onBewaar={onBewaar}
          onVerwijder={onVerwijder}
        />
      )}
    </div>
  );
}
