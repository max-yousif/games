import { memo } from 'react';
import type { Uitrusting } from './kwadratentoren';

const SHIRTS: Record<string, string> = {
  'shirt-rood': '#ef4444',
  'shirt-groen': '#22c55e',
  'shirt-geel': '#facc15',
  'shirt-zwart': '#111827',
  'shirt-wit': '#f8fafc',
  'shirt-roze': '#f472b6',
  'shirt-gonio': '#fef3c7', 'shirt-euler': '#0f172a', 'shirt-absolute': '#0a0a0a', 'shirt-print': '#1e293b', 'shirt-pythagoras': '#f8fafc', 'shirt-sinus': '#0ea5e9', 'shirt-67': '#7c3aed', 'shirt-pi': '#1e3a8a' };

/** Een blokpoppetje (eigen ontwerp): huid, shirt en wat je in de winkel kocht. Met dans: het dansje van het poppetje. */
export const Blokje = memo(BlokjeTekening);

function BlokjeTekening({ huid, shirt, draagt = {}, hoogte = 64, beweging, titel, dans }: { huid: string; shirt: string; draagt?: Uitrusting; hoogte?: number; beweging?: 'spring' | 'val' | null; titel?: string; dans?: string | null }) {
  const s = (draagt.shirt && SHIRTS[draagt.shirt]) || shirt;
  const breedte = (hoogte * 72) / 84;
  // Armen: hangend, in de lucht (ABSOLUTE) of een dab (allebei schuin naar links omhoog).
  const [links, rechts] = dans === 'dans-dab' ? [135, 140] : draagt.shirt === 'shirt-absolute' || dans === 'dans-absolute' ? [150, -150] : [0, 0];
  const dab = dans === 'dans-dab';
  const rechterArm = (
    <g transform={`rotate(${rechts} 34 26)`}>
      <rect x="30" y="24" width="8" height="15" rx="1.5" fill={s} />
      <rect x="30" y="38" width="8" height="6" rx="1.5" fill={huid} />
      <Voorwerp id={draagt.voorwerp} />
    </g>
  );
  const klasse = dans ? dans : beweging === 'spring' ? 'blok-spring' : beweging === 'val' ? 'blok-val' : undefined;
  return (
    <svg width={breedte} height={hoogte} viewBox="-12 -16 72 84" className={klasse} role="img" aria-label={titel} overflow="visible">
      {titel && <title>{titel}</title>}
      {dans === 'dans-absolute' && <circle cx="20" cy="24" r="34" fill="#fff" className="dans-flits" />}
      <Spoor id={draagt.spoor} />
      <Haar id={draagt.haar} kleur={haarKleur(draagt.haarkleur, draagt.haar)} laag="achter" />
      {/* Benen */}
      <rect x="11" y="44" width="8.5" height="20" rx="1.5" fill="#334155" />
      <rect x="20.5" y="44" width="8.5" height="20" rx="1.5" fill="#334155" />
      {/* Armen en handen; het voorwerp in de rechterhand */}
      <g transform={`rotate(${links} 6 26)`}>
        <rect x="2" y="24" width="8" height="15" rx="1.5" fill={s} />
        <rect x="2" y="38" width="8" height="6" rx="1.5" fill={huid} />
        {draagt.pols === 'pols-horloge' && <Horloge />}
      </g>
      {!dab && rechterArm}
      {/* Romp */}
      <rect x="10" y="24" width="20" height="21" rx="1.5" fill={s} stroke={draagt.shirt === 'shirt-pythagoras' || draagt.shirt === 'shirt-gonio' || draagt.shirt === 'shirt-wit' ? '#cbd5e1' : 'none'} strokeWidth="0.6" />
      <ShirtPrint id={draagt.shirt} />
      {draagt.jas === 'jas-bodywarmer' && <Bodywarmer />}
      {/* Hoofd (bij een dab schuin, in de elleboog) */}
      <g transform={dans === 'dans-dab' ? 'rotate(-18 20 22)' : undefined}>
        <rect x="9" y="2" width="22" height="21" rx="2.5" fill={huid} stroke="#00000022" />
        <Haar id={draagt.haar} kleur={haarKleur(draagt.haarkleur, draagt.haar)} laag="voor" />
        <Gezicht id={draagt.gezicht} />
        <Hoed id={draagt.hoed} />
      </g>
      {dab && rechterArm}
      <Huisdier id={draagt.huisdier} />
    </svg>
  );
}

