import type { Uitrusting } from './kwadratentoren';

const SHIRTS: Record<string, string> = { 'shirt-rood': '#ef4444', 'shirt-groen': '#22c55e', 'shirt-paars': '#8b5cf6', 'shirt-goud': '#f5b301' };
const BROEKEN: Record<string, string> = { 'broek-zwart': '#111827', 'broek-jeans': '#2f5fb3', 'broek-camo': '#4d6b2f' };

/** Een blokpoppetje (eigen ontwerp): huid, shirt, broek en wat je in de winkel kocht. */
export function Blokje({ huid, shirt, draagt = {}, hoogte = 64, beweging, titel }: { huid: string; shirt: string; draagt?: Uitrusting; hoogte?: number; beweging?: 'spring' | 'val' | null; titel?: string }) {
  const s = (draagt.shirt && SHIRTS[draagt.shirt]) || shirt;
  const b = (draagt.broek && BROEKEN[draagt.broek]) || '#334155';
  const breedte = (hoogte * 72) / 84;
  return (
    <svg width={breedte} height={hoogte} viewBox="-12 -16 72 84" className={beweging === 'spring' ? 'blok-spring' : beweging === 'val' ? 'blok-val' : undefined} role="img" aria-label={titel}>
      {titel && <title>{titel}</title>}
      <Spoor id={draagt.spoor} />
      {/* Benen */}
      <rect x="11" y="44" width="8.5" height="20" rx="1.5" fill={b} />
      <rect x="20.5" y="44" width="8.5" height="20" rx="1.5" fill={b} />
      {draagt.broek === 'broek-camo' && (
        <g fill="#2f4a1c">
          <rect x="12" y="48" width="4" height="3" />
          <rect x="22" y="53" width="5" height="3" />
          <rect x="14" y="57" width="3" height="4" />
        </g>
      )}
      {draagt.broek === 'broek-jeans' && <line x1="20" y1="44" x2="20" y2="50" stroke="#a5c4f3" strokeWidth="1" />}
      {/* Armen en handen */}
      <rect x="2" y="24" width="8" height="15" rx="1.5" fill={s} />
      <rect x="30" y="24" width="8" height="15" rx="1.5" fill={s} />
      <rect x="2" y="38" width="8" height="6" rx="1.5" fill={huid} />
      <rect x="30" y="38" width="8" height="6" rx="1.5" fill={huid} />
      {/* Romp */}
      <rect x="10" y="24" width="20" height="21" rx="1.5" fill={s} />
      {draagt.shirt === 'shirt-goud' && <path d="M14 30 l3 3 3-3 3 3 3-3" stroke="#fff6c8" strokeWidth="1.5" fill="none" />}
      {/* Hoofd */}
      <rect x="9" y="2" width="22" height="21" rx="2.5" fill={huid} stroke="#00000022" />
      <Gezicht id={draagt.gezicht} />
      <Hoed id={draagt.hoed} />
      <Huisdier id={draagt.huisdier} />
    </svg>
  );
}

function Gezicht({ id }: { id?: string }) {
  if (id === 'gezicht-cool')
    return (
      <g>
        <rect x="11.5" y="9" width="17" height="5" rx="1.5" fill="#111827" />
        <rect x="13" y="10" width="4" height="1.5" fill="#64748b" />
        <path d="M15 18 q5 3 10 0" stroke="#111827" strokeWidth="1.5" fill="none" />
      </g>
    );
  if (id === 'gezicht-wow')
    return (
      <g fill="#111827">
        <circle cx="15" cy="11" r="2" />
        <circle cx="25" cy="11" r="2" />
        <ellipse cx="20" cy="18" rx="2.2" ry="2.6" />
      </g>
    );
  if (id === 'gezicht-boos')
    return (
      <g>
        <path d="M12.5 8 l5 2 M27.5 8 l-5 2" stroke="#111827" strokeWidth="1.6" />
        <rect x="14" y="11" width="3" height="3" fill="#111827" />
        <rect x="23" y="11" width="3" height="3" fill="#111827" />
        <path d="M15.5 18.5 h9" stroke="#111827" strokeWidth="1.6" />
      </g>
    );
  if (id === 'gezicht-oog')
    return (
      <g>
        <circle cx="20" cy="11.5" r="4.5" fill="#fff" stroke="#111827" />
        <circle cx="20" cy="11.5" r="2" fill="#16a34a" />
        <path d="M16 18.5 q4 2.5 8 0" stroke="#111827" strokeWidth="1.5" fill="none" />
      </g>
    );
  return (
    <g>
      <rect x="14" y="10" width="3" height="3.5" rx="0.5" fill="#111827" />
      <rect x="23" y="10" width="3" height="3.5" rx="0.5" fill="#111827" />
      <path d="M15 17 q5 3.5 10 0" stroke="#111827" strokeWidth="1.5" fill="none" />
    </g>
  );
}

