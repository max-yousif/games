import type { CSSProperties } from 'react';
import { korteNamenVan } from '../lib/session';
import { TeamTeken } from './Schijf';
import type { Sessie } from '../lib/types';

export function Scorebord({ sessie, scores, actief, eenheid = 'punten' }: { sessie: Sessie; scores: number[]; actief: number | null; eenheid?: string }) {
  const kort = korteNamenVan(sessie);
  return (
    // Op een gsm hoogstens 2 teams naast elkaar.
    <div className="grid grid-cols-2 gap-2 sm:[grid-template-columns:var(--kolommen)] sm:gap-3" style={{ '--kolommen': `repeat(${sessie.teams.length}, minmax(0, 1fr))` } as CSSProperties}>
      {sessie.teams.map((t, i) => (
        <div
          key={i}
          className={`min-w-0 rounded-2xl border-4 bg-surface px-3 py-2 transition sm:px-4 sm:py-3 ${i === actief ? 'scale-[1.02] shadow-lg' : 'opacity-80'}`}
          style={{ borderColor: i === actief ? t.kleur : 'transparent' }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="max-w-full truncate text-base font-bold sm:text-xl" style={{ color: t.kleur }}>
              {i === actief && '▶ '}
              <TeamTeken team={i} />
              {t.naam}
            </span>
            <span className="font-mono text-2xl font-bold sm:text-3xl">
              {scores[i]}
              <span className="ml-1 hidden text-sm font-normal text-slate-500 sm:inline">{eenheid}</span>
            </span>
          </div>
          {t.leerlingen.length > 0 && <div className="mt-1 truncate text-sm text-slate-500">{t.leerlingen.map((l) => kort.get(l.id)).join(', ')}</div>}
        </div>
      ))}
    </div>
  );
}