const HAARKLEUREN: Record<string, string> = {
  'haarkleur-blond': '#e9c46a',
  'haarkleur-rood': '#c2410c',
  'haarkleur-blauw': '#2563eb',
  'haarkleur-roze': '#ec4899',
  'haarkleur-groen': '#16a34a',
};
const haarKleur = (id?: string, kapsel?: string) => (id && HAARKLEUREN[id]) || (kapsel === 'haar-middensplit' ? HAARKLEUREN['haarkleur-blond'] : '#3b2414');

/** Kapsels: een deel achter het hoofd (lang haar, afro, staart) en een deel erover (pony, stekels, kuif). */
function Haar({ id, kleur, laag }: { id?: string; kleur: string; laag: 'achter' | 'voor' }) {
  if (!id) return null;
  const pet = <rect x="8.5" y="0.5" width="23" height="7" rx="3" fill={kleur} />;
  if (laag === 'achter') {
    switch (id) {
      case 'haar-lang':
        return <rect x="6" y="0" width="28" height="29" rx="5" fill={kleur} />;
      case 'haar-afro':
        return <circle cx="20" cy="7" r="16" fill={kleur} />;
      case 'haar-middensplit':
        return <rect x="6.5" y="-1" width="27" height="20" rx="4" fill={kleur} />;
      case 'haar-staart':
        return <path d="M29 4 q9 2 8 12 q-1 8 -5 11 q2 -8 -4 -15 z" fill={kleur} />;
      default:
        return null;
    }
  }
  switch (id) {
    case 'haar-stekels':
      return <path d="M8.5 8 L9 1 L12 3.5 L14 -3 L17 2.5 L20 -4 L23 2.5 L26 -3 L28 3.5 L31 1 L31.5 8 Z" fill={kleur} />;
    case 'haar-kuif':
      return (
        <g fill={kleur}>
          {pet}
          <path d="M11 3 q4 -10 17 -6 q2 1 0 2 q-6 0 -8 6 z" />
        </g>
      );
    case 'haar-krullen':
      return (
        <g fill={kleur}>
          {[10, 14, 18, 22, 26, 30].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 1.5 : 3} r="3.4" />
          ))}
          <circle cx="9" cy="8" r="2.6" />
          <circle cx="31" cy="8" r="2.6" />
        </g>
      );
    case 'haar-lang':
    case 'haar-staart':
      return pet;
    case 'haar-middensplit':
      // Een scheiding in het midden: eerst wat de lucht in, dan langs beide kanten naar beneden.
      return (
        <g fill={kleur} stroke="#00000040" strokeWidth="0.5">
          <path d="M19.4 1.5 q-1.5 -5.5 -6.5 -5.5 q-5.5 0.3 -6.4 6.5 v13 q1.2 -8 5 -10.5 q4.8 -1.8 7.9 -3.5 z" />
          <path d="M20.6 1.5 q1.5 -5.5 6.5 -5.5 q5.5 0.3 6.4 6.5 v13 q-1.2 -8 -5 -10.5 q-4.8 -1.8 -7.9 -3.5 z" />
        </g>
      );
    case 'haar-afro':
      return <path d="M9 7 q5 -4 11 -1 q6 -3 11 1 v-4 h-22 z" fill={kleur} />;
    default:
      return null;
  }
}

/** Een bodywarmer (zonder mouwen) over het shirt: stiknaden en een rits. */
function Bodywarmer() {
  return (
    <g>
      <rect x="9.5" y="23.5" width="21" height="21.5" rx="2" fill="#1e3a5f" />
      <g stroke="#3b5f8a" strokeWidth="0.7">
        {[29, 34, 39].map((y) => (
          <line key={y} x1="10" y1={y} x2="30" y2={y} />
        ))}
      </g>
      <rect x="14" y="22" width="12" height="3.2" rx="1.2" fill="#1e3a5f" />
      <line x1="20" y1="22.5" x2="20" y2="45" stroke="#cbd5e1" strokeWidth="0.8" />
    </g>
  );
}

