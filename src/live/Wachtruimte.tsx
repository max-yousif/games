import { createContext, useContext } from 'react';
import { QrCode } from '../components/QrCode';
import { Button } from '../components/ui';
import type { Sessie } from '../lib/types';
import { bevestig } from '../lib/bevestig';
import { schermNaam } from './logic';
import type { LiveSpeler } from './types';
import { useAfstand } from './AfstandBord';

/** Link die leerlingen openen op hun laptop. */
export function deelnameLink(code: string, demo: boolean): string {
  return `${window.location.origin}${window.location.pathname}#/live?code=${code}${demo ? '&demo=1' : ''}`;
}

/** De foto's (thumbnails) van de vragenset(s) van het spel, voor in de wachtzaal. */
export const CoverContext = createContext<string[]>([]);

/** Wachtruimte: code en link op het bord, wie al aangemeld is, en de startknop. */
export function Wachtruimte({
  sessie,
  spelers,
  bezig,
  startTekst,
  onStart,
  onOntkoppel,
  onWisBijnaam,
}: {
  sessie: Sessie;
  spelers: LiveSpeler[];
  bezig: boolean;
  startTekst: string;
  onStart: () => void;
  onOntkoppel: (spelerId: string) => void;
  onWisBijnaam: (spelerId: string) => void;
}) {
  const live = sessie.live!;
  const link = deelnameLink(live.code, live.backend === 'lokaal');
  const aantal = spelers.filter((s) => s.verbonden).length;
  const covers = useContext(CoverContext);
  const kanStarten = !bezig && sessie.vraagVolgorde.length > 0;
  useAfstand(
    { kop: 'Wachtzaal', info: [`${aantal} ${aantal === 1 ? 'leerling' : 'leerlingen'} verbonden`], knoppen: kanStarten ? [{ id: 'start', tekst: startTekst, soort: 'primair' }] : [] },
    { start: () => kanStarten && onStart() },
  );
  return (
    <div className="flex flex-1 flex-col items-center gap-6 pt-4">
      {covers.length > 0 ? (
        // Met een foto: code en QR links onder elkaar, de foto groot rechts.
        <div className="flex flex-wrap items-center justify-center gap-10">
          <div>
            <div className="text-lg text-slate-600">Ga naar</div>
            <div className="mt-1 inline-block rounded-xl bg-surface px-5 py-2 font-mono text-2xl shadow-sm select-all">{link.split('?')[0]}</div>
            <div className="mt-3 text-lg text-slate-600">en geef deze code in:</div>
            <div className="font-mono text-7xl font-bold tracking-[0.2em] text-[var(--accent-tekst)]">{live.code}</div>
            <div className="mt-3 flex items-center gap-4">
              <QrCode tekst={link} className="h-40 w-40 shadow-sm" />
              <div className="max-w-40 text-lg text-slate-600">Scan om meteen mee te doen</div>
            </div>
          </div>
          <div className={`grid w-[min(38rem,48vw)] gap-3 ${covers.length > 1 ? 'grid-cols-2' : ''}`} data-covers>
            {covers.map((c, i) => (
              <img key={i} src={c} alt="" className={`w-full rounded-2xl object-cover shadow-md ${covers.length === 1 ? 'aspect-video max-h-[26rem]' : 'aspect-video'}`} />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-10">
          <div className="text-center">
            <div className="text-xl text-slate-600">Ga naar</div>
            <div className="mt-1 rounded-xl bg-surface px-6 py-3 font-mono text-2xl shadow-sm select-all">{link.split('?')[0]}</div>
            <div className="mt-4 text-xl text-slate-600">en geef deze code in:</div>
            <div className="mt-2 font-mono text-8xl font-bold tracking-[0.2em] text-[var(--accent-tekst)]">{live.code}</div>
            <div className="mt-2 text-sm text-slate-500">
              Of rechtstreeks:{' '}
              <a className="underline" href={link} target="_blank" rel="noreferrer">
                {link}
              </a>
            </div>
          </div>
          <div className="text-center">
            <QrCode tekst={link} className="h-64 w-64 shadow-sm" />
            <div className="mt-2 text-lg text-slate-600">Scan om meteen mee te doen</div>
          </div>
        </div>
      )}
      <SpelersRaster sessie={sessie} spelers={spelers} beantwoord={null} onOntkoppel={onOntkoppel} onWisBijnaam={onWisBijnaam} />
      <Button variant="primary" className="px-10 py-4 text-xl" disabled={bezig || sessie.vraagVolgorde.length === 0} onClick={onStart}>
        ▶ {startTekst} ({aantal} {aantal === 1 ? 'speler' : 'spelers'})
      </Button>
    </div>
  );
}

/** Wie aangemeld is (en wie al geantwoord heeft), met loskoppelen en bijnaam wissen. */
export function SpelersRaster({
  sessie,
  spelers,
  beantwoord,
  onOntkoppel,
  onWisBijnaam,
}: {
  sessie: Sessie;
  spelers: LiveSpeler[];
  beantwoord: Set<string> | null;
  onOntkoppel: (spelerId: string) => void;
  onWisBijnaam: (spelerId: string) => void;
}) {
  // Nog niet aangemeld: de namen op de server (voornamen of groepjes), anders de klaslijst.
  const verwacht = sessie.live?.namen ? Object.keys(sessie.live.namen) : sessie.teams[0].leerlingen.map((l) => l.naam);
  const afwezig = verwacht.filter((n) => !spelers.some((s) => s.naam === n && s.verbonden));
  return (
    <div className="flex w-full flex-wrap justify-center gap-2">
      {spelers
        .filter((s) => s.verbonden)
        .map((s) => {
          const klaar = beantwoord?.has(s.id);
          return (
            <span
              key={s.id}
              className={`pop group inline-flex items-center gap-1 rounded-full px-4 py-2 text-lg font-medium ${klaar ? 'bg-emerald-500 text-white' : beantwoord ? 'bg-surface text-slate-700 shadow-sm' : 'bg-[var(--accent-soft)] text-[var(--accent-tekst)]'}`}
            >
              {klaar && '✓ '}
              <span title={s.bijnaam ? s.naam : undefined}>{schermNaam(s)}</span>
              {s.bijnaam && (
                <button
                  type="button"
                  className="ml-1 hidden rounded-full px-1 text-sm opacity-60 group-hover:inline hover:opacity-100"
                  title={`Bijnaam van ${s.naam} wissen`}
                  onClick={() => void bevestig(`De bijnaam "${s.bijnaam}" van ${s.naam} wissen?`, { ja: 'Wissen' }).then((ok) => ok && onWisBijnaam(s.id))}
                >
                  🚫
                </button>
              )}
              <button
                type="button"
                className="ml-1 hidden rounded-full px-1 text-sm opacity-60 group-hover:inline hover:opacity-100"
                title="Loskoppelen (bv. als de leerling van laptop wisselt)"
                onClick={() => void bevestig(`${s.naam} loskoppelen? De leerling kan zich daarna opnieuw aanmelden (ook op een andere laptop).`, { ja: 'Loskoppelen' }).then((ok) => ok && onOntkoppel(s.id))}
              >
                ✕
              </button>
            </span>
          );
        })}
      {afwezig.map((n) => (
        <span key={n} className="rounded-full border border-dashed border-slate-300 px-4 py-2 text-lg text-slate-400">
          {n}
        </span>
      ))}
    </div>
  );
}
