import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RichText } from '../components/RichText';
import { VraagWeergave } from '../components/VraagWeergave';
import { bomAntwoord, bomOverslaan, bomTijd, bomVragenOver, ontploffing, OVERSLAAN_STRAF_MS } from '../lib/bom';
import { speel, useMuziek } from '../lib/geluid';
import { juistAntwoord } from '../lib/questions';
import { korteNaamVan, volgendeVraag } from '../lib/session';
import type { Sessie, Vraag } from '../lib/types';
import { isKeuzeVraag, keuzeOpties, LETTERS } from '../lib/vraagtypes';

export type BomFase = 'klaar' | 'tikt' | 'pauze' | 'boem';
type Fase = BomFase;

/** Spelen op de laptops: de uitslag van het team komt van de laptops (sleutel = aantal beurten bij de vraag). */
export interface BomLaptop {
  uitslag: { sleutel: number; juist: boolean; overgeslagen?: boolean } | null;
  status?: ReactNode;
  onFase: (fase: BomFase, vraag: Vraag | null, sleutel: number) => void;
  /** Live spel gepauzeerd: de bom en de straftijd staan stil. */
  pauze?: boolean;
}

/**
 * Bom doorgeven op het bord. De verborgen tijd loopt enkel tijdens een ronde (niet bij pauze); hoe
 * dichter bij de ontploffing, hoe sneller de bom tikt.
 * Sneltoetsen: spatie = start / antwoord tonen, J = juist, F = fout, P = pauze, A-D = keuze.
 */
