import { useState } from 'react';
import { CoverFout, maakPuzzelFoto } from '../../lib/cover';
import { STUKJES } from '../../live/puzzel';
import { Keuze, TotaleTijd, Wachttijd, type InstellingenProps, type SpelDef } from './gedeeld';

/** De foto van de puzzel staat bij de (eerste) vragenset. */
function PuzzelFoto({ ctx }: InstellingenProps) {
  const { puzzelFoto, set, hoofdSet, store } = ctx;
  const [fotoFout, setFotoFout] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {puzzelFoto ? (
        <img src={puzzelFoto} alt="Foto van de puzzel" className="h-28 rounded-lg object-cover shadow-sm" data-puzzelfoto />
      ) : (
        <div className="flex h-28 w-40 items-center justify-center rounded-lg bg-slate-100 text-4xl" aria-hidden>
          🧩
        </div>
      )}
      <div className="space-y-2">
        <label className="inline-block cursor-pointer rounded-lg border border-slate-300 bg-surface px-3 py-2 font-medium hover:bg-slate-50">
          📷 {puzzelFoto ? 'Andere foto' : 'Foto kiezen'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Foto voor de puzzel"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f || !set) return;
              setFotoFout(null);
              maakPuzzelFoto(f).then(
                (foto) => store.setSets((all) => all.map((x) => (x.id === hoofdSet?.id ? { ...x, puzzelFoto: foto } : x))),
                (err) => setFotoFout(err instanceof CoverFout ? err.message : 'Deze afbeelding kon niet gelezen worden.'),
              );
            }}
          />
        </label>
        {fotoFout && <p className="text-red-600">{fotoFout}</p>}
      </div>
    </div>
  );
}

export const PUZZEL: SpelDef = {
  type: 'puzzel',
  icoon: '🧩',
  naam: 'Puzzel',
  tekst: 'Elk juist antwoord geeft een puzzelstukje.',
  uitleg: 'Elk juist antwoord geeft een stukje van de foto; de leerling sleept het naar de juiste plaats. Wie de puzzel als eerste af heeft, wint. De foto blijft bij de vragenset.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <TotaleTijd {...p} />
      <Keuze label="Aantal stukjes" id="stukjes" breedte="w-40" waarde={p.k.stukjes} onChange={(w) => p.zet('stukjes', Number(w))} opties={STUKJES.map((n) => [n, n] as const)} />
      <Wachttijd {...p} />
    </>
  ),
  Extra: PuzzelFoto,
};
