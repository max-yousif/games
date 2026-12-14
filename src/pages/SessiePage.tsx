import { useEffect, useState, type ButtonHTMLAttributes } from 'react';
import { EindScherm } from '../components/EindScherm';
import { GeluidMenu } from '../components/GeluidMenu';
import { Notice } from '../components/ui';
import { VierOpEenRij, wachtOpZet } from '../games/VierOpEenRij';
import { QuizBord } from '../games/QuizBord';
import { EscapeHost } from '../live/EscapeHost';
import { LiveHost } from '../live/LiveHost';
import { CoverContext } from '../live/Wachtruimte';
import { VerbindingsBolletje } from '../live/VerbindingsBolletje';
import { bouwRooster, winnaar } from '../lib/connectFour';
import { SPEL_NAMEN } from '../lib/exportResults';
import { samenSpelen, speelbareVragen, vragenVoorSpel } from '../lib/questions';
import { ga, href } from '../lib/route';
import { beeindig, nieuweSessie, setIds } from '../lib/session';
import type { Store } from '../lib/store';
import type { Sessie } from '../lib/types';
import { BomSpel } from '../games/BomSpel';
import { bomWinnaar, nieuweBom } from '../lib/bom';
import { CodekrakerHost } from '../live/CodekrakerHost';
import { CodewedstrijdHost } from '../live/CodewedstrijdHost';
import { CluedoHost } from '../live/CluedoHost';
import { TerritoriumHost } from '../live/TerritoriumHost';
import { GrafiekjachtHost } from '../live/GrafiekjachtHost';
import { PuzzelHost } from '../live/PuzzelHost';
import { ChallengerHost } from '../live/ChallengerHost';
import { TeambordHost } from '../live/TeambordHost';
import { TouwtrekHost } from '../live/TouwtrekHost';
import { VierDuelHost } from '../live/VierDuelHost';
import { KwadratentorenHost } from '../live/KwadratentorenHost';
import { TEAMBORD_SPELLEN } from '../live/teambord';
import { useWakker } from '../lib/useWakker';
import { bevestig } from '../lib/bevestig';
import { LIVE_SPELLEN } from '../lib/spellen';
import { AfstandBord, usePauzeKnop } from '../live/AfstandBord';
import { backend } from '../live/config';

/** Maakt de laatste handeling ongedaan (bij vier op een rij eerst de laatste schijf). */
export function ongedaanMaken(s: Sessie): Sessie {
  const basis = { ...s, beeindigd: null };
  if (s.spelType === 'vieropeenrij' && s.zetten.length > 0 && wachtOpZet(s) === null && s.beurten.at(-1)?.juist) {
    return { ...basis, zetten: s.zetten.slice(0, -1) };
  }
  return { ...basis, beurten: s.beurten.slice(0, -1) };
}

