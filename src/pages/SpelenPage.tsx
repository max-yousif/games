import { useMemo, useState } from 'react';
import { GeluidMenu } from '../components/GeluidMenu';
import { Button, Notice, PageHeader, Section } from '../components/ui';
import { supabaseIngesteld } from '../live/config';
import { metOpgaven, nodigeVragen, opgaveVragen, STANDAARD_THEMA, themaProblemen, trekOplossing } from '../live/cluedo';
import { raadselProblemen } from '../live/whodunit';
import { LiveFout } from '../live/types';
import { samenSpelen, speelbareVragen, vragenVoorSpel } from '../lib/questions';
import { ga, href } from '../lib/route';
import { maakTeams } from '../lib/session';
import { korteNamen, naamVolgordeVan } from '../lib/students';
import type { Store } from '../lib/store';
import type { Leerling, Sessie, SpelType, Team } from '../lib/types';
import { VraagKeuze } from '../components/VraagKeuze';
import { klasJaar } from './KlassenPage';
import { bewaarInstellingen, leesInstellingen } from '../lib/instellingen';
import { SPELLEN, spelDef } from './spelen';
import { KnopKeuze, type InstellingenProps } from './spelen/gedeeld';
import { BEGIN_KEUZES, KAN_IN_TEAMS, LIVE_SPELLEN, metOnthouden, teamsVoor, type Keuzes } from './spelen/keuzes';
import { useCluedoKeuze } from './spelen/Cluedo';
import { KiesSpel } from './spelen/KiesSpel';
import { KiesKlas } from './spelen/KiesKlas';
import { KiesVragenset, useSetFilters } from './spelen/KiesVragenset';
import { Teams } from './spelen/Teams';
import { startLive, startOpBord, startOpLaptops, type Start } from './spelen/starten';
import { bewaarVraagKeuze, leesVraagKeuze } from './spelen/vraagkeuze';
import { BORD_SPELLEN } from '../lib/spellen';
import { bewaarRecent, kanOpnieuw, leesRecent, recenteSpellen, type Opnieuw } from '../lib/recent';

type Stap = 1 | 2 | 3 | 4;

