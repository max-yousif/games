import { useState } from 'react';
import { Schijf } from '../components/Schijf';
import { bouwRooster, KOLOMMEN, vrijeRij, winnaar } from '../lib/connectFour';
import type { Zet } from '../lib/types';

/** Een vier-op-een-rij-rooster; met onKies kan je een kolom kiezen. */
export function VierBord({ zetten, kleur, onKies, kiesKleur, maat = 'groot' }: { zetten: readonly Zet[]; kleur: (team: number) => string; onKies?: (kolom: number) => void; kiesKleur?: string; maat?: 'groot' | 'klein' | 'mini' }) {
  const [hover, setHover] = useState<number | null>(null);
  const rooster = bouwRooster(zetten);
  const win = winnaar(rooster);
  const winVakjes = new Set(win?.vakjes.map(([r, k]) => `${r},${k}`));
  const laatste = zetten.at(-1);
  return (
    <div
      className={`mx-auto grid w-full ${maat === 'mini' ? 'max-w-[13rem] gap-1 rounded-xl p-1.5' : maat === 'klein' ? 'max-w-xs gap-1 rounded-xl p-1.5' : 'max-w-md gap-1.5 rounded-2xl p-2'} bg-gray-800 shadow-md`}
      style={{ gridTemplateColumns: `repeat(${KOLOMMEN}, minmax(0, 1fr))` }}
      onMouseLeave={() => setHover(null)}
    >
      {rooster.map((rij, ri) =>
        rij.map((cel, ki) => {
          const vrij = vrijeRij(rooster, ki) !== null;
          const kan = !!onKies && vrij;
          const nieuw = laatste && laatste.kolom === ki && cel !== null && ri === rooster.findIndex((r) => r[ki] !== null);
          const voorbeeld = kan && hover === ki && cel === null && vrijeRij(rooster, ki) === ri;
          return (
            <button
              key={`${ri},${ki}`}
              type="button"
              disabled={!kan}
              tabIndex={ri === 0 && kan ? 0 : -1}
              onMouseEnter={() => setHover(ki)}
              onClick={() => kan && onKies!(ki)}
              className={`aspect-square rounded-full ${kan ? 'cursor-pointer' : 'cursor-default'} ${kan && hover === ki ? 'bg-slate-300' : 'bg-surface'}`}
              aria-label={ri === 0 ? `Kolom ${ki + 1}` : undefined}
              data-kolom={ri === 0 && kan ? ki : undefined}
            >
              {cel !== null && (
                <Schijf
                  team={cel}
                  kleur={kleur(cel)}
                  className={`${nieuw ? 'disc-drop' : ''} ${winVakjes.has(`${ri},${ki}`) ? 'ring-4 ring-amber-300' : ''}`}
                  style={{ ['--drop-from' as string]: `-${(ri + 1) * 110}%` }}
                />
              )}
              {voorbeeld && <span className="block h-full w-full rounded-full opacity-40" style={{ background: kiesKleur }} />}
            </button>
          );
        }),
      )}
    </div>
  );
}
