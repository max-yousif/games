import type { FC, ReactNode } from 'react';
import { inputClass, labelClass } from '../../components/ui';
import type { Store } from '../../lib/store';
import type { Klas, Leerling, SpelType, Vraag, Vragenset } from '../../lib/types';
import { AANTAL_TEAMS, ESCAPE_MINUTEN, STRAFTIJDEN, TIMERS, WACHTTIJDEN, type Keuzes } from './keuzes';
import type { CluedoKeuze } from './Cluedo';

/** Wat de instellingen van een spel nodig hebben, buiten de keuzes zelf. */
export interface SpelContext {
  set: Vragenset | null;
  /** De gekozen vragensets; de eerste krijgt een nieuwe puzzelfoto, raadsel of Cluedo-thema. */
  bronSets: Vragenset[];
  hoofdSet: Vragenset | null;
  /** De vragen die meedoen. */
  vragen: Vraag[];
  klas: Klas | null;
  store: Store;
  verdeel: (leerlingen?: Leerling[], n?: number) => void;
  puzzelFoto: string | null;
  raadselFouten: string[];
  cluedo: CluedoKeuze;
}

export interface InstellingenProps {
  k: Keuzes;
  zet: <N extends keyof Keuzes>(naam: N, waarde: Keuzes[N]) => void;
  ctx: SpelContext;
}

export interface SpelDef {
  type: SpelType;
  icoon: string;
  naam: string;
  /** Korte tekst bij stap 1. */
  tekst: string;
  /** Speluitleg bij stap 4, standaard ingeklapt. */
  uitleg: string;
  /** Boven de keuzelijsten. */
  Boven?: FC<InstellingenProps>;
  /** Keuzelijsten op de rij bovenaan stap 4. */
  Keuzes?: FC<InstellingenProps>;
  /** Wat eronder komt (enkel bij de live spellen). */
  Extra?: FC<InstellingenProps>;
  /** Onder de teamkeuze, boven de teams. */
  Onder?: FC<InstellingenProps>;
}

/** Een spel zoals in zijn eigen bestand: naam en icoon komen uit het register (lib/spellen.ts). */
export type SpelBron = Omit<SpelDef, 'naam' | 'icoon'>;

/** Een keuzelijst met label (de waarden als tekst; '' voor null). */
export function Keuze({
  label,
  id,
  breedte,
  waarde,
  onChange,
  opties,
}: {
  label: ReactNode;
  id?: string;
  breedte: string;
  waarde: string | number;
  onChange: (w: string) => void;
  opties: (readonly [string | number, ReactNode])[];
}) {
  return (
    <div className={breedte}>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <select id={id} className={inputClass} value={waarde} onChange={(e) => onChange(e.target.value)}>
        {opties.map(([w, tekst]) => (
          <option key={w} value={w}>
            {tekst}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Chip({ aan, onClick, children }: { aan: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aan}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm font-medium transition ${aan ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
    >
      {children}
    </button>
  );
}

/** Twee of drie grote knoppen naast elkaar, waarvan er één aan staat. */
export function KnopKeuze<T extends string | boolean>({ label, waarde, onChange, opties, className = 'mb-4' }: { label: string; waarde: T; onChange: (w: T) => void; opties: readonly (readonly [T, string])[]; className?: string }) {
  return (
    <div className={`${className} flex flex-wrap gap-2`} role="group" aria-label={label}>
      {opties.map(([w, naam]) => (
        <button
          key={naam}
          type="button"
          aria-pressed={waarde === w}
          onClick={() => onChange(w)}
          className={`rounded-xl border-2 px-4 py-2 font-semibold transition ${waarde === w ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
        >
          {naam}
        </button>
      ))}
    </div>
  );
}

export function Timer({ k, zet }: InstellingenProps) {
  return (
    <Keuze
      label="Timer per vraag"
      breedte="w-44"
      waarde={k.timer ?? ''}
      onChange={(w) => zet('timer', w ? Number(w) : null)}
      opties={TIMERS.map((t) => [t ?? '', t ? `${t} seconden` : 'geen timer'] as const)}
    />
  );
}

export function AantalTeams({ k, zet, ctx }: InstellingenProps) {
  return (
    <Keuze
      label="Aantal teams"
      breedte="w-36"
      waarde={k.aantal}
      onChange={(w) => {
        zet('aantal', Number(w));
        ctx.verdeel(ctx.klas?.leerlingen, Number(w));
      }}
      opties={AANTAL_TEAMS.map((n) => [n, n] as const)}
    />
  );
}

/** Alleen of in teams van 2 of 3 (escape room, whodunit, Murder Mystery). */
export function TeamGrootte({ k, zet }: InstellingenProps) {
  return (
    <Keuze
      label="Spelen"
      id="teamgrootte"
      breedte="w-40"
      waarde={k.teamGrootte}
      onChange={(w) => zet('teamGrootte', Number(w))}
      opties={[
        [0, 'alleen'],
        [2, '👥 in teams van 2'],
        [3, '👥 in teams van 3'],
      ]}
    />
  );
}

export function TotaleTijd({ k, zet }: InstellingenProps) {
  return (
    <Keuze
      label="Totale tijd"
      breedte="w-40"
      waarde={k.escapeMinuten ?? ''}
      onChange={(w) => zet('escapeMinuten', w ? Number(w) : null)}
      opties={ESCAPE_MINUTEN.map((m) => [m ?? '', m ? `${m} minuten` : 'geen limiet'] as const)}
    />
  );
}

export function Wachttijd({ k, zet, label = 'Wachten na fout antwoord' }: InstellingenProps & { label?: string }) {
  return (
    <Keuze
      label={label}
      breedte="w-48"
      waarde={k.wachttijd}
      onChange={(w) => zet('wachttijd', Number(w))}
      opties={WACHTTIJDEN.map((w) => [w, w ? `${w} seconden` : 'niet wachten'] as const)}
    />
  );
}

export function Straftijd({ k, zet, label }: InstellingenProps & { label: string }) {
  return (
    <Keuze
      label={label}
      id="straftijd"
      breedte="w-52"
      waarde={k.strafTijd}
      onChange={(w) => zet('strafTijd', Number(w))}
      opties={STRAFTIJDEN.map((w) => [w, w < 60 ? `${w} seconden` : `${w / 60} minu${w === 60 ? 'ut' : 'ten'}`] as const)}
    />
  );
}