/** Een gouden horloge met diamantjes om de linkerpols (veel te duur, doet niets). */
function Horloge() {
  return (
    <g>
      <rect x="1.4" y="35.6" width="9.2" height="2.8" rx="0.8" fill="#fbbf24" stroke="#b45309" strokeWidth="0.4" />
      <circle cx="6" cy="37" r="2.7" fill="#e0f2fe" stroke="#f59e0b" strokeWidth="0.9" />
      <path d="M6 37 V35.3 M6 37 H7.3" stroke="#0f172a" strokeWidth="0.4" />
      <g fill="#fff">
        <path d="M-0.5 33 l0.7 -1.6 0.7 1.6 -0.7 1.6 z" />
        <path d="M11.8 34.6 l0.5 -1.2 0.5 1.2 -0.5 1.2 z" />
      </g>
    </g>
  );
}

function Voorwerp({ id }: { id?: string }) {
  if (id === 'voorwerp-cadeau')
    return (
      <g>
        <rect x="31" y="39" width="11" height="9" rx="0.8" fill="#dc2626" />
        <rect x="35.6" y="39" width="1.8" height="9" fill="#facc15" />
        <rect x="31" y="42.6" width="11" height="1.8" fill="#facc15" />
        <path d="M36.5 39 q-4 -4 -4.5 -0.5 q1 1.5 4.5 0.5 q4 -4 4.5 -0.5 q-1 1.5 -4.5 0.5 z" fill="#facc15" stroke="#ca8a04" strokeWidth="0.4" />
      </g>
    );
  if (id === 'voorwerp-gitaar')
    return (
      <g>
        {/* Een gitaar schuin in de hand: klankkast, klankgat, hals en kop. */}
        <line x1="37" y1="44" x2="49" y2="26" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="47" y="21.5" width="4" height="5.5" rx="1" fill="#451a03" transform="rotate(34 49 24)" />
        <circle cx="35" cy="47" r="6" fill="#d97706" stroke="#92400e" strokeWidth="0.6" />
        <circle cx="38.5" cy="42" r="4.2" fill="#d97706" stroke="#92400e" strokeWidth="0.6" />
        <circle cx="36.6" cy="44.8" r="1.6" fill="#422006" />
        <line x1="33" y1="49.5" x2="49" y2="26" stroke="#fde68a" strokeWidth="0.3" />
      </g>
    );
  if (id !== 'voorwerp-rekenmachine') return null;
  // Een grafische rekenmachine met een parabool op het schermpje (brengt geluk, doet niets).
  return (
    <g>
      <rect x="31" y="37" width="10" height="14" rx="1.2" fill="#334155" stroke="#0f172a" strokeWidth="0.5" />
      <rect x="32.2" y="38.3" width="7.6" height="4.6" rx="0.4" fill="#bbf7d0" />
      <path d="M32.8 39 q3.2 6 6.4 0" stroke="#166534" strokeWidth="0.6" fill="none" />
      <g fill="#cbd5e1">
        {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={32.4 + c * 2.6} y={44 + r * 2.2} width="1.8" height="1.4" rx="0.3" />))}
      </g>
    </g>
  );
}