function Hoed({ id }: { id?: string }) {
  switch (id) {
    case 'hoed-pet':
      return (
        <g>
          <rect x="8.5" y="-1" width="23" height="6" rx="2" fill="#dc2626" />
          <rect x="22" y="3" width="15" height="3" rx="1.5" fill="#991b1b" />
        </g>
      );
    case 'hoed-koptelefoon':
      return (
        <g>
          <path d="M7 12 V6 a13 10 0 0 1 26 0 V12" stroke="#1f2937" strokeWidth="3" fill="none" />
          <rect x="4" y="8" width="6" height="9" rx="2" fill="#0ea5e9" />
          <rect x="30" y="8" width="6" height="9" rx="2" fill="#0ea5e9" />
        </g>
      );
    case 'hoed-kegel':
      return (
        <g>
          <path d="M20 -15 L29 3 H11 Z" fill="#f97316" />
          <path d="M16.2 -5 h7.6 l1.6 3.2 h-10.8 Z" fill="#fff" />
          <rect x="8" y="2" width="24" height="3" rx="1" fill="#ea580c" />
        </g>
      );
    case 'hoed-tovenaar':
      return (
        <g>
          <path d="M20 -16 L30 3 H10 Z" fill="#4338ca" />
          <rect x="6" y="2" width="28" height="3.5" rx="1.5" fill="#312e81" />
          <path d="M18 -6 l1 2 2 0.3 -1.5 1.4 0.4 2 -1.9-1 -1.9 1 0.4-2 -1.5-1.4 2-0.3z" fill="#fde047" />
        </g>
      );
    case 'hoed-pi':
      return (
        <g>
          <rect x="10" y="-11" width="20" height="13" rx="1.5" fill="#0f172a" />
          <rect x="7" y="1" width="26" height="3.5" rx="1.5" fill="#0f172a" />
          <text x="20" y="-1" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#fbbf24" fontFamily="serif">
            π
          </text>
        </g>
      );
    case 'hoed-kroon':
      return (
        <g>
          <path d="M9 4 V-6 l5 5 6-8 6 8 5-5 V4 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="0.8" />
          <circle cx="20" cy="0" r="1.6" fill="#dc2626" />
          <circle cx="13.5" cy="1.5" r="1.1" fill="#2563eb" />
          <circle cx="26.5" cy="1.5" r="1.1" fill="#16a34a" />
        </g>
      );
    default:
      return null;
  }
}

function Huisdier({ id }: { id?: string }) {
  switch (id) {
    case 'huisdier-kubus':
      return (
        <g>
          <path d="M44 54 l6 -3 6 3 v8 l-6 3 -6 -3z" fill="#22d3ee" stroke="#0e7490" strokeWidth="0.8" />
          <path d="M44 54 l6 3 6 -3 M50 57 v8" stroke="#0e7490" strokeWidth="0.8" fill="none" />
          <circle cx="47.5" cy="59" r="0.9" fill="#0f172a" />
          <circle cx="52.5" cy="59" r="0.9" fill="#0f172a" />
        </g>
      );
    case 'huisdier-eend':
      return (
        <g>
          <ellipse cx="50" cy="60" rx="7" ry="4.5" fill="#facc15" />
          <circle cx="53" cy="53" r="3.5" fill="#facc15" />
          <path d="M56 53 l3.5 1 -3.5 1z" fill="#f97316" />
          <circle cx="54" cy="52.2" r="0.8" fill="#0f172a" />
        </g>
      );
    case 'huisdier-robot':
      return (
        <g>
          <rect x="44" y="50" width="12" height="9" rx="1.5" fill="#94a3b8" />
          <rect x="46" y="59" width="8" height="5" rx="1" fill="#64748b" />
          <circle cx="47.5" cy="54" r="1.4" fill="#22d3ee" />
          <circle cx="52.5" cy="54" r="1.4" fill="#22d3ee" />
          <line x1="50" y1="50" x2="50" y2="46.5" stroke="#64748b" strokeWidth="1" />
          <circle cx="50" cy="46" r="1.2" fill="#ef4444" />
        </g>
      );
    default:
      return null;
  }
}

function Spoor({ id }: { id?: string }) {
  switch (id) {
    case 'spoor-sterren':
      return (
        <g fill="#fde047">
          {[
            [-6, 20],
            [44, 12],
            [-2, 50],
            [42, 36],
            [-8, 36],
          ].map(([x, y], i) => (
            <path key={i} transform={`translate(${x} ${y})`} d="M0 -3 l0.9 2 2.1 0.2 -1.6 1.4 0.5 2.1 -1.9 -1.1 -1.9 1.1 0.5-2.1 -1.6-1.4 2.1-0.2z" />
          ))}
        </g>
      );
    case 'spoor-vuur':
      return (
        <g>
          <path d="M6 66 q-4 -10 3 -16 q-1 6 4 8 q0 -8 6 -12 q-1 8 5 10 q2 -6 6 -7 q-2 8 4 17z" fill="#f97316" opacity="0.85" />
          <path d="M11 66 q-1 -6 4 -9 q0 5 4 6 q1 -4 4 -5 q-1 5 3 8z" fill="#fde047" />
        </g>
      );
    case 'spoor-regenboog':
      return (
        <g fill="none" strokeWidth="2.4" opacity="0.9">
          {['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'].map((k, i) => (
            <path key={k} d={`M${-8 + i * 2.4} 66 A ${28 - i * 2.4} ${34 - i * 2.4} 0 0 1 ${48 - i * 2.4} 66`} stroke={k} />
          ))}
        </g>
      );
    default:
      return null;
  }
}
