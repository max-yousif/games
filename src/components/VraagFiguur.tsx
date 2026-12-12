import { afbeeldingVan, FUNCTIE_KLEUREN, FUNCTIE_NAMEN, grafiekPaden, heeftFiguur, rasterStap, vensterVan } from '../lib/figuur';
import type { Figuur, GrafiekFiguur } from '../lib/types';
import { RichText } from './RichText';

const B = 640;

/** Een assenstelsel met de grafieken van de voorschriften (f, g en h in een eigen kleur). */
export function GrafiekTekening({ grafiek, className = '', maxHoogte }: { grafiek: GrafiekFiguur; className?: string; maxHoogte?: string }) {
  const v = vensterVan(grafiek);
  const s = B / (v.xMax - v.xMin);
  const H = (v.yMax - v.yMin) * s;
  const stap = rasterStap(Math.max(v.xMax - v.xMin, v.yMax - v.yMin));
  const reeks = (van: number, tot: number) => {
    const uit: number[] = [];
    for (let k = Math.ceil(van / stap) * stap; k <= tot + 1e-9; k += stap) uit.push(Math.round(k * 1000) / 1000);
    return uit;
  };
  const xs = reeks(v.xMin, v.xMax);
  const ys = reeks(v.yMin, v.yMax);
  const px = (x: number) => (x - v.xMin) * s;
  const py = (y: number) => (v.yMax - y) * s;
  // De assen; valt een as buiten beeld, dan de getallen langs de rand.
  const asX = Math.min(v.yMax, Math.max(v.yMin, 0));
  const asY = Math.min(v.xMax, Math.max(v.xMin, 0));
  const elke = xs.length > 14 || ys.length > 14 ? 2 : 1;
  const metLabel = (k: number, rand: number[]) => k !== 0 && Math.round(k / stap) % elke === 0 && k !== rand[0] && k !== rand.at(-1);
  const paden = grafiekPaden(grafiek, s);
  const getoond = grafiek.functies.map((t, i) => ({ i, t, d: paden[i] })).filter((f) => f.d);
  return (
    <svg
      viewBox={`0 0 ${B} ${H}`}
      className={`h-auto w-full rounded-xl bg-white ${className}`}
      // Niet hoger dan maxHoogte, zonder witte stroken opzij.
      style={maxHoogte ? { maxWidth: `calc(${maxHoogte} * ${(B / H).toFixed(4)})` } : undefined}
      role="img"
      aria-label="Grafiek"
      data-figuur-grafiek
    >
      {xs.map((k) => (
        <line key={`x${k}`} x1={px(k)} x2={px(k)} y1={0} y2={H} stroke="#e2e8f0" strokeWidth={1} />
      ))}
      {ys.map((k) => (
        <line key={`y${k}`} y1={py(k)} y2={py(k)} x1={0} x2={B} stroke="#e2e8f0" strokeWidth={1} />
      ))}
      <line x1={0} x2={B} y1={py(asX)} y2={py(asX)} stroke="#334155" strokeWidth={2} />
      <line x1={px(asY)} x2={px(asY)} y1={0} y2={H} stroke="#334155" strokeWidth={2} />
      {xs
        .filter((k) => metLabel(k, xs))
        .map((k) => (
          <text key={`tx${k}`} x={px(k)} y={Math.min(H - 5, py(asX) + 22)} fontSize={19} textAnchor="middle" fill="#64748b">
            {String(k).replace('.', ',').replace('-', '−')}
          </text>
        ))}
      {ys
        .filter((k) => metLabel(k, ys))
        .map((k) => (
          <text key={`ty${k}`} x={Math.max(5, px(asY) - 7)} y={py(k) + 7} fontSize={19} textAnchor={px(asY) - 7 < 30 ? 'start' : 'end'} fill="#64748b">
            {String(k).replace('.', ',').replace('-', '−')}
          </text>
        ))}
      {getoond.map((f) => (
        <path key={f.i} d={f.d!} fill="none" stroke={FUNCTIE_KLEUREN[f.i % 3]} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {getoond.length > 1 &&
        getoond.map((f, n) => (
          <g key={`l${f.i}`}>
            <rect x={8} y={8 + n * 34} width={64} height={30} rx={6} fill="#fff" opacity={0.9} />
            <line x1={15} x2={37} y1={23 + n * 34} y2={23 + n * 34} stroke={FUNCTIE_KLEUREN[f.i % 3]} strokeWidth={5} strokeLinecap="round" />
            <text x={45} y={31 + n * 34} fontSize={24} fontStyle="italic" fontWeight={600} fill={FUNCTIE_KLEUREN[f.i % 3]}>
              {FUNCTIE_NAMEN[f.i % 3]}
            </text>
          </g>
        ))}
    </svg>
  );
}

/**
 * De afbeelding en/of grafiek van een vraag. In een quiz verwijst de vraag naar de afbeeldingen van
 * het live spel ("#n"); die komen dan mee als `afbeeldingen`.
 */
export function VraagFiguur({ figuur, afbeeldingen, groot = false }: { figuur?: Figuur; afbeeldingen?: readonly (string | null)[] | null; groot?: boolean }) {
  if (!heeftFiguur(figuur)) return null;
  const src = afbeeldingVan(figuur, afbeeldingen);
  const grafiek = figuur.grafiek?.functies.some((t) => t.trim()) ? figuur.grafiek : null;
  return (
    <div className={`flex flex-wrap items-start justify-center gap-4 ${groot ? 'my-6' : 'my-4'}`} data-figuur>
      {src && <img src={src} alt="" className={`max-w-full rounded-lg object-contain ${grafiek ? 'sm:max-w-[48%]' : ''} ${groot ? 'max-h-[45vh]' : 'max-h-96'}`} data-figuur-afbeelding />}
      {grafiek && <GrafiekTekening grafiek={grafiek} className={src ? 'sm:w-[48%]' : ''} maxHoogte={groot ? '45vh' : '24rem'} />}
    </div>
  );
}

/** De tekst van een vraag met de figuur eronder (op de laptop of het bord). */
export function VraagTekst({
  vraag,
  afbeeldingen,
  className,
  groot,
}: {
  vraag: { tekst: string; figuur?: Figuur };
  afbeeldingen?: readonly (string | null)[] | null;
  className?: string;
  groot?: boolean;
}) {
  return (
    <>
      <RichText text={vraag.tekst} className={className} />
      <VraagFiguur figuur={vraag.figuur} afbeeldingen={afbeeldingen} groot={groot} />
    </>
  );
}
