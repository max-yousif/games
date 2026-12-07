import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RichText } from '../components/RichText';
import { tijdTekst } from '../lib/exportResults';
import { speel } from '../lib/geluid';
import { Blokje } from './Blokje';
import { ACTIE_BASIS } from './codekraker';
import { Beantwoord, foutTekst } from './Invoer';
import { basisUiterlijk, checkpointOnder, eindGoud, WEG_ACTIE, WEG_MS, WEG_STRAF, kwadraatVraag, GELUID_EFFECT, goudNu, huidigNiveau, isCheckpoint, juistBij, klimmerUit, koopbaarVanaf, REEKS, titelVan, volgendCheckpoint, volgendNiveau, zichtbaarVoor, type Plek } from './kwadratentoren';
import type { LiveAntwoord, LiveBackend, LiveSessie } from './types';

// Het horloge staat bij de accessoires, maar kan samen met een voorwerp in de hand.
const groep = (p: Plek): Plek => (p === 'pols' ? 'voorwerp' : p);
const PLEKKEN: { plek: Plek; naam: string }[] = [
  { plek: 'shirt', naam: '👕 Shirts' },
  { plek: 'jas', naam: '🧥 Jassen' },
  { plek: 'haar', naam: '💇 Kapsels' },
  { plek: 'haarkleur', naam: '🎨 Haarkleur' },
  { plek: 'hoed', naam: '🎩 Hoeden' },
  { plek: 'gezicht', naam: '😎 Gezichten' },
  { plek: 'voorwerp', naam: '🎁 Accessoires' },
  { plek: 'huisdier', naam: '🐍 Huisdieren' },
  { plek: 'spoor', naam: '✨ Sporen' },
  { plek: 'dans', naam: '💃 Dansjes (bij een checkpoint)' },
  { plek: 'geluid', naam: '🔊 Geluid bij een checkpoint (ook op het bord)' },
  { plek: 'titel', naam: '🏷️ Titels' },
];

const DANS_ICOON: Record<string, string> = { 'dans-sinus': '🌊', 'dans-dab': '💪', 'dans-rondje': '🔄', 'dans-absolute': '🙌' };

