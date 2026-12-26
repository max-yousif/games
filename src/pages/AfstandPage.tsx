import { useEffect, useState } from 'react';
import { Notice, PageHeader } from '../components/ui';
import { bevestig } from '../lib/bevestig';
import { tijdTekst } from '../lib/exportResults';
import { href } from '../lib/route';
import type { Store } from '../lib/store';
import { PAUZE, VERDER, type AfstandKnop, type AfstandToestand } from '../live/afstand';
import { backend, supabaseIngesteld } from '../live/config';
import { VerbindingsBolletje } from '../live/VerbindingsBolletje';

type Spel = { id: string; titel: string; code: string };

/** De gsm als afstandsbediening voor het bord (met hetzelfde leerkrachtaccount). */
export function AfstandPage({ store, demo }: { store: Store; demo: boolean }) {
  const lokaal = demo || !supabaseIngesteld;
  if (!lokaal && !store.account.leerkracht) {
    return (
      <div className="space-y-4">
        <PageHeader title="📱 Afstandsbediening" />
        <Notice tone="warn">
          Meld je aan met hetzelfde account als op het bord.{' '}
          <a className="font-semibold underline" href={href({ pagina: 'aanmelden' })}>
            Aanmelden
          </a>
        </Notice>
      </div>
    );
  }
  return <Bediening lokaal={lokaal} />;
}

function Bediening({ lokaal }: { lokaal: boolean }) {
  const be = backend(lokaal ? 'lokaal' : 'supabase');
  const [spellen, setSpellen] = useState<Spel[] | null>(null);
  const [gekozen, setGekozen] = useState<string | null>(null);
  const [fout, setFout] = useState(false);

  // De lopende spellen; af en toe opnieuw kijken (het bord kan een nieuw spel starten).
  useEffect(() => {
    let actief = true;
    let timer = 0;
    const haal = () =>
      be.mijnSessies().then(
        (l) => {
          if (!actief) return;
          setFout(false);
          setSpellen(l);
          timer = window.setTimeout(haal, l.length ? 10_000 : 5000);
        },
        () => {
          if (!actief) return;
          setFout(true);
          timer = window.setTimeout(haal, 5000);
        },
      );
    void haal();
    return () => {
      actief = false;
      window.clearTimeout(timer);
    };
  }, [be]);

  const spel = spellen?.find((s) => s.id === gekozen) ?? spellen?.[0] ?? null;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title="📱 Afstandsbediening">
        <VerbindingsBolletje />
      </PageHeader>
      {fout && <Notice tone="warn">Geen verbinding met de server.</Notice>}
      {spellen === null && !fout && <p className="text-slate-500">Zoeken…</p>}
      {spellen?.length === 0 && <p className="text-slate-500">Er loopt geen live spel. Start een spel op het bord.</p>}
      {spellen && spellen.length > 1 && (
        <select className="w-full rounded-xl border border-slate-300 bg-surface px-3 py-2" value={spel?.id} onChange={(e) => setGekozen(e.target.value)} aria-label="Spel">
          {spellen.map((s) => (
            <option key={s.id} value={s.id}>
              {s.titel} ({s.code})
            </option>
          ))}
        </select>
      )}
      {spel && <Paneel key={spel.id} sessieId={spel.id} lokaal={lokaal} />}
    </div>
  );
}

