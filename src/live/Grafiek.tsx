import { VENSTER, XS } from './grafiekjacht';

const S = 40; // pixels per eenheid
const B = (VENSTER.xMax - VENSTER.xMin) * S;
const H = (VENSTER.yMax - VENSTER.yMin) * S;
const px = (x: number) => (x - VENSTER.xMin) * S;
const py = (y: number) => (VENSTER.yMax - y) * S;

/** Een SVG-pad door de punten; onderbroken waar de grafiek niet bestaat of verspringt (asymptoot). */
export function pad(ys: readonly (number | null)[], xs: readonly number[] = XS): string {
  let d = '';
  let vorige: number | null = null;
  ys.forEach((y, i) => {
    const sprong = y !== null && vorige !== null && Math.abs(y - vorige) > VENSTER.yMax - VENSTER.yMin;
    if (y === null) {
      vorige = null;
      return;
    }
    // Ver buiten beeld afknippen, zodat de lijn er netjes uit loopt.
    const yy = Math.max(VENSTER.yMin - 2, Math.min(VENSTER.yMax + 2, y));
    d += `${vorige === null || sprong ? 'M' : 'L'}${px(xs[i]).toFixed(1)} ${py(yy).toFixed(1)}`;
    vorige = y;
  });
  return d;
}

/** Fijner bemonsteren voor de eigen grafiek (die verandert bij elke toetsaanslag). */
const FIJN = Array.from({ length: 641 }, (_, i) => VENSTER.xMin + i * 0.025);
export function padVan(f: (x: number) => number): string {
  return pad(
    FIJN.map((x) => {
      const y = f(x);
      return Number.isFinite(y) ? y : null;
    }),
    FIJN,
  );
}

const ROOSTER_Y = Array.from({ length: VENSTER.yMax - VENSTER.yMin + 1 }, (_, i) => VENSTER.yMin + i);

/** Punten van de doelgrafiek met gehele coördinaten: makkelijk af te lezen. */
export function roosterpunten(ys: readonly (number | null)[]): { x: number; y: number }[] {
  return XS.flatMap((x, i) => {
    const y = ys[i];
    return Number.isInteger(x) && y !== null && Math.abs(y - Math.round(y)) < 0.005 && y >= VENSTER.yMin && y <= VENSTER.yMax ? [{ x, y: Math.round(y) }] : [];
  });
}

/** Een veelvoud van π als tekst op de as, bv. 3π/4 of −π/2. */
export function piLabel(k: number, n: number): string {
  const ggd = (a: number, b: number): number => (b ? ggd(b, a % b) : a);
  const g = ggd(Math.abs(k), n);
  const t = Math.abs(k) / g;
  const m = n / g;
  return `${k < 0 ? '−' : ''}${t === 1 ? '' : t}π${m === 1 ? '' : `/${m}`}`;
}

/**
 * Assenstelsel met de doelgrafiek (dik) en eventueel de eigen grafiek (gestreept). Met een schaal
 * (3 of 4) staat de horizontale as in stappen van π/3 of π/4; de afleespunten komen dan mee (punten).
 */
export function Grafiek({
  doel,
  eigen,
  juist,
  klein = false,
  schaal,
  punten,
}: {
  doel: readonly (number | null)[];
  eigen?: string | null;
  juist?: boolean;
  klein?: boolean;
  schaal?: number;
  punten?: readonly { x: number; y: number }[];
}) {
  const stap = schaal ? Math.PI / schaal : 1;
  const ks = Array.from({ length: Math.floor(VENSTER.xMax / stap) * 2 + 1 }, (_, i) => i - Math.floor(VENSTER.xMax / stap));
  // Labels: bij π/4 enkel de veelvouden van π/2 (anders te dicht op elkaar), bij π/3 elke stap, bij gehele getallen de even.
  // Bij π/3 enkel tussen −2π en 2π; nooit vlak tegen de rand (dan valt het label half weg).
  const metLabel = (k: number) =>
    k !== 0 && (schaal === 4 ? k % 2 === 0 : schaal === 3 ? Math.abs(k) <= 6 : k % 2 === 0) && Math.abs(k * stap) < VENSTER.xMax - (schaal ? 0.5 : 0);
  const afleespunten = schaal ? (punten ?? []) : roosterpunten(doel);
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className={`w-full rounded-xl bg-white ${klein ? '' : 'shadow-sm'}`} role="img" aria-label="Grafiek" data-grafiek>
      {ks.map((k) => (
        <line key={`x${k}`} x1={px(k * stap)} x2={px(k * stap)} y1={0} y2={H} stroke={k === 0 ? '#334155' : '#e2e8f0'} strokeWidth={k === 0 ? 2 : 1} />
      ))}
      {ROOSTER_Y.map((y) => (
        <line key={`y${y}`} y1={py(y)} y2={py(y)} x1={0} x2={B} stroke={y === 0 ? '#334155' : '#e2e8f0'} strokeWidth={y === 0 ? 2 : 1} />
      ))}
      {!klein &&
        ks.filter(metLabel).map((k) => (
          <text key={`tx${k}`} x={px(k * stap)} y={py(0) + 16} fontSize={schaal ? 12 : 13} textAnchor="middle" fill="#64748b" data-x-label>
            {schaal ? piLabel(k, schaal) : k}
          </text>
        ))}
      {!klein &&
        ROOSTER_Y.filter((y) => y !== 0 && y % 2 === 0 && y > VENSTER.yMin && y < VENSTER.yMax).map((y) => (
          <text key={`ty${y}`} x={px(0) - 6} y={py(y) + 4} fontSize={13} textAnchor="end" fill="#64748b">
            {y}
          </text>
        ))}
      <path d={pad(doel)} fill="none" stroke={juist ? '#10b981' : '#2563eb'} strokeWidth={klein ? 5 : 6} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
      {!klein && afleespunten.map((p) => <circle key={`p${p.x}`} cx={px(p.x)} cy={py(p.y)} r={7} fill={juist ? '#059669' : '#1d4ed8'} stroke="#fff" strokeWidth={2} data-roosterpunt />)}
      {eigen && <path d={eigen} fill="none" stroke="#f97316" strokeWidth={3} strokeDasharray="10 6" strokeLinejoin="round" data-eigen-grafiek />}
    </svg>
  );
}