/** Kwadratentoren op de laptop: het eigen poppetje, de vraag en de winkel. */
export function KwadratentorenSpeler({ be, sessie, antwoorden, spelerId, nieuwSpel }: { be: LiveBackend; sessie: LiveSessie; antwoorden: LiveAntwoord[]; spelerId: string | null; nieuwSpel: ReactNode }) {
  const [fout, setFout] = useState<string | null>(null);
  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const eigen = useMemo(() => antwoorden.filter((a) => a.spelerId === spelerId), [antwoorden, spelerId]);
  // De gouden minuten die de leerkracht zelf startte (de automatische zitten in de spelregels).
  const goud = [...(sessie.oplossing?.kwadraat?.goud ?? []), ...eindGoud(sessie.timer)];
  const goudSleutel = JSON.stringify(goud ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const k = useMemo(() => klimmerUit(eigen, goud ?? []), [eigen, goudSleutel]);
  const uiterlijk = basisUiterlijk(spelerId ?? '');
  const plaats = sessie.stand.findIndex((r) => r.id === spelerId) + 1;

  // Tijdens het spel: volledig scherm (bij de eerste klik, en opnieuw als het afgesloten werd) en
  // wie langer dan WEG_MS in een ander tabblad of programma zit, gaat WEG_STRAF platformen terug.
  const bezig = sessie.status === 'bezig';
  const [wegTot, setWegTot] = useState(0);
  const eigenRef = useRef(eigen);
  eigenRef.current = eigen;
  useEffect(() => {
    if (!bezig) return;
    const vol = () => {
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
    };
    document.addEventListener('pointerdown', vol);
    return () => document.removeEventListener('pointerdown', vol);
  }, [bezig]);
  useEffect(() => {
    if (!bezig || !spelerId) return;
    let wegSinds: number | null = null;
    const weg = () => {
      wegSinds ??= Date.now();
    };
    const terug = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus() || wegSinds === null) return;
      const duur = Date.now() - wegSinds;
      wegSinds = null;
      if (duur <= WEG_MS) return;
      const nr = eigenRef.current.reduce((m, a) => Math.max(m, a.vraagNr), ACTIE_BASIS - 1) + 1;
      setWegTot(Date.now() + 4000);
      speel('fout');
      void be.antwoord(sessie.id, nr, WEG_ACTIE).catch(() => undefined);
    };
    const zicht = () => (document.visibilityState === 'hidden' ? weg() : terug());
    document.addEventListener('visibilitychange', zicht);
    window.addEventListener('blur', weg);
    window.addEventListener('focus', terug);
    return () => {
      document.removeEventListener('visibilitychange', zicht);
      window.removeEventListener('blur', weg);
      window.removeEventListener('focus', terug);
    };
  }, [bezig, spelerId, be, sessie.id]);

  // Geluid bij een sprong, een val of een checkpoint (een aankoop: meteen bij de klik).
  const sleutel = k.laatste ? `${k.laatste.soort}:${k.laatste.nr}` : '';
  const vorige = useRef(sleutel);
  // Een nieuw checkpoint: het dansje (als je er een kocht), een paar seconden.
  const [dansTot, setDansTot] = useState(0);
  useEffect(() => {
    if (sleutel && sleutel !== vorige.current && k.laatste) {
      // Bij een checkpoint het geluid dat je kocht (anders een fanfare).
      speel(k.laatste.soort === 'checkpoint' ? ((k.draagt.geluid && GELUID_EFFECT[k.draagt.geluid]) || 'fanfare') : k.laatste.soort === 'val' ? 'fout' : 'juist');
      if (k.laatste.soort === 'checkpoint') setDansTot(Date.now() + 2600);
    }
    vorige.current = sleutel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleutel]);
  // Een nieuw niveau van de winkel: even melden.
  const niveau = huidigNiveau(k.hoogste);
  const vorigNiveau = useRef(niveau);
  const [nieuwTot, setNieuwTot] = useState(0);
  useEffect(() => {
    if (niveau > vorigNiveau.current) setNieuwTot(Date.now() + 8000);
    vorigNiveau.current = niveau;
  }, [niveau]);

  if (sessie.status === 'einde') {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-surface p-8 text-center shadow-sm">
        <div className="flex justify-center">
          <Blokje {...uiterlijk} draagt={k.draagt} hoogte={160} />
        </div>
        <h1 className="mt-3 text-3xl font-bold">{plaats === 1 ? '🏆 Je staat bovenaan!' : 'Einde!'}</h1>
        <p className="mt-2 text-xl">
          Platform {k.hoogte}
          {plaats > 0 && ` · plaats ${plaats}`} · {k.juist} juist
        </p>
        {nieuwSpel}
      </div>
    );
  }
  if (sessie.status !== 'bezig') return <div className="rounded-2xl bg-surface p-6 text-center text-lg shadow-sm">Even wachten tot de toren opengaat…</div>;

  const vragenLijst = eigen.filter((a) => a.vraagNr < ACTIE_BASIS).sort((a, b) => a.vraagNr - b.vraagNr);
  const laatste = vragenLijst.at(-1);
  const nr = laatste ? laatste.vraagNr + 1 : 0;
  const wacht = laatste?.juist === null;
  const vragen = sessie.vragen ?? [];
  const v = vragen.length ? vragen[kwadraatVraag(spelerId ?? '', nr, vragen)] : null;
  const acties = eigen.filter((a) => a.vraagNr >= ACTIE_BASIS);
  const koopBezig = acties.some((a) => a.juist === null);
  const verstreken = sessie.vraagStart ? Math.max(0, nu - new Date(sessie.vraagStart).getTime()) : 0;
  const resterend = sessie.timer ? Math.max(0, sessie.timer * 1000 - verstreken) : null;
  const juistWas = laatste && laatste.juist === false ? juistBij(laatste) : null;
  const beweging = k.laatste?.soort === 'val' ? 'val' : k.laatste ? 'spring' : null;
  const goudBezig = goudNu(verstreken, goud ?? []);
  // Wie staat er net boven je (de stand is gerangschikt)?
  const mijnRij = sessie.stand.find((r) => r.id === spelerId);
  const boven = mijnRij ? [...sessie.stand].filter((r) => r.punten > mijnRij.punten).sort((a, b) => a.punten - b.punten)[0] : undefined;
  const winkel = zichtbaarVoor(k.hoogste);
  const volgende = volgendNiveau(k.hoogste);

  async function stuur(nummer: number, antwoord: string) {
    setFout(null);
    try {
      await be.antwoord(sessie.id, nummer, antwoord);
    } catch (e) {
      setFout(foutTekst(e));
    }
  }

  return (
    <div className="breed grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)_17rem]">
      {nu < wegTot && (
        <button
          type="button"
          className="pop fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 text-white"
          style={{ background: '#dc2626' }}
          onClick={() => setWegTot(0)}
          data-weg
        >
          <span className="text-7xl font-black tracking-tight">EY, TIS HIER TE DOEN!</span>
          <span className="font-mono text-9xl font-black">−{WEG_STRAF}</span>
          <span className="text-2xl font-semibold">platformen omdat je het spel verliet</span>
        </button>
      )}
      {/* Het eigen poppetje in de toren */}
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-gradient-to-b from-sky-300 to-orange-200 p-4 text-black shadow-sm" data-klimmer>
        <div className="flex w-full justify-between text-lg font-bold">
          <span data-munten>🥕 {k.munten}</span>
          {plaats > 0 && <span>#{plaats}</span>}
        </div>
        <Ladder hoogte={k.hoogte} />
        <span key={sleutel} className="inline-block">
          <Blokje {...uiterlijk} draagt={k.draagt} hoogte={120} beweging={beweging} dans={nu < dansTot ? k.draagt.dans : null} />
        </span>
        {titelVan(k.draagt) && <span className="rounded-full bg-amber-400 px-3 py-0.5 text-sm font-bold text-black">{titelVan(k.draagt)}</span>}
        <div className="w-full rounded-lg border-b-8 border-slate-500 bg-white/80 py-1 text-center text-xl font-black text-black" data-platform-nu>
          Platform {k.hoogte}
        </div>
        <div className="text-center text-sm text-black/70">
          🚩 checkpoint {checkpointOnder(k.hoogste)} · volgende {volgendCheckpoint(k.hoogste)}
        </div>
        <div className={`w-full rounded-lg px-2 py-1 text-center text-sm font-bold ${k.reeks >= REEKS ? 'bg-orange-500 text-white' : 'bg-white/60 text-black/70'}`} data-reeks>
          {k.reeks >= REEKS ? `🔥 ${k.reeks} op rij: +1 wortel per juist` : `🔥 ${k.reeks}/${REEKS} op rij`}
        </div>
        {mijnRij && (
          <div className="text-center text-sm font-semibold text-black/80" data-boven>
            {boven ? `Nog ${boven.punten - mijnRij.punten} tot ${boven.naam}` : '🥇 Jij staat bovenaan!'}
          </div>
        )}
        {resterend !== null && <div className={`font-mono text-xl font-bold ${resterend < 60000 ? 'text-red-700' : ''}`}>⏱ {tijdTekst(resterend)}</div>}
      </div>

      {/* De vraag */}
      <div className="space-y-3">
        {laatste && laatste.juist !== null && k.laatste && (
          <div className={`rounded-xl px-4 py-2 text-lg font-semibold ${laatste.juist ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`} data-feedback>
            {laatste.juist
              ? `${k.laatste.soort === 'checkpoint' ? `🚩 Checkpoint ${k.laatste.naar} = ${Math.sqrt(k.laatste.naar)}²!` : '✓ Juist! Een platform hoger.'} +${k.laatste.wortels} ${k.laatste.wortels === 1 ? 'wortel' : 'wortels'}${k.laatste.goud ? ' ⭐' : ''}${k.reeks >= REEKS ? ' 🔥' : ''}`
              : k.laatste.naar === k.laatste.van
                ? `✗ Fout, maar je checkpoint houdt je op platform ${k.laatste.naar}.`
                : `✗ Fout: je valt naar platform ${k.laatste.naar}.`}
            {!laatste.juist && k.laatste.wortels < 0 && ' −1 wortel (elke 2de fout).'}
            {juistWas && (
              <span className="font-normal">
                {' '}
                Juist was: <RichText text={juistWas} className="inline font-semibold" />
              </span>
            )}
          </div>
        )}
        {goudBezig && (
          <div className="pop rounded-xl bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 px-4 py-2 text-center text-lg font-black text-amber-950" data-goud>
            ⭐ Gouden minuut: dubbele wortels! <span className="font-mono">{Math.max(0, Math.ceil((goudBezig[1] - verstreken) / 1000))} s</span>
          </div>
        )}
        {fout && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">{fout}</p>}
        {wacht || !v ? (
          <div className="rounded-2xl bg-surface p-6 text-center text-lg shadow-sm">⏳</div>
        ) : (
          <>
            <div className="rounded-2xl bg-surface p-6 shadow-sm">
              {v.categorie && <div className="mb-1 text-sm font-semibold text-slate-500">{v.categorie}</div>}
              <RichText text={v.tekst} className="text-2xl leading-snug font-medium" />
            </div>
            <Beantwoord key={nr} vraag={v} zaad={`${spelerId}:${nr}`} onVerstuur={(a) => stuur(nr, a)} />
          </>
        )}
      </div>

      {/* De winkel */}
      <div className="rounded-2xl bg-surface p-3 shadow-sm" data-winkel>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-lg font-bold">🛒 Winkel</h2>
          <span className="font-bold">🥕 {k.munten}</span>
        </div>
        {nu < nieuwTot && (
          <div className="pop mb-2 rounded-lg bg-amber-400 px-2 py-1 text-center text-sm font-bold text-black" data-nieuw-niveau>
            🆕 Nieuwe spullen in de winkel!
          </div>
        )}
        <div className="max-h-[32rem] space-y-2 overflow-y-auto pr-1">
          {PLEKKEN.filter(({ plek }) => winkel.some((i) => groep(i.plek) === plek)).map(({ plek, naam }) => (
            <div key={plek}>
              <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{naam}</div>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {winkel.filter((i) => groep(i.plek) === plek).map((i) => {
                  const heb = k.bezit.includes(i.id);
                  const aan = k.draagt[i.plek] === i.id;
                  const slot = !heb && k.hoogste < koopbaarVanaf(i);
                  const kan = heb || (k.munten >= i.prijs && !slot);
                  const nieuw = !heb && niveau > 0 && i.toon === niveau;
                  return (
                    <div key={i.id} className="relative">
                    <button
                      key={i.id}
                      type="button"
                      disabled={!kan || koopBezig}
                      onClick={() => {
                        if (!heb) speel('kassa');
                        void stuur(ACTIE_BASIS + acties.length, JSON.stringify({ soort: 'koop', item: i.id }));
                      }}
                      className={`flex w-full items-center gap-1 rounded-lg border-2 px-1.5 py-1 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${aan ? 'border-emerald-500 bg-emerald-50' : nieuw ? 'border-amber-400' : 'border-slate-300 hover:border-slate-500'}`}
                      data-item={i.id}
                      aria-pressed={aan}
                    >
                      {i.tekst ? (
                        <span className="shrink-0 text-base">{i.icoon ?? i.tekst.split(' ')[0]}</span>
                      ) : plek === 'dans' ? (
                        <span className="shrink-0 text-base">{DANS_ICOON[i.id]}</span>
                      ) : plek === 'geluid' ? (
                        <span className="shrink-0 text-base">{i.icoon}</span>
                      ) : (
                        <Blokje {...uiterlijk} draagt={{ ...k.draagt, ...(plek === 'haarkleur' && !k.draagt.haar ? { haar: 'haar-kuif' } : {}), [i.plek]: i.id }} hoogte={30} />
                      )}
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="line-clamp-2 block font-semibold">{i.naam}</span>
                        <span className="font-medium text-slate-700">{aan ? '✓ aan' : heb ? 'aandoen' : slot ? `🔒 vanaf ${koopbaarVanaf(i)}` : `🥕 ${i.prijs}`}</span>
                      </span>
                    </button>
                    {nieuw && <span className="pointer-events-none absolute -top-1.5 -right-1 rounded-full bg-amber-400 px-1 text-[9px] font-black text-black">NIEUW</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {volgende !== null && (
            <p className="rounded-lg bg-slate-100 px-2 py-1.5 text-center text-xs font-semibold text-slate-700" data-volgend-niveau>
              🔒 Meer spullen bij checkpoint {volgende}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** De platformen rond het eigen platform, met de checkpoints (kwadraten). */
function Ladder({ hoogte }: { hoogte: number }) {
  const van = Math.max(0, hoogte - 2);
  const rij = Array.from({ length: 6 }, (_, i) => van + i);
  return (
    <div className="flex w-full justify-between gap-1">
      {rij.map((h) => (
        <span
          key={h}
          className={`flex-1 rounded-md py-0.5 text-center font-mono text-xs font-bold ${h === hoogte ? 'bg-black text-white' : isCheckpoint(h) ? 'bg-amber-300 text-amber-900' : 'bg-white/70 text-black/70'}`}
        >
          {isCheckpoint(h) ? `🚩${h}` : h}
        </span>
      ))}
    </div>
  );
}
