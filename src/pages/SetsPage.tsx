import { useEffect, useState } from 'react';
import { LEERJAREN } from '../components/JaarKeuze';
import { Button, inputClass, Modal, Notice, PageHeader } from '../components/ui';
import { bestandsnaam, downloadJson, setBestand } from '../lib/backup';
import { dupliceerSet, nieuweSet, speelbareVragen, vakkenVan, voegSamen } from '../lib/questions';
import { ga, href } from '../lib/route';
import type { Store } from '../lib/store';
import type { Vak, Vragenset } from '../lib/types';
import { bevestig } from '../lib/bevestig';

export const VAK_LABELS: Record<Vak, string> = { wiskunde: 'Wiskunde', python: 'Python', ict: 'ICT', andere: 'Andere' };

const WOORDEN: Record<string, number> = { eerste: 1, tweede: 2, derde: 3, vierde: 4, vijfde: 5, zesde: 6 };

/** De leerjaren in een vrije tekst: "3e jaar (5 u)" = [3], "5e–6e jaar" = [5, 6], "derdes" = [3]. */
export function jarenVan(leerjaar: string): number[] {
  const t = leerjaar.toLowerCase();
  const jaren = new Set<number>();
  for (const m of t.matchAll(/\b([1-6])\s*(?:e|de|ste)\b/g)) jaren.add(Number(m[1]));
  for (const [woord, n] of Object.entries(WOORDEN)) if (new RegExp(`\\b${woord}s?\\b`).test(t)) jaren.add(n);
  return [...jaren].sort();
}

/** De leerjaren van een vragenset: aangeduid, of (oudere sets) uit de tekst. */
export const jarenVanSet = (s: Pick<Vragenset, 'jaren' | 'leerjaar'>): number[] => s.jaren ?? jarenVan(s.leerjaar);

/** De lesuren per week in een vrije tekst: "3e jaar (5 u)" = [5], "6 uur" = [6], "3/5 u" = [3, 5]. */
export function urenVan(leerjaar: string): number[] {
  const uren = new Set<number>();
  for (const m of leerjaar.toLowerCase().matchAll(/\b(\d(?:\s*\/\s*\d)*)\s*(?:u|uur)\b/g)) for (const d of m[1].split('/')) uren.add(Number(d.trim()));
  return [...uren].filter((u) => u >= 1 && u <= 9).sort((a, b) => a - b);
}

/** De lesuren per week van een vragenset: aangeduid, of (oudere sets) uit de tekst. */
export const urenVanSet = (s: Pick<Vragenset, 'uren' | 'leerjaar'>): number[] => s.uren ?? urenVan(s.leerjaar);

/** De tekst onder een vragenset: jaren en uren, bv. "3e jaar (5 u)" of "5e–6e jaar (6 u)". */
export const leerjaarTekst = (jaren: readonly number[], uren: readonly number[]) => [jaarTekst(jaren), uren.length ? `(${uren.join('/')} u)` : ''].filter(Boolean).join(' ');

/** Tekst bij de aangeduide jaren: "3e jaar", "5e–6e jaar", "3e, 5e jaar". */
export function jaarTekst(jaren: readonly number[]): string {
  const j = [...jaren].sort((a, b) => a - b);
  if (j.length === 0) return '';
  const opeenvolgend = j.every((x, i) => i === 0 || x === j[i - 1] + 1);
  return j.length > 1 && opeenvolgend ? `${j[0]}e–${j.at(-1)}e jaar` : `${j.map((x) => `${x}e`).join(', ')} jaar`;
}

type Sortering = 'gewijzigd' | 'titel' | 'gespeeld';
const FILTER_SLEUTEL = 'games.v1.setfilter';

type Bron = '' | 'eigen' | 'gedeeld';

function leesFilter(): { jaar: number | 0 | -1; vak: Vak | ''; uren: number; sortering: Sortering; bron: Bron } {
  try {
    return { jaar: 0, vak: '', uren: 0, sortering: 'gewijzigd', bron: '', ...JSON.parse(localStorage.getItem(FILTER_SLEUTEL) ?? '{}') };
  } catch {
    return { jaar: 0, vak: '', uren: 0, sortering: 'gewijzigd', bron: '' };
  }
}

