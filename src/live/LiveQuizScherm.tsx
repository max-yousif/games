import type { ReactNode } from 'react';
import { RichText } from '../components/RichText';
import { AfsluitKnoppen } from '../components/AfsluitKnoppen';
import { Button } from '../components/ui';
import { exporteerSessie } from '../lib/exportResults';
import { korteNaamVan, resultatenPerLeerling } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { isKeuzeVraag, keuzeOpties, LETTERS } from '../lib/vraagtypes';
import { type AntwoordGroep, antwoordWeergave, groepeerAntwoorden, oplossingVan, publiekeVraag, schermNaam, type TussenstandRij } from './logic';
import type { LiveAntwoord, LiveSpeler } from './types';

/** Het juiste antwoord, hoe de klas antwoordde (afwijkende antwoorden goed- of afkeuren) en de tussenstand. */
export function Antwoorden({
  vraag,
  antwoorden,
  spelers,
  stand,
  rechts,
  bezig,
  onZetGroep,
}: {
  vraag: Vraag;
  antwoorden: LiveAntwoord[];
  spelers: LiveSpeler[];
  stand: TussenstandRij[];
  /** In de plaats van de tussenstand (bv. de levens bij de laatste overblijver). */
  rechts?: ReactNode;
  bezig: boolean;
  onZetGroep: (g: AntwoordGroep, juist: boolean) => void;
}) {
  const naam = (id: string) => {
    const s = spelers.find((x) => x.id === id);
    return s ? schermNaam(s) : '?';
  };
  const publiek = publiekeVraag(vraag);
  const juistAantal = antwoorden.filter((a) => a.juist).length;
  const opl = oplossingVan(vraag);

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div className="space-y-4">
        <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-6 py-4">
          <div className="text-sm font-semibold tracking-wide text-emerald-700 uppercase">Antwoord</div>
          <RichText text={opl.antwoord} className="text-3xl font-semibold" />
          {opl.uitleg && <RichText text={opl.uitleg} className="mt-2 text-lg text-slate-700" />}
        </div>
        <div className="text-xl font-semibold">
          {juistAantal} van {antwoorden.length} juist
        </div>
        {isKeuzeVraag(vraag) ? (
          <div className="space-y-2">
            {keuzeOpties(vraag).map((o, i) => {
              const n = antwoorden.filter((a) => a.antwoord === String(i)).length;
              const juist = i === vraag.juisteOptie;
              return (
                <div key={i} className="flex items-center gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${juist ? 'bg-emerald-600' : 'bg-slate-400'}`}>{LETTERS[i]}</span>
                  <div className="relative h-12 flex-1 overflow-hidden rounded-xl bg-surface">
                    <div className={`h-full transition-all ${juist ? 'bg-emerald-300' : 'bg-slate-200'}`} style={{ width: `${antwoorden.length ? (n / antwoorden.length) * 100 : 0}%` }} />
                    <div className="absolute inset-0 flex items-center px-4 text-xl">
                      <RichText text={o} />
                    </div>
                  </div>
                  <span className="w-10 text-right font-mono text-2xl font-bold">{n}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {groepeerAntwoorden(antwoorden).map((g) => (
              <div key={g.sleutel} className={`flex items-center gap-3 rounded-xl border-2 bg-surface px-4 py-2 ${g.juist ? 'border-emerald-400' : 'border-red-200'}`}>
                <span className="font-mono text-xl font-bold">{g.antwoorden.length}×</span>
                <div className="min-w-0 flex-1">
                  <RichText text={antwoordWeergave(publiek, g.tekst)} className="max-h-24 truncate overflow-hidden font-mono text-xl" beperkt />
                  <div className="truncate text-sm text-slate-500">{g.antwoorden.map((a) => naam(a.spelerId)).join(', ')}</div>
                </div>
                <button type="button" disabled={bezig} onClick={() => onZetGroep(g, true)} className={`rounded-lg px-3 py-1.5 text-lg ${g.juist ? 'bg-emerald-600 text-white' : 'bg-slate-100 hover:bg-emerald-100'}`}>
                  ✓
                </button>
                <button type="button" disabled={bezig} onClick={() => onZetGroep(g, false)} className={`rounded-lg px-3 py-1.5 text-lg ${g.juist === false ? 'bg-red-600 text-white' : 'bg-slate-100 hover:bg-red-100'}`}>
                  ✗
                </button>
              </div>
            ))}
            {antwoorden.length === 0 && <p className="text-slate-500">Niemand heeft geantwoord.</p>}
          </div>
        )}
      </div>
      {rechts ? (
        <div>{rechts}</div>
      ) : (
        <div>
          <div className="mb-2 text-xl font-semibold">Tussenstand</div>
          <ol className="space-y-1.5">
            {stand.slice(0, 10).map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl bg-surface px-4 py-2 text-lg shadow-sm">
                <span className="w-8 font-bold text-slate-400">{r.plaats}.</span>
                <Beweging verschil={r.verschil} />
                <span className="flex-1 truncate font-medium">{r.naam}</span>
                {r.erbij > 0 && <span className="text-sm font-semibold text-emerald-600">+{r.erbij}</span>}
                <span className="font-mono font-bold">{r.punten}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/** Pijltje: gestegen (groen), gedaald (rood) of gelijk gebleven. */
function Beweging({ verschil }: { verschil: number | null }) {
  if (verschil === null) return null;
  if (verschil > 0) return <span className="pop w-10 text-sm font-bold text-emerald-600">▲{verschil}</span>;
  if (verschil < 0) return <span className="pop w-10 text-sm font-bold text-red-600">▼{-verschil}</span>;
  return <span className="w-10 text-sm text-slate-400">–</span>;
}

/** Volledige tussenstand na een vraag: plaats, wie gestegen of gedaald is, punten erbij en totaal. */
export function TussenstandScherm({ rijen, nr, aantal }: { rijen: TussenstandRij[]; nr: number; aantal: number }) {
  const max = Math.max(1, ...rijen.map((r) => r.punten));
  const stijger = rijen.filter((r) => (r.verschil ?? 0) > 0).sort((a, b) => b.verschil! - a.verschil!)[0];
  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="mb-4 flex flex-wrap items-baseline gap-3">
        <h2 className="text-3xl font-bold">📊 Tussenstand</h2>
        <span className="text-lg text-slate-500">
          na vraag {nr + 1} van {aantal}
        </span>
        {stijger && <span className="pop ml-auto rounded-full bg-emerald-100 px-4 py-1 text-lg font-semibold text-emerald-800">🚀 Grootste stijger: {stijger.naam} (▲{stijger.verschil})</span>}
      </div>
      <ol className="space-y-2">
        {rijen.map((r, i) => (
          <li key={r.id} className="pop relative flex items-center gap-4 overflow-hidden rounded-2xl bg-surface px-5 py-3 text-2xl shadow-sm" style={{ animationDelay: `${Math.min(i, 15) * 0.04}s` }}>
            <span className="absolute inset-y-0 left-0 bg-[var(--accent-soft)] transition-all duration-700" style={{ width: `${(r.punten / max) * 100}%` }} aria-hidden />
            <span className="relative w-10 font-bold text-slate-500">{r.plaats <= 3 ? ['🥇', '🥈', '🥉'][r.plaats - 1] : `${r.plaats}.`}</span>
            <span className="relative">
              <Beweging verschil={r.verschil} />
            </span>
            <span className="relative flex-1 truncate font-semibold">{r.naam}</span>
            {r.erbij > 0 ? <span className="relative text-lg font-semibold text-emerald-600">+{r.erbij}</span> : <span className="relative text-lg text-slate-400">+0</span>}
            <span className="relative w-24 text-right font-mono font-bold">{r.punten}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Eindstand: podium, alle resultaten, export en afsluiten. Werkt ook zonder server (na afsluiten). */
export function LiveEinde({ sessie, stand, onAfsluiten, onBewaar, onVerwijder }: { sessie: Sessie; stand?: { naam: string; punten: number; toon?: string }[]; onAfsluiten?: () => Promise<void>; onBewaar: () => void; onVerwijder: () => void }) {
  const rijen = resultatenPerLeerling(sessie);
  const kort = korteNaamVan(sessie);
  const ranking =
    stand ??
    [...rijen]
      .filter((r) => r.naam !== '(hele team)')
      .map((r) => ({ ...r, naam: sessie.live?.bijnamen?.[r.naam] ?? kort(r.naam) }))
      .sort((a, b) => b.punten - a.punten);
  const podium = ranking.slice(0, 3);
  return (
    <div className="mx-auto w-full max-w-5xl py-6">
      <div className="text-center text-6xl">🏆</div>
      <div className="mt-6 flex items-end justify-center gap-4">
        {[1, 0, 2].map(
          (i) =>
            podium[i] && (
              <div key={i} className="pop flex w-56 flex-col items-center" style={{ animationDelay: `${(2 - i) * 0.15}s` }}>
                <div className="text-4xl">{['🥇', '🥈', '🥉'][i]}</div>
                <div className="mt-1 text-center text-xl font-bold">{podium[i].naam}</div>
                <div className="font-mono text-2xl">{'toon' in podium[i] && podium[i].toon ? podium[i].toon : podium[i].punten}</div>
                <div className={`mt-2 w-full rounded-t-xl bg-[var(--accent)] ${['h-32', 'h-20', 'h-12'][i]}`} />
              </div>
            ),
        )}
      </div>
      <table className="mt-8 w-full overflow-hidden rounded-xl bg-surface text-left shadow-sm">
        <thead className="bg-slate-100 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-2">Leerling</th>
            <th className="px-4 py-2 text-right">Beantwoord</th>
            <th className="px-4 py-2 text-right">Juist</th>
            <th className="px-4 py-2 text-right">Punten</th>
          </tr>
        </thead>
        <tbody>
          {[...rijen]
            .sort((a, b) => b.punten - a.punten || a.naam.localeCompare(b.naam, 'nl'))
            .map((r) => (
              <tr key={r.naam} className={`border-t border-slate-100 ${r.beurten === 0 ? 'text-slate-400' : ''}`}>
                <td className="px-4 py-2 font-medium" title={sessie.live?.bijnamen?.[r.naam] ? r.naam : undefined}>
                  {sessie.live?.bijnamen?.[r.naam] ?? kort(r.naam)}
                </td>
                <td className="px-4 py-2 text-right">
                  {r.beurten} / {sessie.vraagVolgorde.length}
                </td>
                <td className="px-4 py-2 text-right text-emerald-700">{r.juist}</td>
                <td className="px-4 py-2 text-right font-mono">{r.punten}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="primary" onClick={() => exporteerSessie(sessie)}>
          ⬇ Resultaten exporteren (Excel)
        </Button>
        <AfsluitKnoppen serverWissen={onAfsluiten} onBewaar={onBewaar} onVerwijder={onVerwijder} />
      </div>
    </div>
  );
}