function ShirtPrint({ id }: { id?: string }) {
  switch (id) {
    case 'shirt-print':
      return (
        <text x="20" y="37" textAnchor="middle" fontSize="8" fontWeight="bold" fontFamily="monospace" fill="#4ade80">
          &gt;_
        </text>
      );
    case 'shirt-pythagoras':
      // Een rechthoekige driehoek met de vierkanten op de zijden; de schuine zijde in het rood.
      return (
        <g strokeWidth="0.8">
          <path d="M15 40 h7 v-5 z" fill="none" stroke="#0f172a" />
          <path d="M15 40 L22 35" stroke="#dc2626" strokeWidth="1.2" />
          <rect x="15" y="40" width="7" height="3" fill="#93c5fd" />
          <rect x="22" y="35" width="3" height="5" fill="#fca5a5" />
          <text x="20" y="31" textAnchor="middle" fontSize="4.2" fontWeight="bold" fill="#0f172a">
            a²+b²=c²
          </text>
        </g>
      );
    case 'shirt-pi':
      return (
        <text x="20" y="42" textAnchor="middle" fontSize="20" fontWeight="bold" fill="#fbbf24" fontFamily="serif">
          π
        </text>
      );
    case 'shirt-sinus':
      return <path d="M10 33 q2.5 -4 5 0 t5 0 t5 0 t5 0" stroke="#fff" strokeWidth="1.6" fill="none" />;
    case 'shirt-absolute':
      // Zwart-wit, met een figuurtje dat de armen juichend in de lucht steekt.
      return (
        <g fill="#fff" fontWeight="900" textAnchor="middle" fontFamily="Impact, Arial Black, sans-serif">
          <text x="20" y="28.6" fontSize="3" textLength="18" lengthAdjust="spacingAndGlyphs">
            ABSOLUTE
          </text>
          <text x="20" y="32.6" fontSize="3.4" textLength="14" lengthAdjust="spacingAndGlyphs">
            YOUSIF
          </text>
          <g stroke="#fff" strokeWidth="0.8" strokeLinecap="round" fill="none">
            <circle cx="20" cy="36.2" r="1.3" fill="#fff" />
            <path d="M20 37.5 v3.8 M20 41.3 l-1.5 2.4 M20 41.3 l1.5 2.4 M20 38.4 l-2.6 -3 M20 38.4 l2.6 -3" />
          </g>
        </g>
      );
    case 'shirt-gonio':
      return (
        <g textAnchor="middle" fontWeight="bold" fill="#92400e">
          <text x="20" y="32" fontSize="3.6" textLength="17" lengthAdjust="spacingAndGlyphs">
            sin²x+cos²x
          </text>
          <text x="20" y="38" fontSize="5">
            = 1
          </text>
        </g>
      );
    case 'shirt-euler':
      // Op één lijn, met iπ echt in de exponent.
      return (
        <text x="20.5" y="36" textAnchor="middle" fontFamily="serif" fontWeight="bold" fill="#fbbf24" fontSize="5.2">
          <tspan fontStyle="italic">e</tspan>
          <tspan dy="-2.6" fontSize="3.4" fontStyle="italic">
            iπ
          </tspan>
          <tspan dy="2.6"> + 1 = 0</tspan>
        </text>
      );
    case 'shirt-67':
      return (
        <text x="20" y="37" textAnchor="middle" fontSize="5.6" fontWeight="bold" fill="#fde047">
          √4489
        </text>
      );
    default:
      return null;
  }
}

