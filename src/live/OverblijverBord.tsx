import type { Overblijver } from './overblijver';

/** Hartjes: volle voor de levens die over zijn, lege voor de verloren. */
export function Hartjes({ levens, max, klein = false }: { levens: number; max: number; klein?: boolean }) {
  return (
    <span className={`whitespace-nowrap ${klein ? 'text-base' : 'text-xl'}`} aria-label={`${levens} ${levens === 1 ? 'leven' : 'levens'}`} data-levens={levens}>
      {'❤️'.repeat(Math.max(0, levens))}
      <span className="opacity-30">{'🖤'.repeat(Math.max(0, max - levens))}</span>
    </span>
  );
}

/** De levens als lijst naast de antwoorden (na een vraag). */
export function LevensLijst({ rijen, max }: { rijen: readonly Overblijver[]; max: number }) {
  return (
    <div data-levensbord>
      <div className="mb-2 text-xl font-semibold">Levens</div>
      <ol className="space-y-1.5">
        {rijen.slice(0, 12).map((o) => (
          <li key={o.id} className={`flex items-center gap-3 rounded-xl px-4 py-2 text-lg shadow-sm ${o.levens ? 'bg-surface' : 'bg-slate-200 text-slate-400'}`} data-overblijver={o.naam}>
            <span className="flex-1 truncate font-medium">{o.naam}</span>
            {o.levens ? <Hartjes levens={o.levens} max={max} klein /> : '💀'}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Iedereen met de levens: de overblijvers eerst, wie al antwoordde groen, wie uit is grijs. */
export function LevensBord({ rijen, max, beantwoord }: { rijen: readonly Overblijver[]; max: number; beantwoord?: Set<string> }) {
  return (
    <div className="flex w-full flex-wrap justify-center gap-2" data-levensbord>
      {rijen.map((o) => {
        const uit = o.levens === 0;
        const klaar = !uit && beantwoord?.has(o.id);
        return (
          <span
            key={o.id}
            className={`pop inline-flex items-center gap-2 rounded-full px-4 py-2 text-lg font-medium ${uit ? 'bg-slate-200 text-slate-400 line-through' : klaar ? 'bg-emerald-500 text-white' : 'bg-surface text-slate-700 shadow-sm'}`}
            data-overblijver={o.naam}
          >
            {uit ? '💀' : <Hartjes levens={o.levens} max={max} klein />}
            {o.naam}
          </span>
        );
      })}
    </div>
  );
}

/** Na een vraag: wie een leven verloor, wie uitgeschakeld werd, of wie gewonnen heeft. */
export function LevensUitslag({ rijen, nr, gedaan }: { rijen: readonly Overblijver[]; nr: number; gedaan: boolean }) {
  const verloren = rijen.filter((o) => o.verloren && o.levens > 0);
  const uit = rijen.filter((o) => o.uitNa === nr);
  const winnaar = gedaan ? rijen.find((o) => o.levens > 0) : undefined;
  return (
    <div className="space-y-2 text-center text-2xl font-semibold" data-levensuitslag>
      {winnaar && <div className="pop text-4xl">🏆 {winnaar.naam} is de laatste overblijver!</div>}
      {uit.length > 0 && <div className="text-red-700">💀 Uitgeschakeld: {uit.map((o) => o.naam).join(', ')}</div>}
      {verloren.length > 0 && <div className="text-amber-700">💔 Een leven minder: {verloren.map((o) => o.naam).join(', ')}</div>}
      {!winnaar && !uit.length && !verloren.length && <div className="text-emerald-700">Niemand verliest een leven!</div>}
    </div>
  );
}
