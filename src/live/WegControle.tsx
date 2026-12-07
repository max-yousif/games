import { useEffect, useRef, useState, type ReactNode } from 'react';
import { speel } from '../lib/geluid';
import type { LiveBackend } from './types';

/** Langer dan dit in een ander tabblad of programma = het spel verlaten. */
export const WEG_MS = 5000;
/** Op het bord: de melding van een leerling die het spel verliet (via de reacties, niet bewaard). */
export const WEG_EMOJI = '🙈';
/** De straf in de spellen zonder platformen: zolang wachten. */
const WACHT_MS = 30_000;

/** Volledig scherm zolang actief: bij de eerste klik, en opnieuw als het afgesloten werd. */
export function useVolledigScherm(actief: boolean) {
  useEffect(() => {
    if (!actief) return;
    const vol = () => {
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
    };
    document.addEventListener('pointerdown', vol);
    return () => document.removeEventListener('pointerdown', vol);
  }, [actief]);
}

/** Roept opWeg op wanneer de leerling terugkomt na meer dan WEG_MS in een ander tabblad of programma. */
export function useWeg(actief: boolean, opWeg: () => void) {
  const opWegRef = useRef(opWeg);
  opWegRef.current = opWeg;
  useEffect(() => {
    if (!actief) return;
    let sinds: number | null = null;
    const weg = () => {
      sinds ??= Date.now();
    };
    const terug = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus() || sinds === null) return;
      const duur = Date.now() - sinds;
      sinds = null;
      if (duur > WEG_MS) opWegRef.current();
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
  }, [actief]);
}

/** Het grote rode scherm na het verlaten van het spel. */
export function WegScherm({ straf, onSluit, children }: { straf: string; onSluit?: () => void; children?: ReactNode }) {
  return (
    <div className="pop fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 text-center text-white" style={{ background: '#dc2626' }} onClick={onSluit} data-weg>
      <span className="text-7xl font-black tracking-tight">EY, TIS HIER TE DOEN!</span>
      <span className="font-mono text-9xl font-black">{straf}</span>
      {children}
    </div>
  );
}

const sleutel = (sessieId: string, spelerId: string) => `games.v1.weg.${sessieId}.${spelerId}`;

/**
 * Tijdens een spel in eigen tempo: volledig scherm, en wie langer dan WEG_MS het spel verlaat, moet
 * 30 seconden wachten (ook na herladen) en verschijnt op het bord.
 */
export function WegControle({ be, sessieId, spelerId, naam, actief, children }: { be: LiveBackend; sessieId: string; spelerId: string | null; naam: string; actief: boolean; children: ReactNode }) {
  const [tot, setTot] = useState(() => {
    try {
      return spelerId ? Number(localStorage.getItem(sleutel(sessieId, spelerId)) ?? 0) : 0;
    } catch {
      return 0;
    }
  });
  const [nu, setNu] = useState(() => Date.now());
  const wacht = actief && nu < tot;
  useEffect(() => {
    if (!wacht) return;
    const id = window.setInterval(() => setNu(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [wacht]);

  useVolledigScherm(actief);
  useWeg(actief && !!spelerId, () => {
    const einde = Date.now() + WACHT_MS;
    setTot(einde);
    setNu(Date.now());
    try {
      localStorage.setItem(sleutel(sessieId, spelerId!), String(einde));
    } catch {
      // niet onthouden: geldt tot de pagina herladen wordt
    }
    speel('fout');
    void be.reageer(sessieId, { emoji: WEG_EMOJI, naam }).catch(() => undefined);
  });

  return (
    <>
      <div inert={wacht}>{children}</div>
      {wacht && (
        <WegScherm straf={`${Math.ceil((tot - nu) / 1000)} s`}>
          <span className="text-2xl font-semibold">wachten omdat je het spel verliet</span>
        </WegScherm>
      )}
    </>
  );
}