function Gezicht({ id }: { id?: string }) {
  if (id === 'gezicht-sinus')
    return (
      <g>
        <rect x="14" y="9.5" width="3" height="3.5" rx="0.5" fill="#111827" />
        <rect x="23" y="9.5" width="3" height="3.5" rx="0.5" fill="#111827" />
        <path d="M13 17 q1.75 -2.5 3.5 0 t3.5 0 t3.5 0 t3.5 0" stroke="#111827" strokeWidth="1.4" fill="none" />
      </g>
    );
  if (id === 'gezicht-sigma')
    return (
      <g>
        <text x="15.5" y="14.5" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#111827">
          Σ
        </text>
        <text x="24.5" y="14.5" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#111827">
          Σ
        </text>
        <path d="M16 18.5 h8" stroke="#111827" strokeWidth="1.5" />
      </g>
    );
  if (id === 'gezicht-oneindig')
    return (
      <g>
        <circle cx="15.5" cy="11.5" r="3.8" fill="#bae6fd" stroke="#0f172a" strokeWidth="1.4" />
        <circle cx="24.5" cy="11.5" r="3.8" fill="#bae6fd" stroke="#0f172a" strokeWidth="1.4" />
        <circle cx="15.5" cy="11.5" r="1" fill="#0f172a" />
        <circle cx="24.5" cy="11.5" r="1" fill="#0f172a" />
        <path d="M15 18 q5 3 10 0" stroke="#111827" strokeWidth="1.5" fill="none" />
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
    case 'hoed-pi':
      return (
        <g>
          <rect x="10" y="-11" width="20" height="13" rx="1.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="0.7" />
          <rect x="7" y="1" width="26" height="3.5" rx="1.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="0.7" />
          <text x="20" y="-1" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#fbbf24" fontFamily="serif">
            π
          </text>
        </g>
      );
    case 'hoed-laurier':
      // Een Griekse lauwerkrans: blaadjes langs beide kanten van het hoofd, tot boven.
      return (
        <g fill="#65a30d" stroke="#3f6212" strokeWidth="0.4">
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const y = 12 - i * 2.6;
            const dx = [0, 0.6, 1.6, 3, 4.8, 7][i];
            return (
              <g key={i}>
                <ellipse cx={8 + dx} cy={y} rx="3" ry="1.4" transform={`rotate(${-70 + i * 14} ${8 + dx} ${y})`} />
                <ellipse cx={32 - dx} cy={y} rx="3" ry="1.4" transform={`rotate(${70 - i * 14} ${32 - dx} ${y})`} />
              </g>
            );
          })}
        </g>
      );
    case 'hoed-mijter':
      return (
        <g>
          <path d="M10 3 V-5 Q20 -19 30 -5 V3 Z" fill="#dc2626" stroke="#facc15" strokeWidth="0.8" />
          <rect x="18.8" y="-11" width="2.4" height="12" fill="#facc15" />
          <rect x="15.5" y="-6.5" width="9" height="2.4" fill="#facc15" />
          <rect x="9.5" y="0" width="21" height="3.5" rx="0.8" fill="#facc15" />
          {/* Lange witte baard over de mond en de borst */}
          <path d="M9.5 11 q1 5 4 6 q3 -2 6.5 -2 q3.5 0 6.5 2 q3 -1 4 -6 q1 12 -3 22 q-3 5 -7.5 6 q-4.5 -1 -7.5 -6 q-4 -10 -3 -22 z" fill="#fff" stroke="#cbd5e1" strokeWidth="0.5" />
          <path d="M15 17.6 q5 -2.2 10 0" stroke="#cbd5e1" strokeWidth="0.6" fill="none" />
        </g>
      );
    case 'hoed-kerstmuts':
      return (
        <g>
          <path d="M9.5 3 C10 -9 23 -15 35 -3 L31 3 Z" fill="#dc2626" />
          <circle cx="35" cy="-2.5" r="3" fill="#fff" stroke="#e2e8f0" strokeWidth="0.4" />
          <rect x="8" y="0" width="24" height="4.5" rx="2.2" fill="#fff" stroke="#e2e8f0" strokeWidth="0.4" />
        </g>
      );
    case 'hoed-kroon':
      return (
        <g>
          <path d="M8 4 V-8 l5 5 7-9 7 9 5-5 V4 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="0.8" />
          <text x="20" y="2.5" textAnchor="middle" fontSize="5.5" fontWeight="900" fill="#92400e">
            MAX
          </text>
          <circle cx="20" cy="-6" r="1.4" fill="#dc2626" />
        </g>
      );
    default:
      return null;
  }
}

