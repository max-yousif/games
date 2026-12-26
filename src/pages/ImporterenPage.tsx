import { useMemo, useState, type DragEvent } from 'react';
import { RichText } from '../components/RichText';
import { Button, FileButton, inputClass, labelClass, Notice, PageHeader, Section } from '../components/ui';
import { nu } from '../lib/ids';
import { heeftFiguur } from '../lib/figuur';
import { BackupError, leesBestand as leesJson, voegSamen } from '../lib/backup';
import {
  herkenKolommen,
  KOLOM_NAMEN,
  readSpreadsheet,
  rijenNaarVragen,
  UnsupportedFileError,
  type ImportItem,
  type Kolom,
} from '../lib/importFile';
import { juistAntwoord, nieuweSet, vraagProblemen } from '../lib/questions';
import { ga, href } from '../lib/route';
import type { Store } from '../lib/store';
import { aiOpdracht, AI_AANTALLEN } from '../lib/aiOpdracht';
import type { Vak } from '../lib/types';
import { VakKeuze } from '../components/VakKeuze';
import { JaarKeuze } from '../components/JaarKeuze';
import { jaarTekst, VAK_LABELS } from './SetsPage';
import { tekstMetGaten, VRAAG_TYPES } from '../lib/vraagtypes';

type Bron = { soort: 'leeg' } | { soort: 'bestand'; naam: string; rijen: string[][] };

