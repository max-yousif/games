import { DREMPEL } from './touwtrek';

type Kant = { naam: string; kleur: string; aantal: number };

/** Eén trekker: hoofd, lijf en armen naar het touw, achterover leunend. */
function Trekker({ x, kleur, links }: { x: number; kleur: string; links: boolean }) {
  const leun = links ? -10 : 10;
  return (
    <g>
      <circle cx={x + leun} cy={34} r={9} fill={kleur} />
      <line x1={x + leun} y1={43} x2={x} y2={78} stroke={kleur} strokeWidth={7} strokeLinecap="round" />
      <line x1={x + leun * 0.6} y1={52} x2={x - leun * 1.4} y2={66} stroke={kleur} strokeWidth={5} strokeLinecap="round" />
      <line x1={x} y1={78} x2={x + leun} y2={100} stroke={kleur} strokeWidth={6} strokeLinecap="round" />
      <line x1={x} y1={78} x2={x - leun * 0.6} y2={100} stroke={kleur} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
}

/**
 * Een duel: het touw schuift naar het team dat aan de leiding gaat. Over de stippellijn aan een kant
 * (voorsprong DREMPEL) = gewonnen.
 */
export function Touw({ pos, links, rechts, winnaar }: { pos: number; links: Kant; rechts: Kant; winnaar?: 'links' | 'rechts' | null }) {
  const bereik = 90;
  const schuif = -Math.max(-1, Math.min(1, pos / DREMPEL)) * bereik;
  const figuren = (aantal: number, start: number, stap: number) => Array.from({ length: Math.max(1, Math.min(3, aantal)) }, (_, i) => start + i * stap);
  return (
    <svg viewBox="-70 0 540 120" className="w-full" role="img" aria-label={`${links.naam} tegen ${rechts.naam}: ${pos > 0 ? links.naam : pos < 0 ? rechts.naam : 'niemand'} trekt`} data-touw={pos}>
      <rect x={-70} y={0} width={270} height={120} fill={links.kleur} opacity={winnaar === 'links' ? 0.22 : 0.07} />
      <rect x={200} y={0} width={270} height={120} fill={rechts.kleur} opacity={winnaar === 'rechts' ? 0.22 : 0.07} />
      <line x1={200} y1={4} x2={200} y2={116} stroke="#64748b" strokeWidth={2} strokeDasharray="5 5" />
      <line x1={200 - bereik} y1={10} x2={200 - bereik} y2={110} stroke={links.kleur} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.6} />
      <line x1={200 + bereik} y1={10} x2={200 + bereik} y2={110} stroke={rechts.kleur} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.6} />
      <g style={{ transform: `translateX(${schuif}px)`, transition: 'transform 0.6s cubic-bezier(0.3, 1.4, 0.5, 1)' }}>
        <line x1={-170} y1={66} x2={570} y2={66} stroke="#92400e" strokeWidth={5} strokeLinecap="round" />
        <path d="M200 66 l-7 18 h14 z" fill="#dc2626" />
        {figuren(links.aantal, 50, 36).map((x) => (
          <Trekker key={`l${x}`} x={x} kleur={links.kleur} links />
        ))}
        {figuren(rechts.aantal, 350, -36).map((x) => (
          <Trekker key={`r${x}`} x={x} kleur={rechts.kleur} links={false} />
        ))}
      </g>
    </svg>
  );
}