function Huisdier({ id }: { id?: string }) {
  switch (id) {
    case 'huisdier-python':
      return (
        <g>
          <path d="M42 63 q6 0 6 -4 t6 -4 t4 -5" stroke="#16a34a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M42 63 q6 0 6 -4 t6 -4 t4 -5" stroke="#facc15" strokeWidth="1" strokeDasharray="1.5 2.5" fill="none" />
          <circle cx="58" cy="49.5" r="2.6" fill="#16a34a" />
          <circle cx="58.8" cy="48.8" r="0.7" fill="#0f172a" />
          <path d="M60.5 50 l2 0.4 M60.5 50 l1.8 1.2" stroke="#dc2626" strokeWidth="0.5" />
        </g>
      );
    case 'huisdier-muis':
      return (
        <g>
          <path d="M44 50 q-6 -8 2 -14 q4 -3 2 -8" stroke="#475569" strokeWidth="0.9" fill="none" />
          <rect x="43" y="50" width="11" height="14" rx="5.5" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
          <path d="M48.5 50 v5.5 M43 55.5 h11" stroke="#475569" strokeWidth="0.7" />
        </g>
      );
    case 'huisdier-rubik': {
      // Een kubus in perspectief met gekleurde vakjes op drie zijden.
      const boven = ['#fde047', '#ef4444', '#22c55e', '#3b82f6', '#fde047', '#f97316', '#fff', '#22c55e', '#ef4444'];
      const voor = ['#3b82f6', '#fff', '#f97316', '#22c55e', '#3b82f6', '#fde047', '#ef4444', '#3b82f6', '#fff'];
      const zij = ['#f97316', '#22c55e', '#fff', '#ef4444', '#f97316', '#3b82f6', '#fde047', '#fff', '#22c55e'];
      return (
        <g stroke="#111827" strokeWidth="0.35">
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <g key={`${r}${c}`}>
                <path d={`M${44 + c * 2.6 + r * 1.6} ${52 - r * 1.2} l2.6 0 l1.6 -1.2 l-2.6 0z`} fill={boven[r * 3 + c]} />
                <rect x={44 + c * 2.6} y={52 + r * 3.6} width="2.6" height="3.6" fill={voor[r * 3 + c]} />
                <path d={`M${51.8 + c * 1.6} ${52 - c * 1.2 + r * 3.6} l1.6 -1.2 v3.6 l-1.6 1.2z`} fill={zij[r * 3 + c]} />
              </g>
            )),
          )}
        </g>
      );
    }
    case 'huisdier-boom':
      return <PythagorasBoom x={46} y={64} zijde={4.5} diepte={4} />;
    case 'huisdier-hond':
      return (
        <g>
          {/* Een hondje: lijf, poten, staart, kop met hangoor. */}
          <path d="M43 56 q-3 -5 -1 -8" stroke="#92400e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <ellipse cx="49" cy="58" rx="7" ry="4.5" fill="#b45309" />
          <rect x="44" y="60" width="2.2" height="4.5" rx="1" fill="#92400e" />
          <rect x="51.5" y="60" width="2.2" height="4.5" rx="1" fill="#92400e" />
          <circle cx="56" cy="52.5" r="4.2" fill="#b45309" />
          <ellipse cx="54" cy="53.5" rx="1.6" ry="3" fill="#78350f" />
          <ellipse cx="59.5" cy="54" rx="2" ry="1.4" fill="#fde68a" />
          <circle cx="60.6" cy="53.4" r="0.8" fill="#111827" />
          <circle cx="57" cy="51.4" r="0.7" fill="#111827" />
        </g>
      );
    case 'huisdier-bug':
      return (
        <g>
          <ellipse cx="50" cy="59" rx="6" ry="5" fill="#dc2626" />
          <path d="M50 54 v10" stroke="#111827" strokeWidth="0.8" />
          <circle cx="50" cy="53.5" r="2.4" fill="#111827" />
          <circle cx="47.5" cy="57.5" r="1" fill="#111827" />
          <circle cx="52.5" cy="57.5" r="1" fill="#111827" />
          <circle cx="47.8" cy="61" r="0.9" fill="#111827" />
          <circle cx="52.2" cy="61" r="0.9" fill="#111827" />
          <path d="M48.8 51.5 l-1.5 -2.5 M51.2 51.5 l1.5 -2.5" stroke="#111827" strokeWidth="0.6" />
        </g>
      );
    default:
      return null;
  }
}

