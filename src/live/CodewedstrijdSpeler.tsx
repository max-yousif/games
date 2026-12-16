import { useEffect, useState, type ReactNode } from 'react';
import { CodeVeld } from '../components/CodeVeld';
import { VraagTekst } from '../components/VraagFiguur';
import { Button } from '../components/ui';
import { tijdTekst } from '../lib/exportResults';
import { leesCodeBeloning } from './codewedstrijd';
import { foutTekst } from './Invoer';
import type { LiveAntwoord, LiveBackend, LiveSessie, PubliekeVraag } from './types';
import { isGepauzeerd } from './Pauze';

/** Langer kan niet (de server bewaart hoogstens 2000 tekens per antwoord). */
const MAX = 2000;

const kladSleutel = (sessieId: string, spelerId: string, nr: number) => `klasspelen.code.${sessieId}.${spelerId}.${nr}`;
function leesKlad(sleutel: string): string | null {
  try {
    return localStorage.getItem(sleutel);
  } catch {
    return null;
  }
}

/** Codewedstrijd op de laptop: de opdrachten, de code en wat de tests ervan vonden. */
export function CodewedstrijdSpeler({ be, sessie, antwoorden, spelerId, nieuwSpel }: { be: LiveBackend; sessie: LiveSessie; antwoorden: LiveAntwoord[]; spelerId: string | null; nieuwSpel: ReactNode }) {
  const opdrachten = sessie.vragen ?? [];
  const eigen = antwoorden.filter((a) => a.spelerId === spelerId);
  const opgelost = (nr: number) => eigen.some((a) => a.vraagNr === nr && a.juist);
  const [nr, setNr] = useState(() => Math.max(0, opdrachten.findIndex((_, i) => !opgelost(i))));
  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => !isGepauzeerd() && setNu(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const verstreken = sessie.vraagStart ? Math.max(0, nu - new Date(sessie.vraagStart).getTime()) : 0;
  const resterend = sessie.timer ? Math.max(0, sessie.timer * 1000 - verstreken) : null;
  const aantal = opdrachten.filter((_, i) => opgelost(i)).length;

  if (sessie.status === 'einde') {
    const rij = sessie.stand.findIndex((r) => r.id === spelerId);
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-surface p-8 text-center shadow-sm">
        <div className="text-6xl">{rij === 0 ? '🏆' : '🐍'}</div>
        <h1 className="mt-3 text-3xl font-bold">{rij >= 0 ? `Je eindigde op plaats ${rij + 1}!` : 'Einde!'}</h1>
        <p className="mt-2 text-xl">
          {aantal} van {opdrachten.length} opdrachten opgelost
        </p>
        {nieuwSpel}
      </div>
    );
  }

  const v = opdrachten[nr];
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4" data-codewedstrijd>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xl font-semibold">🐍 Codewedstrijd</span>
        <span className="text-slate-600" data-opgelost>
          {aantal} / {opdrachten.length} opgelost
        </span>
        {resterend !== null && <span className={`ml-auto font-mono text-xl font-bold ${resterend < 60000 ? 'text-red-700' : ''}`}>⏱ {tijdTekst(resterend)}</span>}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Opdrachten">
        {opdrachten.map((_, i) => {
          const ok = opgelost(i);
          const fout = !ok && eigen.some((a) => a.vraagNr === i && a.juist === false);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={i === nr}
              onClick={() => setNr(i)}
              className={`min-w-12 cursor-pointer rounded-lg border-2 px-3 py-1.5 font-semibold ${i === nr ? 'border-[var(--accent)]' : 'border-transparent'} ${ok ? 'bg-emerald-100 text-emerald-800' : fout ? 'bg-red-50 text-red-700' : 'bg-surface text-slate-700 shadow-sm'}`}
            >
              {i + 1} {ok ? '✓' : fout ? '✗' : ''}
            </button>
          );
        })}
      </div>
      {v && spelerId && <Opdracht key={nr} be={be} sessie={sessie} v={v} nr={nr} spelerId={spelerId} pogingen={eigen.filter((a) => a.vraagNr === nr)} onVolgende={nr + 1 < opdrachten.length ? () => setNr(nr + 1) : undefined} />}
    </div>
  );
}

