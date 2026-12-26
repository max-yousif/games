import { useMemo, useState } from 'react';
import { Button, FileButton, Notice, Section } from '../components/ui';
import { BackupError, backupLater, backupNodig, downloadJson, laatsteBackup, leesBestand, maakBackup, onthoudBackup, voegSamen } from '../lib/backup';
import { beeindigSpel } from '../lib/beeindigen';
import { datumTekst, SPEL_NAMEN } from '../lib/exportResults';
import { ga, href } from '../lib/route';
import { isBewaard } from '../lib/session';
import type { Store } from '../lib/store';
import { bevestig } from '../lib/bevestig';
import { kanOpnieuw, leesRecent } from '../lib/recent';
import { SPEL_INFO } from '../lib/spellen';

const TEGELS = [
  { href: href({ pagina: 'spelen' }), icoon: '🎮', titel: 'Spelen' },
  { href: href({ pagina: 'sets' }), icoon: '📝', titel: 'Vragensets' },
  { href: href({ pagina: 'klassen' }), icoon: '👥', titel: 'Klassen' },
  { href: href({ pagina: 'resultaten' }), icoon: '📊', titel: 'Resultaten' },
];

export function StartPage({ store }: { store: Store }) {
  const [melding, setMelding] = useState<{ tone: 'ok' | 'warn'; tekst: string } | null>(null);
  const aangemeld = !!store.account.leerkracht;
  const lopend = store.sessies.filter((s) => !s.beeindigd).sort((a, b) => b.gestart.localeCompare(a.gestart));
  const eigenData = store.sets.some((s) => !s.voorbeeld) || store.klassen.length > 0 || store.sessies.some(isBewaard);
  const [herinner, setHerinner] = useState(() => backupNodig());
  const laatste = laatsteBackup();
  const alleSets = useMemo(() => [...store.sets, ...store.gedeeld.map((g) => g.set)], [store.sets, store.gedeeld]);
  const opnieuw = useMemo(() => leesRecent().filter((o) => kanOpnieuw(o, alleSets, store.klassen)).slice(0, 3), [alleSets, store.klassen]);

  function downloadBackup() {
    downloadJson(`klasspelen-backup-${new Date().toISOString().slice(0, 10)}.json`, maakBackup(store.sets, store.klassen, store.sessies.filter(isBewaard)));
    onthoudBackup();
    setHerinner(false);
  }

  async function importeer(file: File) {
    try {
      const data = leesBestand(await file.text());
      if (data.soort === 'set') {
        store.setSets((all) => voegSamen(all, [data.set]));
        setMelding({ tone: 'ok', tekst: `Vragenset "${data.set.titel}" toegevoegd.` });
      } else {
        const b = data.backup;
        store.setSets((all) => voegSamen(all, b.sets));
        store.setKlassen((all) => voegSamen(all, b.klassen));
        store.setSessies((all) => voegSamen(all, b.sessies));
        setMelding({ tone: 'ok', tekst: `Back-up teruggezet: ${b.sets.length} vragensets, ${b.klassen.length} klassen, ${b.sessies.length} gespeelde spellen.` });
      }
    } catch (e) {
      setMelding({ tone: 'warn', tekst: e instanceof BackupError ? e.message : 'Het bestand kon niet gelezen worden.' });
    }
  }

  return (
    <div className="space-y-5 sm:space-y-8">
      <div className="flex flex-wrap items-start gap-4">
        <div className="hidden sm:block">
          <h1 className="text-3xl font-bold">Klasspelen</h1>
        </div>
        <a href={href({ pagina: 'live', demo: false })} className="w-full rounded-xl border-2 border-[var(--accent)] px-5 py-3 text-center font-semibold text-[var(--accent-tekst)] hover:bg-[var(--accent-soft)] sm:ml-auto sm:w-auto">
          💻 Leerling? Live meespelen
        </a>
      </div>

      {lopend.length > 0 && (
        <Section title="Verder spelen">
          <ul className="divide-y divide-slate-100">
            {lopend.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="font-medium">{s.setTitel}</span>
                <span className="text-sm text-slate-500">
                  {SPEL_NAMEN[s.spelType]} · {s.klasNaam} · {datumTekst(s.gestart)} · {s.beurten.length} beurten
                </span>
                <a href={href({ pagina: 'sessie', id: s.id })} className="ml-auto rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:brightness-110">
                  Hervatten
                </a>
                <Button
                  onClick={async () => {
                    if (await bevestig(`"${s.setTitel}" (${s.klasNaam}) beëindigen? Daarna kan je de resultaten bewaren.`, { ja: 'Beëindigen' })) {
                      store.bewaarSessie(await beeindigSpel(s));
                      // Naar het eindscherm: daar kies je of je de resultaten bewaart.
                      ga({ pagina: 'sessie', id: s.id });
                    }
                  }}
                >
                  Beëindigen
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {aangemeld && (
        <a href={href({ pagina: 'afstand', demo: false })} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-surface px-4 py-3 font-semibold shadow-sm hover:bg-slate-50 sm:hidden">
          📱 Afstandsbediening
        </a>
      )}

      {opnieuw.length > 0 && (
        <Section title="Opnieuw">
          <ul className="divide-y divide-slate-100" data-opnieuw>
            {opnieuw.map((o) => {
              const info = SPEL_INFO[o.spel];
              const sets = o.sets.map((id) => alleSets.find((s) => s.id === id)?.titel ?? '').join(' + ');
              const klas = store.klassen.find((k) => k.id === o.klas)?.naam ?? 'Zonder klas';
              return (
                <li key={`${o.spel}:${o.klas}:${o.sets.join(',')}`}>
                  <a href={href({ pagina: 'spelen', opnieuw: o })} className="flex items-center gap-3 rounded-lg py-2 hover:bg-slate-50 sm:px-2">
                    <span className="text-2xl">{info.icoon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{info.naam}</span>
                      <span className="block truncate text-sm text-slate-500">{[klas, sets].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white">↻ Opnieuw</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {eigenData && herinner && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-backup-herinnering>
          <span>💾 {laatste === null ? 'Nog geen back-up gemaakt.' : `Laatste back-up: ${new Date(laatste).toLocaleDateString('nl-BE')}.`}</span>
          <Button className="ml-auto" onClick={downloadBackup}>
            Back-up downloaden
          </Button>
          <button
            type="button"
            className="cursor-pointer rounded-lg px-2 py-1 hover:bg-amber-100"
            aria-label="Later"
            title="Later"
            onClick={() => {
              backupLater();
              setHerinner(false);
            }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {TEGELS.map((t) => (
          <a key={t.titel} href={t.href} className="rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6">
            <div className="text-3xl sm:text-4xl">{t.icoon}</div>
            <div className="mt-2 font-semibold sm:mt-3 sm:text-lg">{t.titel}</div>
          </a>
        ))}
      </div>

      <details className="group text-sm text-slate-500" open={melding !== null || undefined}>
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-slate-700">
          <span className="transition group-open:rotate-90">▸</span> Back-up als bestand
        </summary>
        <div className="mt-2 rounded-2xl border border-slate-200 bg-surface p-5">
          <p className="mb-4 text-sm text-slate-600">
            {aangemeld ? (
              <>
                ☁️ Alles staat al in je account; dit is een extra kopie.
              </>
            ) : (
              <>
                Alles staat enkel in deze browser.
                {store.account.beschikbaar && (
                  <>
                    {' '}
                    <a className="font-semibold text-[var(--accent-tekst)] underline" href={href({ pagina: 'aanmelden' })}>meld je aan</a>
                  </>
                )}
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={downloadBackup}>Back-up downloaden</Button>
            <FileButton accept=".json,application/json" onFile={importeer}>
              Back-up of vragenset terugzetten…
            </FileButton>
          </div>
          {melding && (
            <div className="mt-4">
              <Notice tone={melding.tone}>{melding.tekst}</Notice>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