export function SessiePage({ id, store }: { id: string; store: Store }) {
  const sessie = store.sessies.find((s) => s.id === id);
  const [volScherm, setVolScherm] = useState(false);

  useEffect(() => {
    const onChange = () => setVolScherm(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Tijdens een live spel kijkt deze laptop alles na: wakker houden en niet per ongeluk sluiten.
  useWakker(!!sessie?.live && !sessie.live.afgesloten);

  if (!sessie) {
    return (
      <div className="mx-auto max-w-xl p-10">
        <Notice tone="warn">
          Dit spel werd niet gevonden. <a className="underline" href={href({ pagina: 'start' })}>Naar de startpagina</a>
        </Notice>
      </div>
    );
  }

  function opnieuw() {
    const s = sessie!;
    const bronnen = setIds(s.setId).flatMap((id) => store.sets.filter((x) => x.id === id));
    const set = bronnen.length ? samenSpelen(bronnen) : undefined;
    const vragen = set ? vragenVoorSpel(s.spelType, speelbareVragen(set)) : s.vragen;
    const nieuw = nieuweSessie({
      spelType: s.spelType,
      set: set ?? { id: s.setId, titel: s.setTitel, beschrijving: '', vak: 'andere', leerjaar: '', vragen, aangemaakt: s.gestart, gewijzigd: s.gestart },
      vragen,
      klasNaam: s.klasNaam,
      teams: s.teams,
      timer: s.timer,
      naamVolgorde: s.naamVolgorde,
    });
    if (s.bom) nieuw.bom = nieuweBom(s.teams.length, s.bom.tijd);
    store.bewaarSessie(nieuw);
    ga({ pagina: 'sessie', id: nieuw.id });
  }

  // Afsluiten zonder opslaan: eerst weg van deze pagina, dan de sessie wissen.
  function verwijder() {
    const id = sessie!.id;
    ga({ pagina: 'start' });
    store.setSessies((all) => all.filter((x) => x.id !== id));
  }

  const vierWinnaar =
    sessie.spelType === 'vieropeenrij' ? (winnaar(bouwRooster(sessie.zetten))?.team ?? null) : sessie.spelType === 'bom' ? bomWinnaar(sessie) : undefined;
  const isLive = LIVE_SPELLEN.includes(sessie.spelType) || !!sessie.live?.vierduel;
  const opLaptops = !!sessie.live && TEAMBORD_SPELLEN.includes(sessie.spelType) && !sessie.live.vierduel;
  const liveLoopt = (isLive || opLaptops) && !!sessie.live && !sessie.live.afgesloten;
  // Bij de bom niet: de ontploffingen en de houder zouden niet mee teruggaan.
  const kanOngedaan = sessie.beurten.length > 0 && !isLive && sessie.spelType !== 'bom';

  // Foto's van de vragenset(s) voor de wachtzaal (niet bij de puzzel: dat zou de oplossing verklappen).
  const covers = sessie.spelType === 'puzzel' ? [] : setIds(sessie.setId).flatMap((id) => store.sets.find((x) => x.id === id)?.cover ?? []);

  const scherm = (
    <div className="flex h-screen flex-col bg-slate-100">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:flex-nowrap sm:px-6 sm:py-3">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
          <div className="truncate text-lg font-bold sm:text-xl">{sessie.setTitel}</div>
          <div className="text-sm text-slate-500">
            {SPEL_NAMEN[sessie.spelType]} · {sessie.klasNaam}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
          {(isLive || opLaptops) && !sessie.live?.afgesloten && <VerbindingsBolletje />}
          {!isLive && !opLaptops && (
            <ToolKnop onClick={() => store.bewaarSessie(ongedaanMaken(sessie))} disabled={!kanOngedaan} title="Laatste beurt ongedaan maken" icoon="↶" tekst="Ongedaan maken" />
          )}
          <GeluidMenu />
          <ToolKnop onClick={() => (volScherm ? document.exitFullscreen() : document.documentElement.requestFullscreen())} icoon={volScherm ? '⤡' : '⤢'} tekst={volScherm ? 'Venster' : 'Volledig scherm'} />
          {liveLoopt && <PauzeKnop />}
          {!sessie.beeindigd && (
            <ToolKnop
              onClick={async () => (!liveLoopt || (await bevestig('Naar de startpagina? Tot je terugkeert, wordt er niets nagekeken en wachten de leerlingen.', { ja: 'Naar de startpagina' }))) && ga({ pagina: 'start' })}
              title="Het spel blijft bewaard; je kan het later hervatten"
              icoon={liveLoopt ? '🏠' : '⏸'}
              tekst={liveLoopt ? 'Startpagina' : 'Pauzeren'}
            />
          )}
          {!sessie.beeindigd && !isLive && (
            <ToolKnop onClick={() => void bevestig('Het spel beëindigen en de eindstand tonen?', { ja: 'Beëindigen' }).then((ok) => ok && store.bewaarSessie(beeindig(sessie)))} icoon="⏹" tekst="Stoppen" />
          )}
        </div>
      </header>

      {sessie.live?.vierduel ? (
        <VierDuelHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.live && TEAMBORD_SPELLEN.includes(sessie.spelType) ? (
        <TeambordHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'touwtrek' ? (
        <TouwtrekHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'challenger' ? (
        <ChallengerHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'puzzel' ? (
        <PuzzelHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'grafiekjacht' ? (
        <GrafiekjachtHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'territorium' ? (
        <TerritoriumHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'cluedo' ? (
        <CluedoHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'kwadratentoren' ? (
        <KwadratentorenHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'codewedstrijd' ? (
        <CodewedstrijdHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'codekraker' ? (
        <CodekrakerHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.spelType === 'escape' || sessie.spelType === 'whodunit' ? (
        <EscapeHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : isLive ? (
        <LiveHost sessie={sessie} onUpdate={store.bewaarSessie} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
      ) : sessie.beeindigd ? (
        <div className="flex-1 overflow-y-auto">
          <EindScherm sessie={sessie} winnaar={vierWinnaar} onOpnieuw={opnieuw} onBewaar={() => store.telGespeeld(sessie.id)} onVerwijder={verwijder} />
        </div>
      ) : sessie.spelType === 'quizbord' ? (
        <QuizBord sessie={sessie} onUpdate={store.bewaarSessie} />
      ) : sessie.spelType === 'bom' ? (
        <BomSpel sessie={sessie} onUpdate={store.bewaarSessie} />
      ) : (
        <VierOpEenRij sessie={sessie} onUpdate={store.bewaarSessie} />
      )}
    </div>
  );

  return (
    <CoverContext.Provider value={covers}>
      {liveLoopt ? (
        <AfstandBord be={backend(sessie.live!.backend)} sessieId={sessie.live!.sessieId} spel={SPEL_NAMEN[sessie.spelType]} titel={sessie.setTitel} code={sessie.live!.code}>
          {scherm}
        </AfstandBord>
      ) : (
        scherm
      )}
    </CoverContext.Provider>
  );
}

/** Live spel: alle laptops even stilzetten (ook met de afstandsbediening). */
function PauzeKnop() {
  const p = usePauzeKnop();
  if (!p || p.pauze === null) return null;
  return <ToolKnop onClick={() => p.zet(!p.pauze)} icoon={p.pauze ? '▶' : '⏸'} tekst={p.pauze ? 'Verder' : 'Pauze'} title="Alle laptops even stilzetten" />;
}

/** Knop in de bovenbalk; op een gsm of klein scherm enkel het icoon. */
function ToolKnop({ icoon, tekst, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icoon: string; tekst: string }) {
  return (
    <button type="button" {...props} aria-label={`${icoon} ${tekst}`} className="rounded-lg bg-surface px-3 py-2 text-sm font-medium whitespace-nowrap shadow-sm hover:bg-slate-50 disabled:opacity-40">
      {icoon}
      <span className="hidden md:inline"> {tekst}</span>
    </button>
  );
}