export function SpelenPage({ setId, opnieuw, store }: { setId?: string; opnieuw?: Opnieuw; store: Store }) {
  // Eigen sets en die van collega's die met jou delen (die kan je enkel spelen).
  const alleSets = useMemo(() => [...store.sets, ...store.gedeeld.map((g) => g.set)], [store.sets, store.gedeeld]);
  const vanWie = useMemo(() => new Map(store.gedeeld.map((g) => [g.set.id, g.van])), [store.gedeeld]);
  // "Opnieuw": hetzelfde spel, dezelfde klas en sets, meteen bij de instellingen (als alles nog bestaat).
  const [terug] = useState(() => (opnieuw && kanOpnieuw(opnieuw, alleSets, store.klassen) ? opnieuw : null));
  // Anders niets vooraf gekozen: zo kan je niet per ongeluk met de verkeerde vragenset of klas starten.
  const [stap, setStap] = useState<Stap>(terug ? 4 : 1);
  // Eén of meer vragensets (meerdere: samen in dit spel, de sets zelf blijven apart).
  const [gekozenSets, setGekozenSets] = useState<string[]>(terug ? terug.sets : setId ? [setId] : []);
  const [spel, setSpel] = useState<SpelType | null>(terug?.spel ?? null);
  // null = nog niet gekozen, '' = zonder klas.
  const [klasId, setKlasId] = useState<string | null>(terug?.klas ?? null);
  const filters = useSetFilters();
  const [k, setKeuzes] = useState<Keuzes>(() => (terug ? beginKeuzes(terug.spel, terug.klas) : BEGIN_KEUZES));
  const [recent] = useState(() => recenteSpellen(leesRecent()));
  const zet: InstellingenProps['zet'] = (naam, waarde) => setKeuzes((x) => ({ ...x, [naam]: waarde }));
  // Zonder live server (enkel bij het testen van de website) speelt alles in deze browser.
  const demo = !supabaseIngesteld;
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const klas = store.klassen.find((x) => x.id === klasId) ?? null;
  const bronSets = useMemo(() => gekozenSets.flatMap((id) => alleSets.filter((s) => s.id === id)), [gekozenSets, alleSets]);
  // De eerste gekozen set: daar komen een nieuwe puzzelfoto, raadsel of Cluedo-thema bij.
  const hoofdSet = bronSets[0] ?? null;
  const set = useMemo(() => (bronSets.length ? samenSpelen(bronSets) : null), [bronSets]);
  const gekozenSet = set?.id ?? '';
  const alleVragen = set ? vragenVoorSpel(spel, speelbareVragen(set)) : [];
  // Vragen die niet meedoen in dit spel (de vragenset zelf blijft ongewijzigd).
  const [uit, setUit] = useState<Set<string>>(() => (terug && set ? leesVraagKeuze(set.id, terug.klas) : new Set()));
  const vragen = alleVragen.filter((v) => !uit.has(v.id));
  // Live quiz met een aantal vragen: evenveel uit elke gekozen set en categorie (bij de start getrokken).
  const liveAantal = (spel === 'live' || spel === 'overblijver') && k.aantalLive > 0 && k.aantalLive < vragen.length ? k.aantalLive : 0;
  // Enkel het quizbord kan ook vooraan op het bord (zonder laptops); bom en vier op een rij altijd op de laptops.
  const kanOpLaptops = spel !== null && BORD_SPELLEN.includes(spel);
  const opLaptops = spel === 'quizbord' ? k.opLaptops : kanOpLaptops;
  const vierDuels = spel === 'vieropeenrij' && k.vierGroep > 0;
  const isLive = spel !== null && LIVE_SPELLEN.includes(spel);
  const zonderSet = spel === 'grafiekjacht';
  const inTeams = spel !== null && KAN_IN_TEAMS.includes(spel) && k.teamGrootte > 0;
  // De foto van de puzzel staat bij de vragenset (anders de cover).
  const puzzelFoto = set?.puzzelFoto ?? set?.cover ?? null;
  const cluedo = useCluedoKeuze(alleSets.find((s) => s.id === (terug?.sets[0] ?? setId ?? alleSets[0]?.id)));
  const cluedoFouten =
    spel === 'cluedo'
      ? [
          ...themaProblemen(cluedo.thema),
          ...(cluedo.thema.metVragen && vragen.length < nodigeVragen(cluedo.thema) ? [`Elke kaart behalve de oplossing heeft een vraag nodig: ${nodigeVragen(cluedo.thema)} vragen, er zijn er ${vragen.length} gekozen.`] : []),
        ]
      : [];
  const raadselFouten = spel === 'whodunit' ? raadselProblemen(set?.raadsel) : [];
  const aantalTeams = vierDuels || isLive ? 1 : spel === 'vieropeenrij' ? 2 : k.aantal;
  // Op het scherm enkel voornamen (met initiaal bij dezelfde voornaam).
  const naamVolgorde = klas ? naamVolgordeVan(klas.leerlingen.map((l) => l.naam), klas.naamVolgorde) : undefined;
  const kort = useMemo(() => {
    const l = klas?.leerlingen ?? [];
    const namen = korteNamen(
      l.map((x) => x.naam),
      naamVolgorde,
    );
    return new Map(l.map((x, i) => [x.id, namen[i]]));
  }, [klas, naamVolgorde]);
  const kortNaam = (l: Leerling) => kort.get(l.id) ?? l.naam;

  const [teams, setTeams] = useState<Team[]>(() => maakTeams(klas?.leerlingen ?? [], terug ? teamsVoor(terug.spel, k.aantal) : aantalTeams));
  const [afwezig, setAfwezig] = useState<Leerling[]>([]);
  const verdeel = (leerlingen = klas?.leerlingen ?? [], n = aantalTeams, zonder = afwezig) => {
    const aanwezig = leerlingen.filter((l) => !zonder.some((a) => a.id === l.id));
    setTeams(maakTeams(aanwezig, n));
  };

  /** Start het spel; bij een fout blijft de pagina staan met de melding. */
  async function begin(maak: () => Promise<Sessie | string>, melding: string) {
    setBezig(true);
    setFout(null);
    try {
      const sessie = await maak();
      if (typeof sessie === 'string') {
        setFout(sessie);
        return;
      }
      store.bewaarSessie(sessie);
      ga({ pagina: 'sessie', id: sessie.id });
    } catch (e) {
      setFout(e instanceof LiveFout ? e.message : melding);
    } finally {
      setBezig(false);
    }
  }

  function start() {
    if (!(set || zonderSet) || !spel) return;
    bewaarInstellingen(spel, klasId ?? '', { ...k, opLaptops });
    bewaarRecent({ spel, sets: zonderSet ? [] : gekozenSets, klas: klasId ?? '' });
    const gegevens: Start = { spel, set, bronSets, vragen, liveAantal, klas, teams, naamVolgorde, kortNaam, k, demo, puzzelFoto, cluedoThema: cluedo.thema };
    if (isLive) {
      void begin(() => startLive(gegevens), 'Het live spel kon niet gestart worden. Controleer de internetverbinding.');
      return;
    }
    if (kanOpLaptops && opLaptops) {
      void begin(() => startOpLaptops(gegevens), 'Het spel kon niet gestart worden. Controleer de internetverbinding.');
      return;
    }
    const sessie = startOpBord(gegevens);
    store.bewaarSessie(sessie);
    ga({ pagina: 'sessie', id: sessie.id });
  }

  const spelInfo = SPELLEN.find((s) => s.type === spel) ?? null;
  const klasGekozen = klasId !== null;

  /** De instellingen van de vorige keer met dit spel (en deze klas) terugzetten; geeft het aantal teams. */
  function laadInstellingen(type: SpelType, kid: string): number {
    const nieuw = metOnthouden(k, type, leesInstellingen(type, kid));
    setKeuzes(nieuw);
    return teamsVoor(type, nieuw.aantal);
  }

  function kiesSpel(type: SpelType) {
    setSpel(type);
    const n = klasId !== null ? laadInstellingen(type, klasId) : teamsVoor(type, k.aantal);
    verdeel(klas?.leerlingen, n, afwezig);
    if (zonderTimer(type, k, klasId ?? '')) zet('timer', type === 'overblijver' ? 20 : 30);
    setStap(klasGekozen ? (set || type === 'grafiekjacht' ? 4 : 3) : 2);
  }

  function kiesSets(ids: string[]) {
    const s = samenSpelen(ids.flatMap((id) => alleSets.filter((x) => x.id === id)));
    setGekozenSets(ids);
    setUit(leesVraagKeuze(s.id, klasId ?? ''));
    cluedo.laad(s.cluedo ?? STANDAARD_THEMA);
    cluedo.setOpen(Boolean(s.cluedo));
  }

  function kiesSet(id: string) {
    kiesSets([id]);
    setStap(4);
  }

  /** Een set erbij nemen of weglaten (meerdere sets samen spelen). */
  function wisselSet(id: string) {
    const ids = gekozenSets.includes(id) ? gekozenSets.filter((x) => x !== id) : [...gekozenSets, id];
    if (ids.length) kiesSets(ids);
    else setGekozenSets([]);
  }

  function kiesKlas(id: string) {
    setKlasId(id);
    setAfwezig([]);
    const kl = store.klassen.find((x) => x.id === id);
    verdeel(kl?.leerlingen ?? [], spel ? laadInstellingen(spel, id) : aantalTeams, []);
    // Vragensets meteen gefilterd op het jaar en de uren van de klas (zonder: alle).
    filters.setJaar(kl ? (klasJaar(kl) ?? 0) : 0);
    filters.setUren(kl?.uren ?? 0);
    if (gekozenSet) setUit(leesVraagKeuze(gekozenSet, id));
    setStap(set || zonderSet ? 4 : 3);
  }

  const stappen: { nr: Stap; titel: string; kort?: string; waarde: string | null; kan: boolean }[] = [
    { nr: 1, titel: 'Spel', waarde: spelInfo ? `${spelInfo.icoon} ${spelInfo.naam}` : null, kan: true },
    { nr: 2, titel: 'Klas', waarde: klasGekozen ? (klas ? `${klas.naam} (${klas.leerlingen.length})` : 'Zonder klas') : null, kan: spel !== null },
    { nr: 3, titel: 'Vragenset', kort: 'Set', waarde: zonderSet ? 'niet nodig' : (set?.titel ?? null), kan: spel !== null && klasGekozen && !zonderSet },
    { nr: 4, titel: 'Instellingen en start', kort: 'Start', waarde: null, kan: spel !== null && (set !== null || zonderSet) && klasGekozen },
  ];

  const kanStarten = zonderSet
    ? klasGekozen && k.basissen.length > 0 && !bezig && !(!demo && !store.account.leerkracht)
    : (spel !== 'puzzel' || puzzelFoto !== null) && spel !== null && set !== null && klasGekozen && (vragen.length > 0 || (spel === 'cluedo' && metOpgaven(cluedo.thema))) && !bezig && !((isLive || (kanOpLaptops && opLaptops)) && !demo && !store.account.leerkracht) && raadselFouten.length === 0 && cluedoFouten.length === 0;

  const def = spel ? spelDef(spel) : null;
  const p: InstellingenProps = { k, zet, ctx: { set, bronSets, hoofdSet, vragen, klas, store, verdeel: (l, n) => verdeel(l, n), puzzelFoto, raadselFouten, cluedo } };

  return (
    <div className="space-y-6">
      <PageHeader title="Spelen">
        <GeluidMenu />
      </PageHeader>

      {/* Stappen: wat al gekozen is, staat erbij; klik om het te wijzigen. */}
      <ol className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label="Stappen">
        {stappen.map((st) => (
          <li key={st.nr}>
            <button
              type="button"
              disabled={!st.kan}
              onClick={() => setStap(st.nr)}
              aria-current={stap === st.nr ? 'step' : undefined}
              className={`flex h-full w-full flex-col items-center gap-1 rounded-xl border-2 px-1 py-1.5 text-center transition disabled:opacity-40 sm:flex-row sm:gap-3 sm:px-3 sm:py-2 sm:text-left ${
                stap === st.nr ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${st.waarde ? 'bg-emerald-500 text-white' : stap === st.nr ? 'bg-[var(--accent)] text-white' : 'bg-slate-200 text-slate-600'}`}
              >
                {st.waarde ? '✓' : st.nr}
              </span>
              <span className="w-full min-w-0">
                <span className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                  <span className="sm:hidden">{st.kort ?? st.titel}</span>
                  <span className="hidden sm:inline">{st.titel}</span>
                </span>
                <span className="hidden truncate font-semibold sm:block">{st.waarde ?? (st.nr === 4 ? '' : 'kies…')}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      {stap === 1 && <KiesSpel spel={spel} recent={recent} onKies={kiesSpel} />}

      {stap === 3 && (
        <KiesVragenset filters={filters} alleSets={alleSets} vanWie={vanWie} set={set} gekozenSets={gekozenSets} spel={spel} onKies={kiesSet} onWissel={wisselSet} onVerder={() => setStap(4)} />
      )}

      {stap === 2 && <KiesKlas klassen={store.klassen} klasId={klasId} onKies={kiesKlas} />}

      {stap === 4 && spel && def && (set || zonderSet) && klasGekozen && (
        <>
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-4">
            <div className="min-w-0 flex-1 text-lg">
              <strong>
                {zonderSet
                  ? `${k.aantalGrafieken} grafieken`
                  : spel === 'cluedo' && cluedo.thema.metVragen
                    ? `${nodigeVragen(cluedo.thema)} opgaven`
                    : spel === 'cluedo' && metOpgaven(cluedo.thema)
                      ? `${opgaveVragen(cluedo.thema, trekOplossing(cluedo.thema, () => 0), set!.vragen).length} opgaven`
                      : `${liveAantal || vragen.length} ${spel === 'codewedstrijd' ? 'opdrachten' : 'vragen'}`}
              </strong>
              {klas && <> · {klas.leerlingen.length - afwezig.length} aanwezig</>}
            </div>
            <div className="flex flex-col items-end gap-1">
              <Button variant="primary" className="px-8 py-3 text-base" disabled={!kanStarten} onClick={start}>
                {bezig ? 'Bezig…' : '▶ Start het spel'}
              </Button>
              {fout && <span className="text-sm text-red-600">{fout}</span>}
            </div>
          </div>

          <Section step={4} title={isLive || vierDuels ? 'Instellingen' : 'Instellingen en teams'}>
            <details className="mb-4 text-sm">
              <summary className="cursor-pointer text-slate-500 hover:text-slate-700">📖 Speluitleg</summary>
              <p className="mt-2 max-w-3xl text-slate-600">{def.uitleg}</p>
            </details>
            {def.Boven && <def.Boven {...p} />}
            <div className="mb-4 flex flex-wrap items-end gap-4">
              {def.Keuzes && <def.Keuzes {...p} />}
              {klas && !isLive && !vierDuels && <Button onClick={() => verdeel()}>🔀 Opnieuw verdelen</Button>}
            </div>

            {isLive && (
              <div className="mb-4 space-y-2 text-sm">
                {def.Extra && <def.Extra {...p} />}
                {klas && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={k.vrijeNaam} onChange={(e) => zet('vrijeNaam', e.target.checked)} />
                    Ook namen buiten de klaslijst toelaten
                  </label>
                )}
                {supabaseIngesteld && !demo && !store.account.leerkracht && (
                  <Notice tone="warn">
                    Live spelen met echte laptops kan enkel als leerkracht.{' '}
                    <a className="font-semibold underline" href={href({ pagina: 'aanmelden' })}>
                      Meld je aan
                    </a>
                    .
                  </Notice>
                )}
              </div>
            )}

            {((kanOpLaptops && opLaptops) || spel === 'touwtrek' || inTeams) && (
              <KnopKeuze
                label="Teams"
                waarde={k.zelfKiezen}
                onChange={(w) => zet('zelfKiezen', w)}
                opties={[
                  [false, '🎲 Willekeurige teams'],
                  [true, '🙋 Leerlingen kiezen zelf'],
                ]}
              />
            )}
            {kanOpLaptops && opLaptops && klas && (
              <label className="mb-3 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={k.vrijeNaam} onChange={(e) => zet('vrijeNaam', e.target.checked)} />
                Ook namen buiten de klaslijst toelaten
              </label>
            )}
            {kanOpLaptops && opLaptops && supabaseIngesteld && !demo && !store.account.leerkracht && (
              <div className="mb-3">
                <Notice tone="warn">
                  Spelen op de laptops kan enkel als leerkracht.{' '}
                  <a className="font-semibold underline" href={href({ pagina: 'aanmelden' })}>
                    Meld je aan
                  </a>
                  .
                </Notice>
              </div>
            )}
            {def.Onder && <def.Onder {...p} />}
            <Teams teams={teams} setTeams={setTeams} afwezig={afwezig} setAfwezig={setAfwezig} isLive={isLive} klas={klas} kortNaam={kortNaam} />
          </Section>

          {set && !zonderSet && alleVragen.length > 1 && (
            <Section title="Vragen">
              <p className="mb-2 text-sm text-slate-500">
                {alleVragen.length < set.vragen.length && `${set.vragen.length - alleVragen.length} onvolledige vragen worden overgeslagen. `}
                {bronSets.length === 1 && (
                  <a className="text-[var(--accent-tekst)] underline" href={href({ pagina: 'set', id: set.id })}>
                    Vragenset bewerken
                  </a>
                )}
              </p>
              <VraagKeuze
                key={`${gekozenSet}:${klasId}`}
                vragen={alleVragen}
                uit={uit}
                onChange={(u) => {
                  setUit(u);
                  bewaarVraagKeuze(gekozenSet, klasId ?? '', u);
                }}
              />
            </Section>
          )}
        </>
      )}
    </div>
  );
}

/** Live quiz en Last man standing beginnen met een timer, tenzij anders onthouden. */
function zonderTimer(type: SpelType, k: Keuzes, klasId: string) {
  return (type === 'live' || type === 'overblijver') && k.timer === null && leesInstellingen(type, klasId).timer === undefined;
}

/** De onthouden instellingen van dit spel en deze klas (zoals bij het kiezen van het spel). */
function beginKeuzes(type: SpelType, klasId: string): Keuzes {
  const k = metOnthouden(BEGIN_KEUZES, type, leesInstellingen(type, klasId));
  return zonderTimer(type, k, klasId) ? { ...k, timer: type === 'overblijver' ? 20 : 30 } : k;
}