function Opdracht({
  be,
  sessie,
  v,
  nr,
  spelerId,
  pogingen,
  onVolgende,
}: {
  be: LiveBackend;
  sessie: LiveSessie;
  v: PubliekeVraag;
  nr: number;
  spelerId: string;
  pogingen: LiveAntwoord[];
  onVolgende?: () => void;
}) {
  const sleutel = kladSleutel(sessie.id, spelerId, nr);
  const laatste = [...pogingen].sort((a, b) => a.tijdMs - b.tijdMs).at(-1);
  // De code: wat de leerling al typte (ook na herladen), anders de laatste inzending of de startcode.
  const [code, setCode] = useState(() => leesKlad(sleutel) ?? laatste?.antwoord ?? v.code?.start ?? '');
  const [fout, setFout] = useState<string | null>(null);
  const [verstuurd, setVerstuurd] = useState(false);
  const zet = (c: string) => {
    setCode(c);
    try {
      localStorage.setItem(sleutel, c);
    } catch {
      // geen opslag
    }
  };
  const opgelost = pogingen.some((a) => a.juist);
  const wacht = verstuurd || laatste?.juist === null;
  useEffect(() => {
    if (laatste && laatste.juist !== null) setVerstuurd(false);
  }, [laatste]);
  const b = laatste && laatste.juist !== null ? leesCodeBeloning(laatste.beloning) : null;
  const voorbeelden = v.code?.voorbeelden ?? [];

  async function indienen() {
    setFout(null);
    setVerstuurd(true);
    try {
      await be.antwoord(sessie.id, nr, code);
    } catch (e) {
      setVerstuurd(false);
      setFout(foutTekst(e));
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl bg-surface p-5 shadow-sm">
        <VraagTekst vraag={v} className="text-lg leading-snug" />
        {voorbeelden.length > 0 && (
          <div>
            <div className="text-sm font-semibold text-slate-600">Voorbeelden</div>
            <ul className="mt-1 space-y-1 font-mono text-sm">
              {voorbeelden.map((t, i) => (
                <li key={i} className="rounded-lg bg-slate-100 px-3 py-1.5">
                  {v.code?.functie}({t.invoer}) → {t.verwacht}
                </li>
              ))}
            </ul>
          </div>
        )}
        {!!v.code?.verborgen && <p className="text-sm text-slate-500">+ {v.code.verborgen} verborgen tests</p>}
      </div>
      <div className="space-y-3">
        <CodeVeld label="Jouw code" rijen={12} waarde={code} onChange={zet} placeholder={`def ${v.code?.functie ?? 'functie'}(…):\n    `} />
        {code.length > MAX && <p className="text-sm text-red-700">Je code is te lang ({code.length} van {MAX} tekens).</p>}
        <div className="flex flex-wrap items-center gap-3">
          {opgelost ? (
            <>
              <span className="text-lg font-semibold text-emerald-700">✅ Opgelost!</span>
              {onVolgende && (
                <Button variant="primary" onClick={onVolgende}>
                  Volgende opdracht ▶
                </Button>
              )}
            </>
          ) : (
            <Button variant="primary" disabled={wacht || !code.trim() || code.length > MAX || sessie.status !== 'bezig'} onClick={() => void indienen()}>
              ▶ Testen en indienen
            </Button>
          )}
          {wacht && !opgelost && <span className="text-slate-600">⏳ De laptop van je leerkracht test je code…</span>}
        </div>
        {fout && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{fout}</p>}
        {b && !wacht && (
          <div className="space-y-1 font-mono text-sm" data-testuitslag>
            {b.fout && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{b.fout}</p>}
            {/* Kon de code niet lopen (syntaxfout, te lang ...), dan zegt de fout genoeg. */}
            {!b.fout && b.r.map((r, i) => (
              <p key={i} className={`rounded-lg px-3 py-1.5 ${r.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
                {r.ok ? '✓' : '✗'} {v.code?.functie}({voorbeelden[i]?.invoer}) → {voorbeelden[i]?.verwacht}
                {!r.ok && (r.fout ? ` · ${r.fout}` : r.kreeg !== undefined ? ` · jouw functie gaf ${r.kreeg}` : '')}
              </p>
            ))}
            {!b.fout && b.v.van > 0 && (
              <p className={`rounded-lg px-3 py-1.5 ${b.v.ok === b.v.van ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
                {b.v.ok === b.v.van ? '✓' : '✗'} Verborgen tests: {b.v.ok} van {b.v.van} geslaagd
              </p>
            )}
            {b.u && <pre className="rounded-lg bg-slate-100 px-3 py-2 whitespace-pre-wrap text-slate-700">{b.u}</pre>}
          </div>
        )}
      </div>
    </div>
  );
}
