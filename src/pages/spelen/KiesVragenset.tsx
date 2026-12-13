import { useState } from 'react';
import { Button, inputClass, Notice, Section } from '../../components/ui';
import { metOpgaven, opgaveVragen, trekOplossing } from '../../live/cluedo';
import { speelbareVragen, vakkenVan, vragenVoorSpel } from '../../lib/questions';
import { href } from '../../lib/route';
import type { SpelType, Vak, Vragenset } from '../../lib/types';
import { jarenVanSet, urenVanSet, VAK_LABELS } from '../SetsPage';

const VAK_ICONEN: Partial<Record<string, string>> = { wiskunde: '📐', python: '🐍', ict: '💻', andere: '📚' };
const VAK_SLEUTEL = 'games.v1.spelvak';
const UREN_SLEUTEL = 'games.v1.speluren';

function lees(sleutel: string): string | null {
  try {
    return localStorage.getItem(sleutel);
  } catch {
    return null;
  }
}
function bewaar(sleutel: string, waarde: string) {
  try {
    localStorage.setItem(sleutel, waarde);
  } catch {
    // niet onthouden
  }
}

/** Zoeken en filteren op jaar, uren en vak (vak en uren onthouden in deze browser). */
export function useSetFilters() {
  const [zoek, setZoek] = useState('');
  const [jaar, setJaar] = useState(0);
  // '' = alle vakken.
  const [vak, setVakState] = useState<Vak | ''>(() => (lees(VAK_SLEUTEL) as Vak | null) ?? '');
  // Uren per week (0 = alle).
  const [uren, setUrenState] = useState(() => Number(lees(UREN_SLEUTEL) ?? 0) || 0);
  const setUren = (u: number) => {
    setUrenState(u);
    bewaar(UREN_SLEUTEL, String(u));
  };
  const setVak = (v: Vak | '') => {
    setVakState(v);
    bewaar(VAK_SLEUTEL, v);
  };
  return { zoek, setZoek, jaar, setJaar, vak, setVak, uren, setUren };
}
export type SetFilters = ReturnType<typeof useSetFilters>;

