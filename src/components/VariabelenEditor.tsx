import type { Variabele } from '../lib/types';
import { VARIABELE_LETTERS } from '../lib/variabelen';
import { Button, inputClass, labelClass } from './ui';

const klein = `${inputClass.replace('w-full', 'w-16')} px-2 py-1 font-mono`;

/** Getal uit een invoerveld (komma of punt); undefined als het leeg of ongeldig is. */
const getal = (t: string): number | undefined => {
  const g = Number(t.replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(g) ? g : undefined;
};

/** Variabelen van een vraag: per letter een bereik (stap 1, tenzij anders), eventueel zonder 0. */
export function VariabelenEditor({ variabelen, onChange }: { variabelen?: Variabele[]; onChange: (v: Variabele[] | undefined) => void }) {
  const lijst = variabelen ?? [];
  const vrij = VARIABELE_LETTERS.filter((l) => !lijst.some((v) => v.naam === l));
  const zet = (i: number, v: Partial<Variabele>) => onChange(lijst.map((x, j) => (j === i ? { ...x, ...v } : x)));
  if (!lijst.length) {
    return (
      <div>
        <Button onClick={() => onChange([{ naam: 'a', van: 2, tot: 9 }])}>🎲 Variabelen</Button>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-surface p-3" data-variabelen>
      <span className={labelClass}>Variabelen</span>
      {lijst.map((v, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <select aria-label="Letter" className={`${klein} w-14`} value={v.naam} onChange={(e) => zet(i, { naam: e.target.value })}>
            {[v.naam, ...vrij].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <span className="flex items-center gap-2 whitespace-nowrap">
            van
            <input aria-label={`${v.naam} van`} inputMode="decimal" className={klein} defaultValue={String(v.van)} onBlur={(e) => getal(e.target.value) !== undefined && zet(i, { van: getal(e.target.value)! })} />
            tot
            <input aria-label={`${v.naam} tot`} inputMode="decimal" className={klein} defaultValue={String(v.tot)} onBlur={(e) => getal(e.target.value) !== undefined && zet(i, { tot: getal(e.target.value)! })} />
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            stap
            <input
              aria-label={`${v.naam} stap`}
              inputMode="decimal"
              className={klein}
              placeholder="1"
              defaultValue={v.stap ? String(v.stap) : ''}
              onBlur={(e) => {
                const s = getal(e.target.value);
                zet(i, { stap: s && s > 0 && s !== 1 ? s : undefined });
              }}
            />
          </span>
          <label className="flex cursor-pointer items-center gap-1 whitespace-nowrap">
            <input type="checkbox" checked={!!v.nietNul} onChange={(e) => zet(i, { nietNul: e.target.checked || undefined })} />
            niet 0
          </label>
          <button type="button" className="cursor-pointer px-1 text-slate-400 hover:text-red-600" aria-label={`${v.naam} verwijderen`} onClick={() => onChange(lijst.length > 1 ? lijst.filter((_, j) => j !== i) : undefined)}>
            ✕
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {vrij.length > 0 && (
          <button type="button" className="cursor-pointer text-sm font-medium text-[var(--accent-tekst)] hover:underline" onClick={() => onChange([...lijst, { naam: vrij[0], van: 2, tot: 9 }])}>
            + variabele
          </button>
        )}
        <span className="text-xs text-slate-500">
          Gebruik <code className="font-mono">{'{{a}}'}</code> of <code className="font-mono">{'{{2a+1}}'}</code> in de vraag, de antwoorden en de grafiek; <code className="font-mono">{'{{+a}}'}</code> schrijft ook het teken.
        </span>
      </div>
    </div>
  );
}
