import { type ClipboardEvent, useId, useMemo, useState } from 'react';
import { AntwoordVelden } from '../components/AntwoordVelden';
import { RichText } from '../components/RichText';
import { Button, FileButton, inputClass, labelClass, Notice, PageHeader } from '../components/ui';
import { VraagWeergave } from '../components/VraagWeergave';
import { CoverFout, maakCover, maakVraagAfbeelding } from '../lib/cover';
import { afbeeldingUit, FiguurEditor } from '../components/FiguurEditor';
import { nu } from '../lib/ids';
import { juistAntwoord, kopieVraag, nieuweVraag, speelbareVragen, vakkenVan, vraagProblemen } from '../lib/questions';
import { CluedoThemaEditor } from '../components/CluedoThemaEditor';
import { RaadselEditor } from '../components/RaadselEditor';
import { VakKeuze } from '../components/VakKeuze';
import { JaarKeuze, UrenKeuze } from '../components/JaarKeuze';
import { jarenVanSet, leerjaarTekst, urenVanSet, VAK_LABELS } from './SetsPage';
import { nieuwRaadsel } from '../live/whodunit';
import { kaartenUitVragen, moderniseer, STANDAARD_THEMA } from '../live/cluedo';
import { ga, href } from '../lib/route';
import type { Store } from '../lib/store';
import type { Vraag, VraagType, Vragenset } from '../lib/types';
import { isKeuzeVraag, VRAAG_TYPES } from '../lib/vraagtypes';
import { bevestig } from '../lib/bevestig';
import { leesbareTekst, metGetallen } from '../lib/variabelen';
import { VariabelenEditor } from '../components/VariabelenEditor';

