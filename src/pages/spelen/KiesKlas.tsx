import { Section } from '../../components/ui';
import type { Klas } from '../../lib/types';
import { klasJaar } from '../KlassenPage';

/** Stap 2: welke klas? ('' = zonder klas) */
export function KiesKlas({ klassen, klasId, onKies }: { klassen: Klas[]; klasId: string | null; onKies: (id: string) => void }) {
  return (
    <Section step={2} title="Welke klas?">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[...klassen]
          .sort((a, b) => (klasJaar(a) ?? 99) - (klasJaar(b) ?? 99) || a.naam.localeCompare(b.naam, 'nl', { numeric: true }))
          .map((k) => (
            <button
              key={k.id}
              type="button"
              data-klas
              aria-label={`Klas ${k.naam}`}
              onClick={() => onKies(k.id)}
              className={`rounded-xl border-2 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${klasId === k.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
            >
              <div className="text-2xl font-bold">{k.naam}</div>
              <div className="text-sm text-slate-500">
                {k.leerlingen.length} leerlingen{klasJaar(k) ? ` · ${klasJaar(k)}e jaar` : ''}{k.uren ? ` · ${k.uren} u` : ''}
              </div>
            </button>
          ))}
      </div>
      <button
        type="button"
        aria-label="Zonder klas"
        onClick={() => onKies('')}
        className={`mt-3 text-sm underline-offset-2 hover:underline ${klasId === '' ? 'font-semibold text-[var(--accent-tekst)]' : 'text-slate-500'}`}
      >
        of zonder klas spelen
      </button>
    </Section>
  );
}
