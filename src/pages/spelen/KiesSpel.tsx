import { Section } from '../../components/ui';
import type { SpelType } from '../../lib/types';
import { LIVE_SPELLEN } from './keuzes';
import { BORD_SPELLEN, RAADSEL_SPELLEN, SPELLEN } from './index';

/** Stap 1: welk spel? */
export function KiesSpel({ spel, recent = [], onKies }: { spel: SpelType | null; recent?: SpelType[]; onKies: (type: SpelType) => void }) {
  return (
    <Section step={1} title="Welk spel?">
      {[
        ...(recent.length ? [{ titel: 'Laatst gespeeld', types: recent }] : []),
        { titel: 'Oefenen en herhalen', types: [...BORD_SPELLEN, ...LIVE_SPELLEN.filter((t) => !RAADSEL_SPELLEN.includes(t))] },
        { titel: 'Breinbrekers', types: RAADSEL_SPELLEN },
      ].map((groep) => (
        <div key={groep.titel} className="mb-5 last:mb-0" data-groep={groep.titel}>
          <h3 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">{groep.titel}</h3>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
            {(groep.titel === 'Laatst gespeeld' ? groep.types.flatMap((t) => SPELLEN.filter((s) => s.type === t)) : SPELLEN.filter((s) => groep.types.includes(s.type))).map((s) => (
              <button
                key={s.type}
                type="button"
                aria-label={groep.titel === 'Laatst gespeeld' ? `${s.naam} (laatst gespeeld)` : s.naam}
                onClick={() => onKies(s.type)}
                className={`rounded-xl border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${spel === s.type ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
              >
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="text-2xl sm:text-3xl">{s.icoon}</span>
                  <span className="leading-tight font-semibold sm:text-lg">{s.naam}</span>
                </div>
                <div className="mt-1 text-xs text-slate-600 sm:text-sm">{s.tekst}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </Section>
  );
}
