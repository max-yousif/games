/** De leerjaren waarin les gegeven wordt. */
export const LEERJAREN = [3, 4, 5, 6];

/** Lesuren per week die een vragenset kan hebben. */
export const UREN = [2, 3, 4, 5, 6, 8];

/** Eén of meer aantallen lesuren per week aanduiden (of geen). */
export function UrenKeuze({ uren, onChange }: { uren: number[]; onChange: (u: number[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Uren per week">
      {UREN.map((u) => {
        const aan = uren.includes(u);
        return (
          <button
            key={u}
            type="button"
            aria-pressed={aan}
            onClick={() => onChange(aan ? uren.filter((x) => x !== u) : [...uren, u].sort((a, b) => a - b))}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${aan ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
          >
            {u} u
          </button>
        );
      })}
    </div>
  );
}

/** Eén of meer leerjaren aanduiden (of geen). */
export function JaarKeuze({ jaren, onChange }: { jaren: number[]; onChange: (j: number[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Leerjaren">
      {LEERJAREN.map((j) => {
        const aan = jaren.includes(j);
        return (
          <button
            key={j}
            type="button"
            aria-pressed={aan}
            onClick={() => onChange(aan ? jaren.filter((x) => x !== j) : [...jaren, j].sort((a, b) => a - b))}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${aan ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
          >
            {j}e
          </button>
        );
      })}
    </div>
  );
}