function Paneel({ sessieId, lokaal }: { sessieId: string; lokaal: boolean }) {
  const be = backend(lokaal ? 'lokaal' : 'supabase');
  const [t, setT] = useState<AfstandToestand | null | undefined>(undefined);
  const [verstuurd, setVerstuurd] = useState<string | null>(null);
  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => be.volgAfstand(sessieId, setT), [be, sessieId]);
  // Tijdens de pauze staat de klok stil (het interval loopt niet).
  const pauze = !!t?.pauze;
  useEffect(() => {
    if (pauze) return;
    setNu(Date.now());
    const id = window.setInterval(() => setNu(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [pauze]);
  // Na een nieuwe toestand van het bord mag dezelfde knop opnieuw.
  useEffect(() => setVerstuurd(null), [t]);
  useEffect(() => {
    if (!verstuurd) return;
    const id = window.setTimeout(() => setVerstuurd(null), 3000);
    return () => window.clearTimeout(id);
  }, [verstuurd]);

  async function stuur(k: Pick<AfstandKnop, 'id' | 'bevestig'>) {
    if (k.bevestig && !(await bevestig(k.bevestig, { ja: 'Ja' }))) return;
    setVerstuurd(k.id);
    try {
      await be.stuurOpdracht(sessieId, { knop: k.id });
    } catch {
      setVerstuurd(null);
    }
  }

  if (t === undefined) return <p className="text-slate-500">Verbinden…</p>;
  if (t === null) return <p className="text-slate-500">Open het spel op het bord.</p>;

  const klok = t.tot ? tijdTekst(Math.max(0, t.tot - nu)) : t.vanaf ? tijdTekst(Math.max(0, nu - t.vanaf)) : null;
  const knopStijl = (k: AfstandKnop) =>
    `w-full cursor-pointer rounded-xl px-4 py-3 text-lg font-semibold shadow-sm disabled:opacity-50 ${
      k.soort === 'primair' ? 'bg-[var(--accent)] text-white' : k.soort === 'gevaar' ? 'border-2 border-red-300 bg-surface text-red-700' : 'border border-slate-300 bg-surface'
    }`;

  return (
    <div className="space-y-4" data-afstand>
      <div className="rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm">
        <div className="text-sm text-slate-500">
          {t.spel} · code <span className="font-mono">{t.code}</span>
        </div>
        <div className="truncate font-semibold">{t.titel}</div>
        {(t.kop || klok) && (
          <div className="mt-2 flex items-center gap-3">
            {t.kop && <span className="text-xl font-bold">{t.kop}</span>}
            {klok && <span className="ml-auto rounded-lg bg-slate-100 px-2 py-1 font-mono text-xl font-bold">⏱ {klok}</span>}
          </div>
        )}
        {t.info?.map((i) => (
          <p key={i} className="mt-1 text-slate-700">
            {i}
          </p>
        ))}
      </div>

      {t.pauze !== null && (
        <button
          type="button"
          disabled={verstuurd === PAUZE || verstuurd === VERDER}
          onClick={() => void stuur({ id: t.pauze ? VERDER : PAUZE })}
          className={`w-full cursor-pointer rounded-2xl px-4 py-5 text-2xl font-black shadow-md disabled:opacity-60 ${t.pauze ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-amber-950'}`}
        >
          {t.pauze ? '▶ Verder' : '⏸ Pauze'}
        </button>
      )}

      {t.knoppen && t.knoppen.length > 0 && (
        <div className="space-y-2">
          {t.knoppen.map((k) => (
            <button key={k.id} type="button" disabled={verstuurd === k.id} onClick={() => void stuur(k)} className={knopStijl(k)}>
              {k.tekst}
            </button>
          ))}
        </div>
      )}

      {t.rijen && t.rijen.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-surface p-3 shadow-sm">
          {t.rijenTitel && <h2 className="mb-2 font-semibold">{t.rijenTitel}</h2>}
          <ul className="divide-y divide-slate-100">
            {t.rijen.map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-2" data-afstand-rij>
                <span className="min-w-0 flex-1 break-words">{r.tekst}</span>
                {r.knoppen.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    disabled={verstuurd === k.id}
                    onClick={() => void stuur(k)}
                    className={`shrink-0 cursor-pointer rounded-lg px-3 py-2 font-semibold disabled:opacity-50 ${k.soort === 'primair' ? 'bg-[var(--accent)] text-white' : k.soort === 'gevaar' ? 'bg-red-600 text-white' : 'bg-slate-100'}`}
                  >
                    {k.tekst}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