export function BomSpel({ sessie, onUpdate, laptop }: { sessie: Sessie; onUpdate: (s: Sessie) => void; laptop?: BomLaptop }) {
  // De bom is de muziek: geen achtergrondmuziek.
  useMuziek(null);
  const bom = sessie.bom!;
  const team = sessie.teams[bom.houder];
  const kort = korteNaamVan(sessie);
  const [fase, setFase] = useState<Fase>('klaar');
  const [getoond, setGetoond] = useState(false);
  const [gekozenOptie, setGekozenOptie] = useState<number | null>(null);
  const [uitkomst, setUitkomst] = useState<boolean | null>(null);
  // Op de laptops overgeslagen: resterende straftijd (ms) voor de volgende vraag; de bom tikt verder.
  const [straf, setStraf] = useState<number | null>(null);
  // Het team dat getroffen werd bij de laatste ontploffing.
  const [geraakt, setGeraakt] = useState<string | null>(null);
  const faseRef = useRef(fase);
  faseRef.current = fase;
  const vraag = volgendeVraag(sessie);
  const over = bomVragenOver(sessie);
  // Verborgen tijd: totaal en resterend (ms), enkel op deze laptop.
  const totaal = useRef(bomTijd(bom.tijd));
  const rest = useRef(totaal.current);
  const [deel, setDeel] = useState(1);
  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;

  // Klok en tikken: van 1 tik per seconde naar 7 per seconde vlak voor de ontploffing.
  const stil = !!laptop?.pauze;
  useEffect(() => {
    if (fase !== 'tikt' || stil) return;
    let vorige = Date.now();
    let volgendeTik = 0;
    const id = window.setInterval(() => {
      const nu = Date.now();
      rest.current -= nu - vorige;
      vorige = nu;
      if (rest.current <= 0) {
        window.clearInterval(id);
        setFase('boem');
        setGeraakt(sessieRef.current.teams[sessieRef.current.bom!.houder].naam);
        speel('boem');
        onUpdate(ontploffing(sessieRef.current));
        return;
      }
      setDeel(rest.current / totaal.current);
      if (nu >= volgendeTik) {
        speel('lont');
        volgendeTik = nu + 140 + (860 * rest.current) / totaal.current;
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [fase, stil, onUpdate]);

  function nieuweRonde() {
    totaal.current = bomTijd(bom.tijd);
    rest.current = totaal.current;
    setDeel(1);
    setGetoond(false);
    setGekozenOptie(null);
    setUitkomst(null);
    setFase('tikt');
    speel('start');
  }

  function antwoord(juist: boolean) {
    if (!vraag || fase !== 'tikt' || uitkomst !== null) return;
    setUitkomst(juist);
    speel(juist ? 'juist' : 'fout');
    // Even tonen, dan de volgende vraag (bij juist voor het volgende team).
    window.setTimeout(() => {
      // Intussen ontploft? Dan telt het antwoord niet meer.
      if (faseRef.current === 'boem') return;
      onUpdate(bomAntwoord(sessieRef.current, vraag, juist));
      setGetoond(false);
      setGekozenOptie(null);
      setUitkomst(null);
    }, juist ? 900 : 1300);
  }

  // Op de laptops: de fase en de vraag doorgeven, en de uitslag van het team verwerken.
  const sleutel = sessie.beurten.length;
  const onFase = laptop?.onFase;
  useEffect(() => onFase?.(fase, fase === 'tikt' ? vraag : null, sleutel), [onFase, fase, vraag, sleutel]);
  const laptopUitslag = laptop?.uitslag;
  const verwerkt = useRef<object | null>(null);
  useEffect(() => {
    if (!laptopUitslag || laptopUitslag.sleutel !== sleutel || fase !== 'tikt' || verwerkt.current === laptopUitslag) return;
    verwerkt.current = laptopUitslag;
    if (laptopUitslag.overgeslagen) {
      speel('fout');
      setStraf(OVERSLAAN_STRAF_MS);
    } else antwoord(laptopUitslag.juist);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laptopUitslag, sleutel, fase]);

  // Straftijd na overslaan: telt enkel af terwijl de bom tikt; daarna een andere vraag.
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  const strafLoopt = straf !== null && straf > 0 && fase === 'tikt' && !stil;
  useEffect(() => {
    if (!strafLoopt) return;
    const id = window.setInterval(() => setStraf((x) => (x === null ? x : x - 250)), 250);
    return () => window.clearInterval(id);
  }, [strafLoopt]);
  useEffect(() => {
    if (straf === null || straf > 0 || fase !== 'tikt') return;
    setStraf(null);
    const v = volgendeVraag(sessieRef.current);
    if (v) onUpdateRef.current(bomOverslaan(sessieRef.current, v));
  }, [straf, fase]);

  function kiesOptie(i: number) {
    if (!vraag || fase !== 'tikt' || getoond) return;
    setGekozenOptie(i);
    setGetoond(true);
    antwoord(i === vraag.juisteOptie);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        if (fase === 'klaar' || fase === 'boem') nieuweRonde();
        else if (fase === 'tikt' && !getoond && !laptop) setGetoond(true);
      } else if (k === 'p') setFase((f) => (f === 'tikt' ? 'pauze' : f === 'pauze' ? 'tikt' : f));
      else if (fase === 'tikt' && k === 'j') antwoord(true);
      else if (fase === 'tikt' && k === 'f') antwoord(false);
      else if (fase === 'tikt' && vraag && isKeuzeVraag(vraag) && !getoond && !laptop) {
        const i = LETTERS.toLowerCase().indexOf(k);
        if (i >= 0 && i < keuzeOpties(vraag).length) kiesOptie(i);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });


  return (
    <div className="flex min-h-0 flex-1 gap-6 px-6 pb-6">
      <div className="flex min-w-0 flex-1 flex-col rounded-3xl bg-surface p-8 shadow-sm">
        <div className="flex items-center gap-5">
          <div
            className={`text-8xl ${fase === 'tikt' ? 'animate-pulse' : ''}`}
            style={fase === 'tikt' ? { animationDuration: `${0.25 + deel * 1.5}s` } : undefined}
            aria-hidden
          >
            💣
          </div>
          <div className="min-w-0">
            <div className="text-lg text-slate-500">De bom ligt bij</div>
            <div className="text-5xl font-bold" style={{ color: team.kleur }}>
              {team.naam}
            </div>
            {/* Wie in het team zit: altijd zichtbaar, anders onthoudt niemand het. */}
            {team.leerlingen.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2" data-teamleden>
                {team.leerlingen.map((l) => (
                  <span key={l.id} className="rounded-full px-3 py-1 text-xl font-semibold text-white" style={{ background: team.kleur }}>
                    {kort(l.naam)}
                  </span>
                ))}
              </div>
            )}
          </div>
          {fase === 'tikt' && (
            <button type="button" onClick={() => setFase('pauze')} className="ml-auto rounded-xl bg-slate-100 px-4 py-2 text-lg hover:bg-slate-200">
              ⏸ Pauze <span className="text-sm opacity-60">(P)</span>
            </button>
          )}
        </div>

        {fase === 'klaar' && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="max-w-xl text-xl text-slate-600">
              Juist = bom doorgeven. Fout = nieuwe vraag, de bom tikt verder. De minste ontploffingen wint.
            </p>
            <button type="button" onClick={nieuweRonde} className="mt-6 rounded-2xl bg-red-600 px-10 py-4 text-3xl font-bold text-white hover:bg-red-500">
              🔥 Steek de lont aan <span className="text-base opacity-70">(spatie)</span>
            </button>
          </div>
        )}

        {fase === 'pauze' && (
          <div className="flex flex-1 flex-col items-center justify-center">
            <div className="text-4xl font-bold">⏸ Gepauzeerd</div>
            <button type="button" onClick={() => setFase('tikt')} className="mt-6 rounded-2xl bg-[var(--accent)] px-8 py-3 text-2xl font-semibold text-white">
              ▶ Verder <span className="text-base opacity-70">(P)</span>
            </button>
          </div>
        )}

        {fase === 'boem' && (
          <div className="pop flex flex-1 flex-col items-center justify-center text-center">
            <div className="text-9xl">💥</div>
            <div className="mt-2 text-5xl font-black text-red-600">BOEM!</div>
            {geraakt && <div className="mt-3 text-3xl font-semibold">De bom ontplofte bij {geraakt}!</div>}
            <div className="mt-2 text-xl text-slate-600">{team.naam} begint de volgende ronde.</div>
            <button type="button" onClick={nieuweRonde} className="mt-6 rounded-2xl bg-red-600 px-10 py-4 text-2xl font-bold text-white hover:bg-red-500">
              🔥 Volgende ronde <span className="text-base opacity-70">(spatie)</span>
            </button>
          </div>
        )}

        {fase === 'tikt' && straf !== null && (
          <div className="flex flex-1 flex-col items-center justify-center text-center" data-straf>
            <div className="text-7xl">⏭</div>
            <div className="mt-2 text-4xl font-bold text-red-600">Overgeslagen!</div>
            <div className="mt-2 font-mono text-3xl">{Math.ceil(straf / 1000)} s straftijd</div>
          </div>
        )}

        {fase === 'tikt' && vraag && straf === null && (
          <div className="mt-6 flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <VraagWeergave vraag={vraag} groot getoond={getoond} gekozenOptie={gekozenOptie} onKiesOptie={isKeuzeVraag(vraag) && !laptop ? kiesOptie : undefined} />
              {getoond && !isKeuzeVraag(vraag) && (
                <div className="pop mt-6 rounded-2xl border-2 border-emerald-400 bg-emerald-50 px-6 py-4">
                  <div className="text-sm font-semibold tracking-wide text-emerald-700 uppercase">Antwoord</div>
                  <RichText text={juistAntwoord(vraag)} className="mt-1 text-3xl font-semibold" />
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {laptop && uitkomst === null && laptop.status}
              {uitkomst !== null ? (
                <span className={`pop text-3xl font-bold ${uitkomst ? 'text-emerald-600' : 'text-red-600'}`}>
                  {uitkomst ? '✓ Juist! De bom gaat door…' : '✗ Fout! Nieuwe vraag…'}
                </span>
              ) : laptop ? (
                <span className="ml-auto flex gap-2 text-sm">
                  <button type="button" onClick={() => antwoord(true)} className="rounded-lg bg-slate-100 px-3 py-1.5 hover:bg-emerald-100" title="Toch juist (J)">
                    ✓
                  </button>
                  <button type="button" onClick={() => antwoord(false)} className="rounded-lg bg-slate-100 px-3 py-1.5 hover:bg-red-100" title="Toch fout (F)">
                    ✗
                  </button>
                </span>
              ) : !getoond ? (
                <button type="button" onClick={() => setGetoond(true)} className="rounded-xl bg-gray-800 px-8 py-3 text-xl font-semibold text-white hover:bg-gray-700">
                  Toon antwoord <span className="text-sm opacity-60">(spatie)</span>
                </button>
              ) : (
                gekozenOptie === null && (
                  <>
                    <button type="button" onClick={() => antwoord(true)} className="rounded-xl bg-emerald-600 px-8 py-3 text-xl font-semibold text-white hover:bg-emerald-500">
                      ✓ Juist <span className="text-sm opacity-70">(J)</span>
                    </button>
                    <button type="button" onClick={() => antwoord(false)} className="rounded-xl bg-red-600 px-8 py-3 text-xl font-semibold text-white hover:bg-red-500">
                      ✗ Fout <span className="text-sm opacity-70">(F)</span>
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="w-72 shrink-0 space-y-3">
        <div className="rounded-2xl bg-surface px-4 py-3 text-center shadow-sm">
          <div className="text-sm text-slate-500">Nog te stellen</div>
          <div className="font-mono text-3xl font-bold">
            {over} <span className="text-base font-normal text-slate-500">van {sessie.vraagVolgorde.length} vragen</span>
          </div>
        </div>
        {sessie.teams.map((t, i) => {
          const n = bom.ontploffingen[i];
          return (
            <div
              key={i}
              className={`rounded-2xl border-4 bg-surface px-4 py-3 transition ${i === bom.houder ? 'scale-[1.03] shadow-lg' : ''}`}
              style={{ borderColor: i === bom.houder ? t.kleur : 'transparent' }}
            >
              <div className="truncate text-xl font-bold" style={{ color: t.kleur }}>
                {i === bom.houder && '💣 '}
                {t.naam}
              </div>
              <div className="mt-1 flex items-center justify-between text-lg">
                <span aria-label={`${n} keer ontploft`}>{n > 0 ? '💥'.repeat(Math.min(n, 8)) + (n > 8 ? ` ×${n}` : '') : <span className="text-slate-400">nog geen ontploffing</span>}</span>
                <span className="font-mono font-bold">{n}</span>
              </div>
            </div>
          );
        })}
      </aside>
    </div>
  );
}

