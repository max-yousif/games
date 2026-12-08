import { useEffect, useState } from 'react';
import { BeurtScherm } from '../components/BeurtScherm';
import { Scorebord } from '../components/Scorebord';
import { bordIndeling, bordNiveaus, trekVak } from '../lib/questions';
import { beeindig, gespeeldeVragen, teamAanDeBeurt, teamScores, voegBeurtToe } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { useMuziek } from '../lib/geluid';

/**
 * Quizbord: eerst een overzicht van de categorieën, na een klik het level (de punten); dan een
 * willekeurige vrije vraag van dat level. Met onKies (spelen op de laptops) gaat de vraag naar de laptops.
 */
export function QuizBord({ sessie, onUpdate, onKies }: { sessie: Sessie; onUpdate: (s: Sessie) => void; onKies?: (v: Vraag) => void }) {
  useMuziek('spel');
  const [open, setOpen] = useState<Vraag | null>(null);
  const [categorie, setCategorie] = useState<string | null>(null);
  const gespeeld = gespeeldeVragen(sessie);
  const kolommen = bordIndeling(sessie.vragen).map((k) => ({ ...k, vakken: k.vragen.map((v) => ({ v, punten: v.punten, vrij: !gespeeld.has(v.id) })) }));
  const team = teamAanDeBeurt(sessie);
  const gekozen = kolommen.find((k) => k.categorie === categorie);

  useEffect(() => {
    if (!categorie) return;
    const toets = (e: KeyboardEvent) => e.key === 'Escape' && setCategorie(null);
    document.addEventListener('keydown', toets);
    return () => document.removeEventListener('keydown', toets);
  }, [categorie]);

  function kies(punten: number) {
    const vak = gekozen && trekVak(gekozen.vakken, punten);
    setCategorie(null);
    if (vak) (onKies ? onKies(vak.v) : setOpen(vak.v));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 px-6 pb-6">
      {/* Hoogstens 4 kolommen (2 op een gsm); bij veel categorieën scrolt het bord. */}
      <div
        className={`grid min-h-0 flex-1 auto-rows-[minmax(7rem,1fr)] gap-2 overflow-y-auto sm:gap-3 ${kolommen.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} ${kolommen.length >= 3 ? 'md:grid-cols-3' : ''} ${kolommen.length >= 4 ? 'xl:grid-cols-4' : ''}`}
      >
        {kolommen.map((k) => {
          const vrij = k.vakken.filter((x) => x.vrij).length;
          return (
            <button
              key={k.categorie}
              type="button"
              aria-label={k.categorie}
              disabled={vrij === 0}
              onClick={() => setCategorie(k.categorie)}
              className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-2xl bg-indigo-700 p-3 text-center sm:p-4 text-white shadow-md transition hover:-translate-y-0.5 hover:bg-indigo-600 disabled:translate-y-0 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
              data-categorie={k.categorie}
            >
              <span className="max-w-full text-lg leading-tight font-bold hyphens-auto [overflow-wrap:anywhere] sm:text-2xl xl:text-3xl">{k.categorie}</span>
              <span className="flex flex-wrap justify-center gap-1.5">
                {bordNiveaus(k.vakken).map((n) => (
                  // Vaste kleuren: in de donkere modus mag het geel niet mee omkeren.
                  <span
                    key={n.punten}
                    className={`rounded-full px-2 py-0.5 font-mono text-sm font-bold sm:px-2.5 sm:text-base ${n.vrij ? 'text-black' : 'bg-black/20 text-white/60 line-through'}`}
                    style={n.vrij ? { background: '#fcd34d' } : undefined}
                  >
                    {n.punten}
                    {n.vrij > 1 && <span className="ml-1 text-xs font-semibold opacity-70">×{n.vrij}</span>}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <Scorebord sessie={sessie} scores={teamScores(sessie)} actief={team} />

      {gekozen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-6" onClick={() => setCategorie(null)}>
          <div className="w-full max-w-3xl rounded-3xl bg-surface p-8 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`${gekozen.categorie}: welk level?`}>
            <div className="text-center text-4xl font-bold">{gekozen.categorie}</div>
            <div className="mt-1 text-center text-xl text-slate-500">Welk level?</div>
            <div className="mt-6 grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.min(bordNiveaus(gekozen.vakken).length, 5)}, minmax(0, 1fr))` }}>
              {bordNiveaus(gekozen.vakken).map((n, i) => (
                <button
                  key={n.punten}
                  type="button"
                  aria-label={`Level ${i + 1}: ${n.punten} punten`}
                  disabled={!n.vrij}
                  onClick={() => kies(n.punten)}
                  className="flex flex-col items-center rounded-2xl bg-indigo-600 px-4 py-5 text-white shadow-md transition hover:-translate-y-0.5 hover:bg-indigo-500 disabled:translate-y-0 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
                >
                  <span className="text-lg font-semibold">Level {i + 1}</span>
                  <span className={`font-mono text-5xl font-bold ${n.vrij ? 'text-amber-300' : ''}`}>{n.punten}</span>
                  <span className="mt-1 text-sm opacity-80">{n.vrij ? `nog ${n.vrij}` : 'op'}</span>
                </button>
              ))}
            </div>
            <div className="mt-6 text-center">
              <button type="button" className="rounded-lg px-4 py-2 text-slate-500 hover:bg-slate-100" onClick={() => setCategorie(null)}>
                Andere categorie
              </button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <BeurtScherm
          sessie={sessie}
          team={team}
          vraag={open}
          punten={open.punten}
          dubbel={!!sessie.dubbelIndividueel}
          onAnnuleer={() => setOpen(null)}
          onKlaar={({ leerlingId, juist }) => {
            let s = voegBeurtToe(sessie, { vraagId: open.id, team, leerlingId, juist, punten: juist ? open.punten * (sessie.dubbelIndividueel && leerlingId !== null ? 2 : 1) : 0 });
            if (gespeeldeVragen(s).size >= s.vragen.length) s = beeindig(s);
            onUpdate(s);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