/** Stap 3: welke vragenset? Eén set kiezen, of meerdere samen spelen. */
export function KiesVragenset({
  filters,
  alleSets,
  vanWie,
  set,
  gekozenSets,
  spel,
  onKies,
  onWissel,
  onVerder,
}: {
  filters: SetFilters;
  alleSets: Vragenset[];
  /** Gedeeld door een collega: van wie. */
  vanWie: Map<string, string>;
  /** De gekozen set(s) samen. */
  set: Vragenset | null;
  gekozenSets: string[];
  spel: SpelType | null;
  onKies: (id: string) => void;
  onWissel: (id: string) => void;
  onVerder: () => void;
}) {
  const { zoek, setZoek, jaar, setJaar, vak, setVak, uren, setUren } = filters;
  // De vakken waarvoor er vragensets zijn (enkel dan een filter op vak).
  const vakkenInSets = (Object.keys(VAK_LABELS) as Vak[]).filter((v) => alleSets.some((s) => vakkenVan(s).includes(v)));
  // Een onthouden vak zonder vragensets (of maar één vak: dan geen knoppen) filtert niet.
  const vakFilter = vak && vakkenInSets.length > 1 && vakkenInSets.includes(vak) ? vak : '';
  const urenInSets = [...new Set(alleSets.flatMap((s) => urenVanSet(s)))].sort((a, b) => a - b);
  const urenFilter = urenInSets.length > 1 && urenInSets.includes(uren) ? uren : 0;
  // Zoeken op titel, leerjaar of vak; recent gewijzigde eerst.
  const zoekterm = zoek.trim().toLowerCase();
  const sets = [...alleSets]
    // Sets zonder jaar passen bij elke klas.
    .filter((s) => !jaar || jarenVanSet(s).length === 0 || jarenVanSet(s).includes(jaar))
    .filter((s) => !vakFilter || vakkenVan(s).includes(vakFilter))
    // Sets zonder uren passen bij elk aantal uren (zoals sets zonder jaar).
    .filter((s) => !urenFilter || urenVanSet(s).length === 0 || urenVanSet(s).includes(urenFilter))
    .filter((s) => !zoekterm || `${s.titel} ${s.leerjaar} ${vakkenVan(s).map((v) => VAK_LABELS[v]).join(' ')} ${s.beschrijving}`.toLowerCase().includes(zoekterm))
    .sort((a, b) => b.gewijzigd.localeCompare(a.gewijzigd));
  const filterKnop = (aan: boolean) => `rounded-full border px-3 py-1 text-sm font-medium ${aan ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`;

  return (
    <Section step={3} title="Welke vragenset?">
      {set && gekozenSets.length > 1 && (
        <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-3">
          <span className="font-semibold text-[var(--accent-tekst)]">
            {set.titel} · {vragenVoorSpel(spel, speelbareVragen(set)).length} {spel === 'codewedstrijd' ? 'opdrachten' : 'vragen'}
          </span>
          <Button variant="primary" className="ml-auto" onClick={onVerder}>
            Verder →
          </Button>
        </div>
      )}
      <input
        type="search"
        className={`${inputClass} mb-4 max-w-md`}
        placeholder="🔍 Zoek op titel, leerjaar of vak…"
        value={zoek}
        onChange={(e) => setZoek(e.target.value)}
        aria-label="Zoek een vragenset"
      />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Leerjaar">
        {[0, 3, 4, 5, 6].map((j) => (
          <button key={j} type="button" aria-pressed={jaar === j} onClick={() => setJaar(j)} className={filterKnop(jaar === j)}>
            {j ? `${j}e jaar` : 'Alle jaren'}
          </button>
        ))}
      </div>
      {urenInSets.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Uren">
          {[0, ...urenInSets].map((u) => (
            <button key={u} type="button" aria-pressed={urenFilter === u} onClick={() => setUren(u)} className={filterKnop(urenFilter === u)}>
              {u ? `${u} u` : 'Alle uren'}
            </button>
          ))}
        </div>
      )}
      {vakkenInSets.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Vak">
          {(['', ...vakkenInSets] as (Vak | '')[]).map((v) => (
            <button key={v || 'alle'} type="button" aria-pressed={vakFilter === v} onClick={() => setVak(v)} className={filterKnop(vakFilter === v)}>
              {v ? `${VAK_ICONEN[v]} ${VAK_LABELS[v]}` : 'Alle vakken'}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sets.map((s) => {
          const n = vragenVoorSpel(spel, speelbareVragen(s)).length;
          // Cluedo met opgaven per kaart heeft geen gewone vragen nodig.
          const opgaven = spel === 'cluedo' && s.cluedo && metOpgaven(s.cluedo) ? opgaveVragen(s.cluedo, trekOplossing(s.cluedo, () => 0), s.vragen).length : 0;
          const gekozen = gekozenSets.includes(s.id);
          const kiesbaar = n > 0 || opgaven > 0;
          return (
            <div key={s.id} className="relative">
              <button
                type="button"
                aria-label={`${s.titel}${s.leerjaar ? ` (${s.leerjaar})` : ''}`}
                disabled={!kiesbaar}
                onClick={() => (gekozenSets.length > 1 ? onWissel(s.id) : onKies(s.id))}
                className={`flex h-full w-full flex-col overflow-hidden rounded-xl border-2 text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-50 ${gekozen ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
              >
                {s.cover ? (
                  <img src={s.cover} alt="" className="hidden aspect-[16/6] w-full object-cover sm:block" />
                ) : (
                  <div className="hidden aspect-[16/6] w-full items-center justify-center bg-slate-100 text-4xl sm:flex" aria-hidden>
                    {VAK_ICONEN[s.vak] ?? '📚'}
                  </div>
                )}
                <div className="p-3 pr-20 sm:pr-3">
                  <div className="font-semibold">{s.titel}</div>
                  <div className="mt-1 text-sm text-slate-500">
                    {[s.leerjaar, vakkenVan(s).map((v) => VAK_LABELS[v]).join(', '), opgaven ? `${opgaven} opgaven` : `${n} vragen`].filter(Boolean).join(' · ')}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">{vanWie.has(s.id) ? `👤 van ${vanWie.get(s.id)}` : s.statistiek?.gespeeld ? `al ${s.statistiek.gespeeld}× gespeeld` : 'nog niet gespeeld'}</div>
                </div>
              </button>
              {kiesbaar && (
                <label className="absolute top-2 right-2 flex cursor-pointer items-center gap-1.5 rounded-lg bg-surface/90 px-2 py-1 text-xs font-medium shadow-sm" title="Samen met andere vragensets spelen">
                  <input type="checkbox" className="h-4 w-4 cursor-pointer accent-[var(--accent)]" checked={gekozen} onChange={() => onWissel(s.id)} aria-label={`${s.titel} samen spelen`} />
                  samen
                </label>
              )}
            </div>
          );
        })}
        {alleSets.length === 0 ? (
          <Notice>
            Maak eerst een <a className="underline" href={href({ pagina: 'sets' })}>vragenset</a>.
          </Notice>
        ) : (
          sets.length === 0 && <p className="text-slate-500">{zoek ? `Geen vragenset gevonden voor “${zoek}”.` : 'Geen vragenset met deze filters.'}</p>
        )}
      </div>
    </Section>
  );
}