export const VAK_ICONEN: Record<Vak, string> = { wiskunde: '📐', python: '🐍', ict: '💻', andere: '📚' };

export function SetsPage({ store }: { store: Store }) {
  // Filter en sortering (onthouden in deze browser). jaar: 0 = alle, -1 = zonder jaar.
  const [filter, setFilter] = useState(leesFilter);
  const [zoek, setZoek] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Eén menu (⋯) tegelijk open; klikken ernaast of Esc sluit het.
  const [menu, setMenu] = useState<string | null>(null);
  // Samenvoegen: de set die opgaat in een andere (die je daarna kiest).
  const [samen, setSamen] = useState<Vragenset | null>(null);
  const [samenZoek, setSamenZoek] = useState('');
  useEffect(() => {
    if (!menu) return;
    const klik = (e: MouseEvent) => !(e.target as HTMLElement).closest('[data-setmenu]') && setMenu(null);
    const toets = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    document.addEventListener('click', klik);
    document.addEventListener('keydown', toets);
    return () => {
      document.removeEventListener('click', klik);
      document.removeEventListener('keydown', toets);
    };
  }, [menu]);
  useEffect(() => {
    try {
      localStorage.setItem(FILTER_SLEUTEL, JSON.stringify(filter));
    } catch {
      // niet onthouden
    }
  }, [filter]);
  const zet = (f: Partial<typeof filter>) => setFilter((x) => ({ ...x, ...f }));
  const zoekterm = zoek.trim().toLowerCase();
  // Eigen sets en die van collega's die met jou delen (die kan je enkel spelen).
  const vanWie = new Map(store.gedeeld.map((g) => [g.set.id, g.van]));
  const bron: Bron = vanWie.size ? filter.bron : '';
  const alle = [...store.sets, ...store.gedeeld.map((g) => g.set)];
  const jarenPerSet = new Map(alle.map((s) => [s.id, jarenVanSet(s)]));
  // Uren per week: enkel een filter als er sets met verschillende uren zijn.
  const urenOpties = [...new Set(alle.flatMap((s) => urenVanSet(s)))].sort((a, b) => a - b);
  const urenFilter = urenOpties.length > 1 && urenOpties.includes(filter.uren) ? filter.uren : 0;
  const telUren = (u: number) => alle.filter((s) => urenVanSet(s).includes(u)).length;
  const sets = alle
    .filter((s) => {
      if (bron && (bron === 'gedeeld') !== vanWie.has(s.id)) return false;
      const jaren = jarenPerSet.get(s.id)!;
      if (filter.jaar === -1 ? jaren.length > 0 : filter.jaar !== 0 && !jaren.includes(filter.jaar)) return false;
      if (filter.vak && !vakkenVan(s).includes(filter.vak)) return false;
      if (urenFilter && !urenVanSet(s).includes(urenFilter)) return false;
      if (!zoekterm) return true;
      const categorieen = s.vragen.map((v) => v.categorie).join(' ');
      return `${s.titel} ${s.beschrijving} ${s.leerjaar} ${vakkenVan(s).map((v) => VAK_LABELS[v]).join(' ')} ${categorieen}`.toLowerCase().includes(zoekterm);
    })
    .sort((a, b) =>
      filter.sortering === 'titel'
        ? a.titel.localeCompare(b.titel, 'nl', { numeric: true })
        : filter.sortering === 'gespeeld'
          ? (b.statistiek?.gespeeld ?? 0) - (a.statistiek?.gespeeld ?? 0) || b.gewijzigd.localeCompare(a.gewijzigd)
          : b.gewijzigd.localeCompare(a.gewijzigd),
    );
  const telJaar = (j: number) => alle.filter((s) => (j === -1 ? jarenPerSet.get(s.id)!.length === 0 : jarenPerSet.get(s.id)!.includes(j))).length;
  const vakken = (Object.keys(VAK_LABELS) as Vak[]).filter((v) => alle.some((s) => vakkenVan(s).includes(v)));
  const actieveFilters = (filter.jaar !== 0 ? 1 : 0) + (filter.vak ? 1 : 0) + (urenFilter ? 1 : 0) + (filter.bron ? 1 : 0);

  function nieuw() {
    const s = nieuweSet();
    store.setSets((all) => [...all, s]);
    ga({ pagina: 'set', id: s.id });
  }

  async function verwijder(s: Vragenset) {
    if (await bevestig(`Vragenset "${s.titel}" verwijderen? Gespeelde resultaten blijven bewaard.`, { ja: 'Verwijderen', gevaarlijk: true })) {
      store.setSets((all) => all.filter((x) => x.id !== s.id));
    }
  }

  async function samenvoegen(van: Vragenset, naar: Vragenset) {
    const n = van.vragen.length;
    if (!(await bevestig(`De ${n} ${n === 1 ? 'vraag' : 'vragen'} van "${van.titel}" gaan naar "${naar.titel}". "${van.titel}" verdwijnt daarna.`, { ja: 'Samenvoegen' }))) return;
    const jaren = [...new Set([...jarenVanSet(naar), ...jarenVanSet(van)])].sort((a, b) => a - b);
    store.setSets((all) => {
      const bron = all.find((x) => x.id === van.id);
      if (!bron) return all;
      return all.filter((x) => x.id !== van.id).map((x) => (x.id === naar.id ? { ...voegSamen(bron, x), ...(jaren.length ? { jaren } : {}) } : x));
    });
    setSamen(null);
  }

  const chip = (actief: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium transition ${actief ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`;

  return (
    <div>
      <PageHeader title="Vragensets">
        <Button variant="primary" onClick={nieuw}>
          + Nieuwe vragenset
        </Button>
        <a href={href({ pagina: 'importeren' })} className="rounded-lg border border-slate-300 bg-surface px-4 py-2 text-sm font-medium hover:bg-slate-50">
          📥 Vragen importeren
        </a>
      </PageHeader>

      {/* Filters */}
      <div className="mb-4 rounded-2xl border border-slate-200 bg-surface/95 p-3 shadow-sm backdrop-blur sm:sticky sm:top-0 sm:z-10 sm:-mx-2">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            className={`${inputClass} min-w-0 flex-1 sm:max-w-xs sm:flex-none`}
            placeholder="🔍 Zoek op titel, onderwerp…"
            value={zoek}
            onChange={(e) => setZoek(e.target.value)}
            aria-label="Zoek een vragenset"
          />
          {/* Op de gsm: de filters achter een knop (anders nemen ze het halve scherm in). */}
          <button
            type="button"
            className={`shrink-0 rounded-lg border px-3 py-2 text-sm font-medium sm:hidden ${actieveFilters ? 'border-[var(--accent)] text-[var(--accent-tekst)]' : 'border-slate-300 text-slate-700'}`}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            Filter{actieveFilters ? ` (${actieveFilters})` : ''} {filtersOpen ? '▴' : '▾'}
          </button>
          <label className={`${filtersOpen ? 'flex' : 'hidden'} ml-auto items-center gap-2 text-sm text-slate-600 sm:flex`}>
            Sorteren
            <select className={`${inputClass} w-auto`} value={filter.sortering} onChange={(e) => zet({ sortering: e.target.value as Sortering })}>
              <option value="gewijzigd">laatst gewijzigd</option>
              <option value="titel">titel (A–Z)</option>
              <option value="gespeeld">meest gespeeld</option>
            </select>
          </label>
        </div>
        <div className={`${filtersOpen ? 'mt-3 space-y-3' : 'hidden'} sm:mt-3 sm:block sm:space-y-3`}>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Leerjaar">
          <span className="w-14 text-sm font-semibold text-slate-500">Jaar</span>
          <button type="button" className={chip(filter.jaar === 0)} aria-pressed={filter.jaar === 0} onClick={() => zet({ jaar: 0 })}>
            Alle ({alle.length})
          </button>
          {LEERJAREN.map((j) => (
            <button key={j} type="button" className={chip(filter.jaar === j)} aria-pressed={filter.jaar === j} onClick={() => zet({ jaar: j })}>
              {j}e jaar ({telJaar(j)})
            </button>
          ))}
          {telJaar(-1) > 0 && (
            <button type="button" className={chip(filter.jaar === -1)} aria-pressed={filter.jaar === -1} onClick={() => zet({ jaar: -1 })}>
              Zonder jaar ({telJaar(-1)})
            </button>
          )}
        </div>
        {urenOpties.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Uren">
            <span className="w-14 text-sm font-semibold text-slate-500">Uren</span>
            <button type="button" className={chip(urenFilter === 0)} aria-pressed={urenFilter === 0} onClick={() => zet({ uren: 0 })}>
              Alle uren
            </button>
            {urenOpties.map((u) => (
              <button key={u} type="button" className={chip(urenFilter === u)} aria-pressed={urenFilter === u} onClick={() => zet({ uren: u })}>
                {u} u ({telUren(u)})
              </button>
            ))}
          </div>
        )}
        {vanWie.size > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Van">
            <span className="w-14 text-sm font-semibold text-slate-500">Van</span>
            <button type="button" className={chip(bron === '')} aria-pressed={bron === ''} onClick={() => zet({ bron: '' })}>
              Iedereen
            </button>
            <button type="button" className={chip(bron === 'eigen')} aria-pressed={bron === 'eigen'} onClick={() => zet({ bron: 'eigen' })}>
              Eigen ({store.sets.length})
            </button>
            {[...new Set(vanWie.values())].map((naam) => (
              <button key={naam} type="button" className={chip(bron === 'gedeeld')} aria-pressed={bron === 'gedeeld'} onClick={() => zet({ bron: 'gedeeld' })}>
                👤 {naam} ({store.gedeeld.length})
              </button>
            ))}
          </div>
        )}
        {vakken.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Vak">
            <span className="w-14 text-sm font-semibold text-slate-500">Vak</span>
            <button type="button" className={chip(filter.vak === '')} aria-pressed={filter.vak === ''} onClick={() => zet({ vak: '' })}>
              Alle vakken
            </button>
            {vakken.map((v) => (
              <button key={v} type="button" className={chip(filter.vak === v)} aria-pressed={filter.vak === v} onClick={() => zet({ vak: v })}>
                {VAK_ICONEN[v]} {VAK_LABELS[v]}
              </button>
            ))}
          </div>
        )}
        </div>
      </div>

      <p className="mb-2 text-sm text-slate-500">
        {sets.length} {sets.length === 1 ? 'vragenset' : 'vragensets'}
      </p>

      <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-surface shadow-sm">
        {sets.map((s) => {
          const categorieen = [...new Set(s.vragen.map((v) => v.categorie.trim()).filter(Boolean))];
          const klaar = speelbareVragen(s).length;
          const jaren = jarenPerSet.get(s.id)!;
          const van = vanWie.get(s.id);
          return (
            <li key={s.id} data-set className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:gap-4">
              <a href={href(van ? { pagina: 'spelen', setId: s.id } : { pagina: 'set', id: s.id })} className="hidden shrink-0 sm:block" tabIndex={-1} aria-hidden>
                {s.cover ? (
                  <img src={s.cover} alt="" className="aspect-video w-28 rounded-lg object-cover" />
                ) : (
                  <div className="flex aspect-video w-28 items-center justify-center rounded-lg bg-slate-100 text-3xl">{VAK_ICONEN[s.vak]}</div>
                )}
              </a>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {van ? (
                    <span className="font-semibold">{s.titel}</span>
                  ) : (
                    <a href={href({ pagina: 'set', id: s.id })} className="font-semibold hover:underline">
                      {s.titel}
                    </a>
                  )}
                  {van && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">👤 van {van}</span>}
                  {jaren.map((j) => (
                    <span key={j} className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                      {j}e jaar
                    </span>
                  ))}
                  {vakkenVan(s).map((v) => (
                    <span key={v} className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-tekst)]">
                      {VAK_LABELS[v]}
                    </span>
                  ))}
                  {s.voorbeeld && !van && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">voorbeeld</span>}
                </div>
                <div className="mt-0.5 truncate text-sm text-slate-600" title={s.beschrijving || s.leerjaar}>
                  {[s.leerjaar, s.beschrijving].filter(Boolean).join(' · ') || '\u00a0'}
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-500" title={categorieen.join(', ')}>
                  {s.vragen.length} vragen{klaar < s.vragen.length && ` (${s.vragen.length - klaar} onvolledig)`}
                  {categorieen.length > 0 && ` · ${categorieen.join(', ')}`}
                </div>
              </div>
              <div className="hidden w-40 shrink-0 text-sm text-slate-500 sm:block">
                {van
                  ? ''
                  : s.statistiek?.gespeeld
                  ? `▶ ${s.statistiek.gespeeld}× gespeeld · ${s.statistiek.spelers} ${s.statistiek.spelers === 1 ? 'speler' : 'spelers'}`
                  : '▶ nog niet gespeeld'}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a href={href({ pagina: 'spelen', setId: s.id })} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:brightness-110">
                  Spelen
                </a>
                {!van && (
                <>
                <a href={href({ pagina: 'set', id: s.id })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
                  Bewerken
                </a>
                <div className="relative" data-setmenu>
                  <button
                    type="button"
                    className={`rounded-lg px-3 py-2 text-lg leading-none text-slate-500 hover:bg-slate-100 ${menu === s.id ? 'bg-slate-100' : ''}`}
                    aria-label={`Meer voor ${s.titel}`}
                    aria-expanded={menu === s.id}
                    onClick={() => setMenu(menu === s.id ? null : s.id)}
                  >
                    ⋯
                  </button>
                  {menu === s.id && (
                  <div onClick={() => setMenu(null)} className="uitklap absolute top-1/2 right-full z-20 mr-1 flex -translate-y-1/2 gap-1 rounded-xl border border-slate-200 bg-surface p-1 whitespace-nowrap shadow-lg">
                    <button type="button" className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100" onClick={() => store.setSets((all) => [...all, dupliceerSet(s)])}>
                      Dupliceren
                    </button>
                    {store.sets.length > 1 && (
                      <button
                        type="button"
                        className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100"
                        onClick={() => {
                          setSamenZoek('');
                          setSamen(s);
                        }}
                      >
                        Voeg samen
                      </button>
                    )}
                    <button type="button" className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100" onClick={() => downloadJson(bestandsnaam(s.titel, 'json'), setBestand(s))}>
                      Als bestand
                    </button>
                    <button type="button" className="rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50" aria-label={`${s.titel} verwijderen`} onClick={() => verwijder(s)}>
                      🗑 Verwijderen
                    </button>
                  </div>
                  )}
                </div>
                </>
                )}
              </div>
            </li>
          );
        })}
        {sets.length === 0 && alle.length > 0 && <li className="p-6 text-center text-slate-500">Geen vragensets met deze filter.</li>}
      </ul>

      {alle.length === 0 && <Notice>Nog geen vragensets. Maak een nieuwe set of importeer vragen.</Notice>}

      {samen && (
        <Modal title={`"${samen.titel}" samenvoegen met…`} onClose={() => setSamen(null)}>
          <input
            type="search"
            autoFocus
            className={inputClass}
            placeholder="🔍 Zoek een vragenset"
            value={samenZoek}
            onChange={(e) => setSamenZoek(e.target.value)}
            aria-label="Zoek de vragenset om mee samen te voegen"
          />
          <ul className="mt-3 max-h-96 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200" data-samen-lijst>
            {store.sets
              .filter((x) => x.id !== samen.id && `${x.titel} ${x.leerjaar}`.toLowerCase().includes(samenZoek.trim().toLowerCase()))
              .sort((a, b) => b.gewijzigd.localeCompare(a.gewijzigd))
              .map((x) => (
                <li key={x.id}>
                  <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50" onClick={() => void samenvoegen(samen, x)}>
                    <span className="flex-1 font-medium">{x.titel}</span>
                    <span className="text-sm text-slate-500">
                      {[jaarTekst(jarenVanSet(x)), `${x.vragen.length} vragen`].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </Modal>
      )}

    </div>
  );
}