export function SetEditorPage({ id, store }: { id: string; store: Store }) {
  const set = store.sets.find((s) => s.id === id);
  // Eén vraag tegelijk open om te bewerken; de andere staan als korte regel in de lijst.
  const [open, setOpen] = useState<string | null>(null);

  if (!set) {
    return (
      <div>
        <PageHeader title="Vragenset niet gevonden" back={{ href: href({ pagina: 'sets' }), label: 'Vragensets' }} />
        <Notice tone="warn">Deze vragenset bestaat niet (meer).</Notice>
      </div>
    );
  }

  const update = (f: (s: Vragenset) => Vragenset) =>
    store.setSets((all) => all.map((s) => (s.id === id ? { ...f(s), voorbeeld: undefined, gewijzigd: nu() } : s)));
  const updateVraag = (vraagId: string, f: (v: Vraag) => Vraag) => update((s) => ({ ...s, vragen: s.vragen.map((v) => (v.id === vraagId ? f(v) : v)) }));
  const verplaats = (index: number, richting: -1 | 1) =>
    update((s) => {
      const vragen = [...s.vragen];
      const j = index + richting;
      if (j < 0 || j >= vragen.length) return s;
      [vragen[index], vragen[j]] = [vragen[j], vragen[index]];
      return { ...s, vragen };
    });

  const categorieen = [...new Set(set.vragen.map((v) => v.categorie.trim()).filter(Boolean))];
  const onvolledig = set.vragen.filter((v) => vraagProblemen(v).length > 0).length;
  function voegToe() {
    const v = nieuweVraag(set!.vragen.at(-1));
    update((s) => ({ ...s, vragen: [...s.vragen, v] }));
    setOpen(v.id);
  }

  return (
    <div>
      <PageHeader title={set.titel || 'Vragenset'} back={{ href: href({ pagina: 'sets' }), label: 'Vragensets' }}>
        <a href={href({ pagina: 'spelen', setId: set.id })} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:brightness-110">
          Spelen
        </a>
      </PageHeader>

      <details className="group mb-6 rounded-2xl border border-slate-200 bg-surface shadow-sm" open={set.vragen.length === 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 sm:px-5">
          <span className="font-semibold">Gegevens</span>
          <span className="min-w-0 flex-1 truncate text-sm text-slate-500">{[leerjaarTekst(jarenVanSet(set), urenVanSet(set)), vakkenVan(set).map((v) => VAK_LABELS[v]).join(', '), set.beschrijving].filter(Boolean).join(' · ')}</span>
          <span className="text-slate-400 transition group-open:rotate-180">▾</span>
        </summary>
      <div className="grid gap-4 border-t border-slate-200 p-4 sm:p-5 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <label className={labelClass}>Titel</label>
          <input className={inputClass} value={set.titel} onChange={(e) => update((s) => ({ ...s, titel: e.target.value }))} />
        </div>
        <div>
          <span className={labelClass}>Vakken (één of meer)</span>
          <VakKeuze vakken={vakkenVan(set)} onChange={(vakken) => update((s) => ({ ...s, vak: vakken[0], vakken }))} />
        </div>
        <div>
          <span className={labelClass}>Leerjaar (één of meer)</span>
          <JaarKeuze jaren={jarenVanSet(set)} onChange={(jaren) => update((s) => ({ ...s, jaren, leerjaar: leerjaarTekst(jaren, urenVanSet(s)) }))} />
        </div>
        <div>
          <span className={labelClass}>Uren per week (optioneel)</span>
          <UrenKeuze uren={urenVanSet(set)} onChange={(uren) => update((s) => ({ ...s, uren, leerjaar: leerjaarTekst(jarenVanSet(s), uren) }))} />
        </div>
        <div className="md:col-span-2">
          <label className={labelClass}>Beschrijving (optioneel)</label>
          <input className={inputClass} value={set.beschrijving} onChange={(e) => update((s) => ({ ...s, beschrijving: e.target.value }))} />
        </div>
        <CoverKiezer cover={set.cover} onChange={(cover) => update((s) => ({ ...s, cover }))} />
      </div>
      </details>

      <details className="mb-6 rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm text-slate-700 sm:px-5">
        <summary className="cursor-pointer font-medium">Hoe typ ik formules en code?</summary>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>
            Formule in de tekst: tussen dollartekens, bv. <code>{'$x^2 + 3x$'}</code>, <code>{'$\\frac{1}{2}$'}</code>, <code>{'$\\sqrt{x}$'}</code>,{' '}
            <code>{'$\\dfrac{a}{b}$'}</code> (grote breuk), <code>{'$1{,}5$'}</code> (decimale komma).
          </li>
          <li>
            Formule op een aparte lijn: tussen dubbele dollartekens, bv. <code>{'$$\\int_0^1 x\\,dx$$'}</code>.
          </li>
          <li>
            Python-code: zet <code>```</code> op een eigen lijn voor en na de code. Kort stukje code in een zin: <code>`print(x)`</code>.
          </li>
          <li>
            Een gewoon dollarteken: <code>{'\\$'}</code>.
          </li>
          <li>
            Afbeelding of grafiek bij een vraag: 🖼️ of 📈 (of plak een schermafdruk met Ctrl+V).
          </li>
          <li>
            Andere getallen per leerling: 🎲 Variabelen, dan <code>{'{{a}}'}</code> of <code>{'{{2a+1}}'}</code> in de vraag en de antwoorden.
          </li>
        </ul>
      </details>

      <datalist id="categorieen">
        {categorieen.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-lg font-semibold">Vragen ({set.vragen.length})</h2>
        {onvolledig > 0 && <span className="text-sm text-amber-700">⚠ {onvolledig} onvolledig</span>}
        {set.vragen.length > 0 && !open && <span className="text-sm text-slate-500">Klik op een vraag om ze te bewerken.</span>}
      </div>
      {set.vragen.length > 0 && (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm">
          {set.vragen.map((v, i) =>
            open === v.id ? (
              <VraagEditor
                key={v.id}
                nr={i + 1}
                vraag={v}
                onChange={(f) => updateVraag(v.id, f)}
                onSluit={() => setOpen(null)}
                onUp={i > 0 ? () => verplaats(i, -1) : undefined}
                onDown={i < set.vragen.length - 1 ? () => verplaats(i, 1) : undefined}
                onDuplicate={() => {
                  const kopie = kopieVraag(v);
                  update((s) => ({ ...s, vragen: [...s.vragen.slice(0, i + 1), kopie, ...s.vragen.slice(i + 1)] }));
                  setOpen(kopie.id);
                }}
                onDelete={() => {
                  update((s) => ({ ...s, vragen: s.vragen.filter((x) => x.id !== v.id) }));
                  setOpen(null);
                }}
              />
            ) : (
              <VraagRij key={v.id} nr={i + 1} vraag={v} onOpen={() => setOpen(v.id)} />
            ),
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="primary" onClick={voegToe}>
          + Vraag toevoegen
        </Button>
        <a href={href({ pagina: 'importeren', setId: set.id })} className="rounded-lg border border-slate-300 bg-surface px-4 py-2 text-sm font-medium hover:bg-slate-50">
          📥 Vragen importeren (Excel, AI)
        </a>
      </div>

      {/* Het raadsel verschijnt enkel als de set er een heeft (toevoegen onderaan of via Spelen → Whodunit). */}
      {set.raadsel && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
          <h2 className="text-lg font-semibold">🕵️ Whodunit-raadsel</h2>
          <div className="mt-4">
            <RaadselEditor
              raadsel={set.raadsel}
              aantalOefeningen={speelbareVragen(set).length}
              onChange={(f) => update((s) => ({ ...s, raadsel: f(s.raadsel ?? nieuwRaadsel()) }))}
              onVerwijder={() => update((s) => ({ ...s, raadsel: undefined }))}
            />
          </div>
        </section>
      )}

      {/* Het Cluedo-thema verschijnt enkel als de set een eigen thema heeft (toevoegen onderaan of via Spelen → Cluedo). */}
      {set.cluedo && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">🔎 Murder Mystery</h2>
            <button
              type="button"
              className="ml-auto text-sm text-slate-500 underline"
              onClick={() => void bevestig('Het eigen thema van de Murder Mystery verwijderen? Dan wordt het standaardthema gebruikt.', { ja: 'Verwijderen', gevaarlijk: true }).then((ok) => ok && update((s) => ({ ...s, cluedo: undefined })))}
            >
              Verwijderen (standaardthema gebruiken)
            </button>
          </div>
          <div className="mt-4">
            <CluedoThemaEditor thema={moderniseer(set.cluedo)} vragen={set.vragen} setTitel={set.titel} onChange={(cluedo) => update((s) => ({ ...s, cluedo }))} />
          </div>
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
        {/* Extra's die bij deze set horen (zelden nodig): een whodunit-verhaal of eigen detectivekaarten. */}
        {!set.raadsel && (
          <Button variant="ghost" className="text-slate-500" onClick={() => update((s) => ({ ...s, raadsel: nieuwRaadsel() }))}>
            + Whodunit-verhaal
          </Button>
        )}
        {!set.cluedo && (
          <Button
            variant="ghost"
            className="text-slate-500"
            onClick={() =>
              update((s) => {
                // Staan de kaarten in de uitleg van de vragen ("Wie? Naam"): die namen, met een vraag per kaart.
                const uit = kaartenUitVragen(s.titel, s.vragen);
                const cluedo = uit
                  ? { titel: uit.titel, verdachten: uit.verdachten.filter(Boolean), locaties: uit.locaties.filter(Boolean), wapens: uit.wapens.filter(Boolean), metVragen: true }
                  : { ...STANDAARD_THEMA, titel: s.titel || STANDAARD_THEMA.titel };
                return { ...s, cluedo };
              })
            }
          >
            + Murder Mystery-kaarten
          </Button>
        )}
        <Button
          variant="ghost"
          className="ml-auto text-red-600 hover:bg-red-50"
          onClick={async () => {
            if (!(await bevestig(`Vragenset "${set.titel}" verwijderen? Gespeelde resultaten blijven bewaard.`, { ja: 'Verwijderen', gevaarlijk: true }))) return;
            store.setSets((all) => all.filter((x) => x.id !== set.id));
            ga({ pagina: 'sets' });
          }}
        >
          🗑 Vragenset verwijderen
        </Button>
      </div>
    </div>
  );
}

/** Een vraag als korte regel: categorie, punten, type en de tekst (klik = bewerken). */
function VraagRij({ nr, vraag: v, onOpen }: { nr: number; vraag: Vraag; onOpen: () => void }) {
  const problemen = vraagProblemen(v);
  const type = VRAAG_TYPES.find((t) => t.type === v.type);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}
      className="flex cursor-pointer items-start gap-3 px-3 py-3 hover:bg-slate-50 sm:px-4"
      data-vraag-rij
    >
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">{nr}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs text-slate-500">
          {[v.categorie.trim() || 'Zonder categorie', `${v.punten} punten`, type && `${type.icoon} ${type.naam}`, v.figuur?.afbeelding && '🖼️', v.figuur?.grafiek && '📈', v.variabelen?.length && '🎲'].filter(Boolean).join(' · ')}
        </div>
        <div className="mt-0.5 line-clamp-2 overflow-hidden">{v.tekst.trim() ? <RichText text={leesbareTekst(v)} /> : <span className="text-slate-400 italic">Lege vraag</span>}</div>
      </div>
      {problemen.length > 0 && (
        <span className="mt-0.5 shrink-0 text-amber-600" title={problemen.join(' ')}>
          ⚠
        </span>
      )}
      <span className="mt-0.5 shrink-0 text-slate-400">▾</span>
    </div>
  );
}

function VraagEditor({
  nr,
  vraag: v,
  onChange,
  onSluit,
  onUp,
  onDown,
  onDuplicate,
  onDelete,
}: {
  nr: number;
  vraag: Vraag;
  onChange: (f: (v: Vraag) => Vraag) => void;
  onSluit: () => void;
  onUp?: () => void;
  onDown?: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const problemen = vraagProblemen(v);
  const id = useId();
  // Bewerken of bekijken zoals de leerlingen de vraag zien (niet allebei tegelijk: dat is onoverzichtelijk).
  const [voorbeeld, setVoorbeeld] = useState(false);
  const [figuurFout, setFiguurFout] = useState<string | null>(null);
  // Voorbeeld van een variabele vraag: telkens andere getallen.
  const [worp, setWorp] = useState(0);
  const toon = useMemo(() => metGetallen(v, `voorbeeld:${worp}`), [v, worp]);
  // Een afbeelding plakken (bv. een schermafdruk), waar de cursor ook staat.
  function plak(e: ClipboardEvent<HTMLDivElement>) {
    const f = afbeeldingUit(e.clipboardData);
    if (!f) return;
    e.preventDefault();
    setFiguurFout(null);
    maakVraagAfbeelding(f).then(
      (afbeelding) => onChange((x) => ({ ...x, figuur: { ...x.figuur, afbeelding } })),
      (fout) => setFiguurFout(fout instanceof CoverFout ? fout.message : 'De afbeelding kon niet verwerkt worden.'),
    );
  }
  const tab = (actief: boolean) => `rounded-md px-3 py-1.5 text-sm font-medium ${actief ? 'bg-surface text-[var(--accent-tekst)] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
  return (
    <div className="bg-slate-50 p-3 sm:p-5" onPaste={plak} data-vraag-open>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-white">{nr}</span>
        <div className="flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Weergave">
          <button type="button" className={tab(!voorbeeld)} aria-pressed={!voorbeeld} onClick={() => setVoorbeeld(false)}>
            ✏️ Bewerken
          </button>
          <button type="button" className={tab(voorbeeld)} aria-pressed={voorbeeld} onClick={() => setVoorbeeld(true)}>
            👁 Voorbeeld
          </button>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" onClick={onUp} disabled={!onUp} title="Omhoog" aria-label="Omhoog">
            ↑
          </Button>
          <Button variant="ghost" onClick={onDown} disabled={!onDown} title="Omlaag" aria-label="Omlaag">
            ↓
          </Button>
          <Button variant="ghost" onClick={onDuplicate} title="Dupliceren" aria-label="Dupliceren">
            ⧉
          </Button>
          <Button variant="ghost" onClick={onDelete} title="Verwijderen" aria-label="Verwijderen" className="text-red-600">
            🗑
          </Button>
          <Button onClick={onSluit}>Klaar</Button>
        </div>
      </div>

      {voorbeeld ? (
        <div className="rounded-xl border border-slate-200 bg-surface p-4" data-voorbeeld>
          {v.variabelen?.length ? (
            <button type="button" className="float-right cursor-pointer rounded-lg px-2 py-1 text-sm text-[var(--accent-tekst)] hover:bg-slate-100" onClick={() => setWorp((w) => w + 1)}>
              🎲 Andere getallen
            </button>
          ) : null}
          {toon.tekst.trim() ? <VraagWeergave vraag={toon} getoond /> : <p className="text-slate-400 italic">Typ een vraag…</p>}
          {!isKeuzeVraag(toon) && juistAntwoord(toon).trim() && (
            <div className="mt-3 rounded-lg bg-emerald-100 px-3 py-2">
              <RichText text={juistAntwoord(toon)} />
            </div>
          )}
          {toon.uitleg.trim() && <RichText text={toon.uitleg} className="mt-2 text-sm text-slate-600" />}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_minmax(0,13rem)]">
            <div>
              <label className={labelClass} htmlFor={`${id}-cat`}>
                Categorie
              </label>
              <input id={`${id}-cat`} className={inputClass} list="categorieen" value={v.categorie} onChange={(e) => onChange((x) => ({ ...x, categorie: e.target.value }))} />
            </div>
            <div>
              <label className={labelClass} htmlFor={`${id}-punten`}>
                Punten
              </label>
              <input
                id={`${id}-punten`}
                type="number"
                min={0}
                step={50}
                inputMode="numeric"
                className={inputClass}
                value={v.punten}
                onChange={(e) => onChange((x) => ({ ...x, punten: Math.max(0, Number(e.target.value) || 0) }))}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor={`${id}-type`}>
                Type
              </label>
              <select
                id={`${id}-type`}
                className={inputClass}
                value={v.type}
                onChange={(e) => {
                  const type = e.target.value as VraagType;
                  onChange((x) => ({
                    ...x,
                    type,
                    juisteOptie: type === 'waaronwaar' ? Math.min(x.juisteOptie, 1) : x.juisteOptie,
                    opties: type === 'meerkeuze' && x.opties.length < 2 ? ['', '', '', ''] : x.opties,
                    paren: x.paren ?? [['', ''], ['', ''], ['', '']],
                  }));
                }}
              >
                {VRAAG_TYPES.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.icoon} {t.naam}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor={`${id}-tekst`}>
              {v.type === 'waaronwaar' ? 'Stelling' : v.type === 'invullen' ? 'Tekst met [[gaten]]' : v.type === 'python' ? 'Opdracht' : 'Vraag'}
            </label>
            <textarea
              id={`${id}-tekst`}
              placeholder={v.type === 'invullen' ? 'De afgeleide van $x^2$ is [[2x]].' : undefined}
              className={`${inputClass} min-h-24 font-mono`}
              rows={Math.min(12, Math.max(3, v.tekst.split('\n').length + 1))}
              value={v.tekst}
              onChange={(e) => onChange((x) => ({ ...x, tekst: e.target.value }))}
            />
          </div>
          <FiguurEditor figuur={v.figuur} onChange={(figuur) => onChange(({ figuur: _, ...x }) => (figuur ? { ...x, figuur } : x))} fout={figuurFout} setFout={setFiguurFout} />
          <VariabelenEditor variabelen={v.variabelen} onChange={(variabelen) => onChange(({ variabelen: _, ...x }) => (variabelen ? { ...x, variabelen } : x))} />
          <AntwoordVelden vraag={v} onChange={onChange} />
          <div>
            <label className={labelClass} htmlFor={`${id}-uitleg`}>
              Uitleg bij het antwoord (optioneel)
            </label>
            <input id={`${id}-uitleg`} className={`${inputClass} font-mono`} value={v.uitleg} onChange={(e) => onChange((x) => ({ ...x, uitleg: e.target.value }))} />
          </div>
        </div>
      )}
      {problemen.length > 0 && <p className="mt-3 text-sm text-amber-700">⚠ {problemen.join(' ')}</p>}
    </div>
  );
}

/** Coverafbeelding van de vragenset: kiezen, slepen of verwijderen. */
function CoverKiezer({ cover, onChange }: { cover?: string; onChange: (cover: string | undefined) => void }) {
  const [fout, setFout] = useState<string | null>(null);
  async function kies(f: File) {
    try {
      setFout(null);
      onChange(await maakCover(f));
    } catch (e) {
      setFout(e instanceof CoverFout ? e.message : 'De afbeelding kon niet verwerkt worden.');
    }
  }
  return (
    <div>
      <span className={labelClass}>Coverafbeelding (optioneel)</span>
      <div
        className="flex items-center gap-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) void kies(f);
        }}
      >
        {cover ? (
          <img src={cover} alt="Cover" className="aspect-video w-28 rounded-lg object-cover shadow-sm" />
        ) : (
          <div className="flex aspect-video w-28 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-2xl text-slate-400">🖼️</div>
        )}
        <div className="flex flex-col items-start gap-1">
          <FileButton accept="image/*" onFile={(f) => void kies(f)}>
            {cover ? 'Andere afbeelding…' : 'Afbeelding kiezen…'}
          </FileButton>
          {cover && (
            <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => onChange(undefined)}>
              verwijderen
            </button>
          )}
        </div>
      </div>
      {fout && <p className="mt-1 text-sm text-red-600">{fout}</p>}
    </div>
  );
}