function Spoor({ id }: { id?: string }) {
  switch (id) {
    case 'spoor-sinus':
      return (
        <g fill="none" strokeWidth="2" strokeLinecap="round" opacity="0.9">
          <path d="M-10 52 q5 -8 10 0 t10 0 t10 0 t10 0 t10 0 t10 0" stroke="#22d3ee" />
          <path d="M-10 58 q5 -8 10 0 t10 0 t10 0 t10 0 t10 0 t10 0" stroke="#a78bfa" />
        </g>
      );
    case 'spoor-fibonacci':
      // Een gulden spiraal (zoals de Fibonacci-spiraal): elke kwartdraai φ keer groter.
      return <path d="M48.4 14.0 L48.4 14.0 L48.4 13.9 L48.4 13.9 L48.4 13.8 L48.3 13.8 L48.3 13.7 L48.3 13.7 L48.3 13.6 L48.2 13.6 L48.2 13.5 L48.1 13.5 L48.1 13.5 L48.0 13.4 L47.9 13.4 L47.9 13.4 L47.8 13.4 L47.7 13.4 L47.6 13.4 L47.5 13.5 L47.5 13.5 L47.4 13.6 L47.3 13.6 L47.2 13.7 L47.2 13.8 L47.1 13.9 L47.1 14.0 L47.1 14.1 L47.0 14.2 L47.0 14.3 L47.1 14.5 L47.1 14.6 L47.1 14.7 L47.2 14.9 L47.3 15.0 L47.4 15.1 L47.5 15.2 L47.6 15.3 L47.8 15.4 L48.0 15.5 L48.1 15.5 L48.3 15.5 L48.5 15.6 L48.7 15.5 L48.9 15.5 L49.2 15.4 L49.4 15.3 L49.6 15.2 L49.8 15.0 L50.0 14.8 L50.1 14.6 L50.3 14.4 L50.4 14.1 L50.4 13.8 L50.5 13.5 L50.5 13.2 L50.5 12.8 L50.4 12.5 L50.3 12.2 L50.1 11.8 L49.9 11.5 L49.7 11.2 L49.4 10.9 L49.0 10.6 L48.6 10.4 L48.2 10.2 L47.7 10.0 L47.2 10.0 L46.7 9.9 L46.2 10.0 L45.6 10.1 L45.1 10.3 L44.5 10.5 L44.0 10.8 L43.5 11.2 L43.0 11.7 L42.5 12.3 L42.2 12.9 L41.9 13.6 L41.6 14.4 L41.5 15.2 L41.4 16.0 L41.5 16.9 L41.6 17.8 L41.9 18.7 L42.3 19.6 L42.8 20.4 L43.5 21.3 L44.2 22.1 L45.1 22.8 L46.1 23.4 L47.3 23.9 L48.5 24.3 L49.7 24.5 L51.1 24.6 L52.5 24.6 L54.0 24.3 L55.4 23.9 L56.9 23.3" fill="none" stroke="#f59e0b" strokeWidth="1.8" opacity="0.85" />;
    case 'spoor-pi':
      return (
        <g fontSize="6" fontWeight="bold" fill="#f59e0b" fontFamily="monospace" opacity="0.9">
          {[
            ['3', -9, 8],
            ['1', 44, 4],
            ['4', -7, 24],
            ['1', 46, 22],
            ['5', -10, 40],
            ['9', 45, 40],
            ['2', -6, 56],
            ['6', 47, 58],
          ].map(([c, x, y], i) => (
            <text key={i} x={x} y={y}>
              {c}
            </text>
          ))}
        </g>
      );
    case 'spoor-matrix':
      return (
        <g fontSize="5" fontFamily="monospace" fill="#22c55e" opacity="0.85">
          {[-8, -2, 42, 48].map((x, k) =>
            [0, 1, 2, 3, 4, 5, 6, 7].map((r) => (
              <text key={`${k}-${r}`} x={x} y={-8 + r * 9 + k * 3} opacity={1 - r * 0.1}>
                {(r + k) % 3 ? '1' : '0'}
              </text>
            )),
          )}
        </g>
      );
    default:
      return null;
  }
}

/** Een Pythagorasboom: op elk vierkant twee kleinere, met een rechthoekige driehoek ertussen. */
function PythagorasBoom({ x, y, zijde, diepte }: { x: number; y: number; zijde: number; diepte: number }) {
  const vierkanten: string[] = [];
  const groei = (ax: number, ay: number, bx: number, by: number, n: number) => {
    // Vierkant op het lijnstuk a-b (naar boven).
    const dx = bx - ax;
    const dy = by - ay;
    const cx = bx + dy;
    const cy = by - dx;
    const ex = ax + dy;
    const ey = ay - dx;
    vierkanten.push(`M${ax.toFixed(2)} ${ay.toFixed(2)} L${bx.toFixed(2)} ${by.toFixed(2)} L${cx.toFixed(2)} ${cy.toFixed(2)} L${ex.toFixed(2)} ${ey.toFixed(2)}Z`);
    if (n <= 0) return;
    // Top van de gelijkbenige rechthoekige driehoek op de bovenzijde.
    const tx = ex + (cx - ex) / 2 + dy / 2;
    const ty = ey + (cy - ey) / 2 - dx / 2;
    groei(ex, ey, tx, ty, n - 1);
    groei(tx, ty, cx, cy, n - 1);
  };
  groei(x, y, x + zijde, y, diepte);
  return (
    <g>
      {vierkanten.map((d, i) => (
        <path key={i} d={d} fill={i < 3 ? '#92400e' : '#16a34a'} stroke="#14532d" strokeWidth="0.2" />
      ))}
    </g>
  );
}
