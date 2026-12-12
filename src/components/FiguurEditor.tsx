import { useState } from 'react';
import { CoverFout, maakVraagAfbeelding } from '../lib/cover';
import { FUNCTIE_KLEUREN, FUNCTIE_NAMEN, STANDAARD_VENSTER, vensterVan } from '../lib/figuur';
import type { Figuur, GrafiekFiguur } from '../lib/types';
import { functieVan } from '../lib/wiskunde';
import { Button, FileButton, inputClass, labelClass } from './ui';
import { GrafiekTekening } from './VraagFiguur';

/** De eerste afbeelding uit een plak- of sleepactie (bv. een schermafdruk), of null. */
export function afbeeldingUit(lijst: DataTransfer | null): File | null {
  for (const item of Array.from(lijst?.items ?? [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile();
  }
  return null;
}

/** Afbeelding en grafiek bij een vraag bewerken. */
export function FiguurEditor({ figuur, onChange, fout, setFout }: { figuur?: Figuur; onChange: (f: Figuur | undefined) => void; fout: string | null; setFout: (f: string | null) => void }) {
  const [bezig, setBezig] = useState(false);
  const zet = (f: Figuur) => onChange(f.afbeelding || f.grafiek ? f : undefined);

  async function kies(bestand: Blob) {
    setBezig(true);
    try {
      setFout(null);
      zet({ ...figuur, afbeelding: await maakVraagAfbeelding(bestand) });
    } catch (e) {
      setFout(e instanceof CoverFout ? e.message : 'De afbeelding kon niet verwerkt worden.');
    } finally {
      setBezig(false);
    }
  }

  const grafiek = figuur?.grafiek;
  const zetGrafiek = (g: GrafiekFiguur | undefined) => zet({ ...figuur, grafiek: g });

  return (
    <div
      className="space-y-3"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const f = afbeeldingUit(e.dataTransfer);
        if (f) {
          e.preventDefault();
          void kies(f);
        }
      }}
      data-figuur-editor
    >
      <div className="flex flex-wrap items-center gap-2">
        <FileButton accept="image/*" onFile={(f) => void kies(f)}>
          🖼️ {figuur?.afbeelding ? 'Andere afbeelding…' : 'Afbeelding…'}
        </FileButton>
        {!grafiek && <Button onClick={() => zetGrafiek({ functies: [''] })}>📈 Grafiek</Button>}
        <span className="text-xs text-slate-500">of plak een afbeelding (Ctrl+V)</span>
        {bezig && <span className="text-sm text-slate-500">Verkleinen…</span>}
      </div>
      {fout && <p className="text-sm text-red-600">{fout}</p>}

      {figuur?.afbeelding && (
        <div className="flex items-start gap-3">
          <img src={figuur.afbeelding} alt="Afbeelding bij de vraag" className="max-h-32 max-w-[60%] rounded-lg border border-slate-200 object-contain" />
          <button type="button" className="cursor-pointer text-sm text-red-600 hover:underline" onClick={() => zet({ ...figuur, afbeelding: undefined })}>
            verwijderen
          </button>
        </div>
      )}

      {grafiek && <GrafiekVelden grafiek={grafiek} onChange={zetGrafiek} />}
    </div>
  );
}

function GrafiekVelden({ grafiek, onChange }: { grafiek: GrafiekFiguur; onChange: (g: GrafiekFiguur | undefined) => void }) {
  const v = vensterVan(grafiek);
  const zetFunctie = (i: number, t: string) => onChange({ ...grafiek, functies: grafiek.functies.map((x, j) => (j === i ? t : x)) });
  const zetVenster = (k: keyof typeof v, waarde: string) => {
    const getal = Number(waarde.replace(',', '.'));
    if (waarde.trim() === '' || !Number.isFinite(getal)) return;
    onChange({ ...grafiek, venster: { ...v, [k]: getal } });
  };
  const vensterVeld = (k: keyof typeof v, label: string, naam: string) => (
    <label className="flex items-center gap-1 text-sm whitespace-nowrap text-slate-600">
      {label}
      <input
        type="text"
        inputMode="decimal"
        aria-label={naam}
        className={`${inputClass.replace('w-full', 'w-16')} px-2 py-1 font-mono`}
        defaultValue={String(v[k]).replace('.', ',')}
        onBlur={(e) => zetVenster(k, e.target.value)}
      />
    </label>
  );
  return (
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-surface p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]" data-grafiek-editor>
      <div className="space-y-2">
        <span className={labelClass}>Grafiek</span>
        {grafiek.functies.map((t, i) => {
          const leesbaar = !t.trim() || functieVan(t) !== null;
          return (
            <div key={i}>
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-mono font-semibold whitespace-nowrap italic" style={{ color: FUNCTIE_KLEUREN[i] }}>
                  {FUNCTIE_NAMEN[i]}(x) =
                </span>
                <input
                  className={`${inputClass} font-mono`}
                  aria-label={`${FUNCTIE_NAMEN[i]}(x)`}
                  placeholder={i === 0 ? 'x^2 - 2x' : undefined}
                  value={t}
                  onChange={(e) => zetFunctie(i, e.target.value)}
                />
                {grafiek.functies.length > 1 && (
                  <button type="button" className="cursor-pointer px-1 text-slate-400 hover:text-red-600" aria-label={`${FUNCTIE_NAMEN[i]} verwijderen`} onClick={() => onChange({ ...grafiek, functies: grafiek.functies.filter((_, j) => j !== i) })}>
                    ✕
                  </button>
                )}
              </div>
              {!leesbaar && <p className="mt-1 text-sm text-amber-700">Dit voorschrift kan ik niet lezen.</p>}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {grafiek.functies.length < 3 && (
            <button type="button" className="cursor-pointer text-sm font-medium text-[var(--accent-tekst)] hover:underline" onClick={() => onChange({ ...grafiek, functies: [...grafiek.functies, ''] })}>
              + functie
            </button>
          )}
          <button type="button" className="cursor-pointer text-sm text-red-600 hover:underline" onClick={() => onChange(undefined)}>
            grafiek verwijderen
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2" key={`${v.xMin}|${v.xMax}|${v.yMin}|${v.yMax}`}>
          <span className="flex items-center gap-2">
            {vensterVeld('xMin', 'x van', 'x van')}
            {vensterVeld('xMax', 'tot', 'x tot')}
          </span>
          <span className="flex items-center gap-2">
            {vensterVeld('yMin', 'y van', 'y van')}
            {vensterVeld('yMax', 'tot', 'y tot')}
          </span>
          {grafiek.venster && (
            <button type="button" className="cursor-pointer text-xs text-slate-500 hover:underline" onClick={() => onChange({ functies: grafiek.functies })}>
              standaard ({STANDAARD_VENSTER.xMin} tot {STANDAARD_VENSTER.xMax})
            </button>
          )}
        </div>
      </div>
      <GrafiekTekening grafiek={grafiek} />
    </div>
  );
}
