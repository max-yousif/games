import type { CSSProperties } from 'react';
import { teamSymbool } from '../lib/toegankelijk';

/** Het symbool van een team naast de naam (teams niet enkel aan hun kleur herkennen). */
export function TeamTeken({ team }: { team: number }) {
  return <span aria-hidden>{teamSymbool(team)} </span>;
}

/** Een schijf van vier op een rij: de kleur van het team met het symbool erin. */
export function Schijf({ team, kleur, className = '', style }: { team: number; kleur: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={`@container flex h-full w-full items-center justify-center rounded-full ${className}`} style={{ background: kleur, ...style }} data-schijf={team}>
      <span className="text-[55cqw] leading-none text-white/75" aria-hidden>
        {teamSymbool(team)}
      </span>
    </span>
  );
}