export function ImporterenPage({ store, setId }: { store: Store; setId?: string }) {
  const [bron, setBron] = useState<Bron>({ soort: 'leeg' });
  const [fout, setFout] = useState<string | null>(null);
  const [sleep, setSleep] = useState(false);
  const [kolomKeuze, setKolomKeuze] = useState<{ kolommen: (Kolom | null)[]; metTitels: boolean } | null>(null);
  const [uit, setUit] = useState<Set<number>>(new Set());
  const bestaand = store.sets.find((s) => s.id === setId);
  const [doel, setDoel] = useState<string>(bestaand?.id ?? 'nieuw');
  const [titel, setTitel] = useState('');
  const [vakken, setVakken] = useState<Vak[]>(['wiskunde']);
  const [jaren, setJaren] = useState<number[]>([]);
  const [aiOpen, setAiOpen] = useState(false);

  const rijen = useMemo(() => (bron.soort === 'bestand' ? bron.rijen : null), [bron]);
  const herkend = useMemo(() => (rijen ? herkenKolommen(rijen) : null), [rijen]);
  const kolommen = kolomKeuze ?? herkend;
  const items: ImportItem[] = useMemo(() => {
    return rijen && kolommen ? rijenNaarVragen(rijen, kolommen.kolommen, kolommen.metTitels) : [];
  }, [rijen, kolommen]);

  const vragen = items.flatMap((it, i) => (it.vraag && !uit.has(i) ? [it.vraag] : []));
  const metProbleem = items.filter((it, i) => it.vraag && !uit.has(i) && vraagProblemen(it.vraag).length > 0).length;
  const nietGelezen = items.filter((it) => it.fout).length;

  function nieuweBron(b: Bron) {
    setBron(b);
    setKolomKeuze(null);
    setUit(new Set());
    setFout(null);
  }

  async function leesBestand(file: File) {
    // Een vragenset (of back-up) als .json: meteen toevoegen.
    if (/\.json$/i.test(file.name)) {
      try {
        const data = leesJson(await file.text());
        const nieuwe = data.soort === 'set' ? [data.set] : data.backup.sets;
        store.setSets((all) => voegSamen(all, nieuwe));
        ga(nieuwe.length === 1 ? { pagina: 'set', id: nieuwe[0].id } : { pagina: 'sets' });
      } catch (e) {
        setFout(e instanceof BackupError ? e.message : 'Het bestand kon niet gelezen worden.');
      }
      return;
    }
    try {
      const r = await readSpreadsheet(file);
      if (r.length === 0) throw new Error('leeg');
      nieuweBron({ soort: 'bestand', naam: file.name, rijen: r });
      if (!titel) setTitel(file.name.replace(/\.[^.]+$/, ''));
    } catch (e) {
      setFout(e instanceof UnsupportedFileError ? e.message : 'Het bestand kon niet gelezen worden of is leeg.');
    }
  }

  function opDrop(e: DragEvent) {
    e.preventDefault();
    setSleep(false);
    const f = e.dataTransfer.files[0];
    if (f) void leesBestand(f);
  }

  function zetKolom(i: number, k: Kolom | null) {
    const huidig = kolommen!;
    setKolomKeuze({ ...huidig, kolommen: huidig.kolommen.map((x, j) => (j === i ? k : x)) });
  }

  function importeer() {
    if (vragen.length === 0) return;
    if (doel === 'nieuw') {
      const s = { ...nieuweSet(), titel: titel.trim() || 'Geïmporteerde vragen', vak: vakken[0], vakken, jaren, leerjaar: jaarTekst(jaren), vragen };
      store.setSets((all) => [...all, s]);
      ga({ pagina: 'set', id: s.id });
    } else {
      store.setSets((all) =>
        all.map((s) => (s.id === doel ? { ...s, vragen: [...s.vragen.filter((v) => v.tekst.trim() || v.antwoord.trim() || v.opties.some((o) => o.trim()) || heeftFiguur(v.figuur)), ...vragen], voorbeeld: undefined, gewijzigd: nu() } : s)),
      );
      ga({ pagina: 'set', id: doel });
    }
  }

  const terug = bestaand ? { href: href({ pagina: 'set', id: bestaand.id }), label: bestaand.titel } : { href: href({ pagina: 'sets' }), label: 'Vragensets' };

  return (
    <div className="space-y-6">
      <PageHeader title="Vragen importeren" back={terug} />

      <Section step={1} title="Excel-bestand">
        <div
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${sleep ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : bron.soort === 'bestand' ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300'}`}
          onDragOver={(e) => {
            e.preventDefault();
            setSleep(true);
          }}
          onDragLeave={() => setSleep(false)}
          onDrop={opDrop}
          data-sleepzone
        >
          {bron.soort === 'bestand' && (
            <div className="mb-4 text-lg">
              📄 <strong>{bron.naam}</strong> · {bron.rijen.length} rijen
            </div>
          )}
          <FileButton variant="primary" accept=".xlsx,.csv,.json" onFile={leesBestand}>
            📄 {bron.soort === 'bestand' ? 'Ander Excel-bestand' : 'Excel-bestand kiezen'}
          </FileButton>
          <div className="mt-2 text-sm text-slate-500">of sleep het hierheen</div>
        </div>
        {fout && (
          <div className="mt-3">
            <Notice tone="warn">{fout}</Notice>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={() => setAiOpen((o) => !o)} aria-expanded={aiOpen}>
            🤖 Vraag het aan AI
          </Button>
        </div>
        {aiOpen && <AiVraag standaardVak={vakken[0]} onFout={setFout} />}
      </Section>

      {rijen && kolommen && (
        <Section step={2} title="Welke kolom is wat?">
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={kolommen.metTitels} onChange={(e) => setKolomKeuze({ ...kolommen, metTitels: e.target.checked })} />
            De eerste rij bevat kolomtitels (wordt niet geïmporteerd)
          </label>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {kolommen.kolommen.map((k, i) => (
                    <th key={i} className="min-w-36 p-2 font-normal">
                      <select
                        aria-label={`Kolom ${i + 1}`}
                        className={`${inputClass} ${k ? 'font-semibold' : 'text-slate-400'}`}
                        value={k ?? ''}
                        onChange={(e) => zetKolom(i, (e.target.value || null) as Kolom | null)}
                      >
                        <option value="">— niet gebruiken —</option>
                        {(Object.entries(KOLOM_NAMEN) as [Kolom, string][]).map(([waarde, naam]) => (
                          <option key={waarde} value={waarde}>
                            {naam}
                          </option>
                        ))}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rijen.slice(0, 4).map((r, ri) => (
                  <tr key={ri} className={`border-t border-slate-100 ${ri === 0 && kolommen.metTitels ? 'text-slate-400 line-through' : ''}`}>
                    {kolommen.kolommen.map((_, i) => (
                      <td key={i} className="max-w-56 truncate p-2" title={r[i]}>
                        {r[i]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rijen.length > 4 && <p className="mt-2 text-sm text-slate-500">… en nog {rijen.length - 4} rijen.</p>}
          {!kolommen.kolommen.includes('vraag') && (
            <div className="mt-3">
              <Notice tone="warn">Kies welke kolom de vraag bevat.</Notice>
            </div>
          )}
        </Section>
      )}

      {items.length > 0 && (
        <Section
          step={3}
          title="Controleer de vragen"
          aside={
            <span>
              <strong className="text-slate-800">{vragen.length}</strong> geselecteerd
              {metProbleem > 0 && <span className="text-amber-700"> · {metProbleem} onvolledig</span>}
              {nietGelezen > 0 && <span className="text-red-700"> · {nietGelezen} niet gelezen</span>}
            </span>
          }
        >
          <ol className="space-y-2">
            {items.map((it, i) => {
              if (it.fout)
                return (
                  <li key={i} className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    ⚠️ {it.fout}
                  </li>
                );
              const v = it.vraag!;
              const t = VRAAG_TYPES.find((x) => x.type === v.type)!;
              const problemen = vraagProblemen(v);
              const aan = !uit.has(i);
              return (
                <li key={i} className={`flex gap-3 rounded-xl border px-4 py-3 ${aan ? 'border-slate-200 bg-surface' : 'border-dashed border-slate-200 opacity-50'}`}>
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={aan}
                    aria-label={`Vraag ${i + 1} importeren`}
                    onChange={() =>
                      setUit((u) => {
                        const n = new Set(u);
                        if (n.has(i)) n.delete(i);
                        else n.add(i);
                        return n;
                      })
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-medium">
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent-tekst)]">
                        {t.icoon} {t.naam}
                      </span>
                      {v.categorie && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{v.categorie}</span>}
                      <span className="text-slate-400">{v.punten} punten</span>
                    </div>
                    <RichText text={v.type === 'invullen' ? tekstMetGaten(v.tekst) : v.tekst} className="font-medium" />
                    {v.type === 'meerkeuze' ? (
                      <ul className="mt-1 flex flex-wrap gap-2 text-sm">
                        {v.opties.map((o, oi) => (
                          <li key={oi} className={`rounded-lg px-2 py-0.5 ${oi === v.juisteOptie ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600'}`}>
                            <RichText text={o} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      juistAntwoord(v) && (
                        <div className="mt-1 flex gap-2 text-sm text-emerald-700">
                          <span>✓</span>
                          <RichText text={juistAntwoord(v)} />
                        </div>
                      )
                    )}
                    {problemen.length > 0 && <p className="mt-1 text-sm text-amber-700">⚠️ {problemen.join(' ')} Je kan dit na het importeren aanvullen.</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </Section>
      )}

      {vragen.length > 0 && (
        <Section step={4} title="Waar komen de vragen?">
          <div className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="doel">
                Vragenset
              </label>
              <select id="doel" className={inputClass} value={doel} onChange={(e) => setDoel(e.target.value)}>
                <option value="nieuw">➕ Nieuwe vragenset</option>
                {store.sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    Toevoegen aan: {s.titel}
                  </option>
                ))}
              </select>
            </div>
            {doel === 'nieuw' && (
              <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
                <div>
                  <label className={labelClass} htmlFor="nieuw-titel">
                    Titel
                  </label>
                  <input id="nieuw-titel" className={inputClass} placeholder="bv. Machten herhaling" value={titel} onChange={(e) => setTitel(e.target.value)} />
                </div>
                <div>
                  <span className={labelClass}>Vakken</span>
                  <VakKeuze vakken={vakken} onChange={setVakken} />
                </div>
                <div>
                  <span className={labelClass}>Leerjaar</span>
                  <JaarKeuze jaren={jaren} onChange={setJaren} />
                </div>
              </div>
            )}
            <div className="flex justify-end">
              <Button variant="primary" className="px-8 py-3 text-base" onClick={importeer}>
                ✓ {vragen.length} {vragen.length === 1 ? 'vraag' : 'vragen'} importeren
              </Button>
            </div>
          </div>
        </Section>
      )}
    </div>
  );
}

/** De opdracht voor een AI-chatbot: vak, jaar, onderwerp, aantal vragen, doel en of er bijlagen zijn. */
function AiVraag({ standaardVak, onFout }: { standaardVak: Vak; onFout: (f: string | null) => void }) {
  const [vak, setVak] = useState(VAK_LABELS[standaardVak]);
  const [richting, setRichting] = useState('');
  const [jaar, setJaar] = useState(4);
  const [onderwerp, setOnderwerp] = useState('');
  const [aantal, setAantal] = useState(30);
  const [doel, setDoel] = useState('');
  const [bijlagen, setBijlagen] = useState(true);
  const [gekopieerd, setGekopieerd] = useState(false);

  async function kopieer() {
    try {
      await navigator.clipboard.writeText(aiOpdracht({ vak: vak.trim(), richting: richting.trim(), jaar, onderwerp: onderwerp.trim(), aantal, doel: doel.trim(), bijlagen }));
      onFout(null);
      setGekopieerd(true);
      window.setTimeout(() => setGekopieerd(false), 4000);
    } catch {
      onFout('Kopiëren lukte niet in deze browser.');
    }
  }

  return (
    <div className="mt-4 grid gap-4 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-4" data-ai>
      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="ai-onderwerp">
          Onderwerp(en)
        </label>
        <input id="ai-onderwerp" className={inputClass} placeholder="bv. H1 Ruimtemeetkunde en H3 Simpele algoritmen" value={onderwerp} onChange={(e) => setOnderwerp(e.target.value)} />
      </div>
      <div>
        <label className={labelClass} htmlFor="ai-aantal">
          Aantal vragen
        </label>
        <select id="ai-aantal" className={inputClass} value={aantal} onChange={(e) => setAantal(Number(e.target.value))}>
          {AI_AANTALLEN.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass} htmlFor="ai-jaar">
          Jaar
        </label>
        <select id="ai-jaar" className={inputClass} value={jaar} onChange={(e) => setJaar(Number(e.target.value))}>
          {[3, 4, 5, 6].map((j) => (
            <option key={j} value={j}>
              {j}de jaar
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass} htmlFor="ai-vak">
          Vak
        </label>
        <input id="ai-vak" className={inputClass} list="ai-vakken" value={vak} onChange={(e) => setVak(e.target.value)} />
        <datalist id="ai-vakken">
          {['Wiskunde', 'Informaticawetenschappen', 'Python', 'ICT'].map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </div>
      <div>
        <label className={labelClass} htmlFor="ai-richting">
          Richting
        </label>
        <input id="ai-richting" className={inputClass} placeholder="bv. 6-uurs wiskunde" value={richting} onChange={(e) => setRichting(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="ai-doel">
          Doel
        </label>
        <input id="ai-doel" className={inputClass} placeholder="bv. herhaling voor het examen" value={doel} onChange={(e) => setDoel(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-4">
        <input type="checkbox" checked={bijlagen} onChange={(e) => setBijlagen(e.target.checked)} />
        Met bijlagen (cursus, PowerPoint, nota's)
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
        <Button variant="primary" disabled={!onderwerp.trim() || !vak.trim()} onClick={() => void kopieer()}>
          {gekopieerd ? '✅ Gekopieerd' : '📋 Opdracht kopiëren'}
        </Button>
        {gekopieerd && <span className="text-sm text-slate-600">Plak in je AI-chat{bijlagen ? ' en voeg je bijlagen toe' : ''}.</span>}
      </div>
    </div>
  );
}
