import { useEffect, useRef, useState, type ReactNode } from 'react';
import { alarm, speel } from '../lib/geluid';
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

/**
 * Roept opWeg op wanneer de leerling terugkomt na meer dan WEG_MS in een ander tabblad of programma.
 * Zolang de leerling te lang weg is, gaat op de laptop een alarm af.
 */
export function useWeg(actief: boolean, opWeg: () => void) {
  const opWegRef = useRef(opWeg);
  opWegRef.current = opWeg;
  useEffect(() => {
    if (!actief) return;
    let sinds: number | null = null;
    let sirene: number | null = null;
    const stilte = () => {
      if (sirene !== null) window.clearInterval(sirene);
      sirene = null;
    };
    const weg = () => {
      sinds ??= Date.now();
      sirene ??= window.setInterval(() => {
        if (sinds !== null && Date.now() - sinds > WEG_MS) alarm();
      }, 1000);
    };
    const terug = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus() || sinds === null) return;
      stilte();
      const duur = Date.now() - sinds;
      sinds = null;
      if (duur > WEG_MS) opWegRef.current();
    };
    const zicht = () => (document.visibilityState === 'hidden' ? weg() : terug());
    document.addEventListener('visibilitychange', zicht);
    window.addEventListener('blur', weg);
    window.addEventListener('focus', terug);
    return () => {
      stilte();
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
export function WegControle({
  be,
  sessieId,
  spelerId,
  actief,
  opWeg,
  children,
}: {
  be: LiveBackend;
  sessieId: string;
  spelerId: string | null;
  actief: boolean;
  /** Een eigen straf (bv. munten, na bevestiging door de leerkracht) in plaats van 30 s wachten. */
  opWeg?: () => void;
  children: ReactNode;
}) {
  const [melding, setMelding] = useState(0);
  const [tot, setTot] = useState(() => {
    try {
      return spelerId ? Number(localStorage.getItem(sleutel(sessieId, spelerId)) ?? 0) : 0;
    } catch {
      return 0;
    }
  });
  const [nu, setNu] = useState(() => Date.now());
  // De speler is na herladen soms pas bekend als het spel al op het scherm staat.
  useEffect(() => {
    if (!spelerId) return;
    try {
      const bewaard = Number(localStorage.getItem(sleutel(sessieId, spelerId)) ?? 0);
      if (bewaard > Date.now()) {
        setTot((t) => Math.max(t, bewaard));
        setNu(Date.now());
      }
    } catch {
      // geen opslag
    }
  }, [sessieId, spelerId]);
  const wacht = actief && nu < tot;
  useEffect(() => {
    if (!wacht) return;
    const id = window.setInterval(() => setNu(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [wacht]);

  useVolledigScherm(actief);
  useWeg(actief && !!spelerId, () => {
    speel('fout');
    // Via de server (die de naam zelf invult): niemand kan zo een klasgenoot laten verdenken.
    void be.meld(sessieId, 'weg').catch(() => undefined);
    if (opWeg) {
      opWeg();
      setMelding(Date.now() + 5000);
      setNu(Date.now());
      return;
    }
    const einde = Date.now() + WACHT_MS;
    setTot(einde);
    setNu(Date.now());
    try {
      localStorage.setItem(sleutel(sessieId, spelerId!), String(einde));
    } catch {
      // niet onthouden: geldt tot de pagina herladen wordt
    }
  });
  const toonMelding = nu < melding;
  useEffect(() => {
    if (!toonMelding) return;
    const id = window.setTimeout(() => setNu(Date.now()), melding - Date.now() + 50);
    return () => window.clearTimeout(id);
  }, [toonMelding, melding]);

  return (
    <>
      <div inert={wacht}>{children}</div>
      {toonMelding && (
        <WegScherm straf="🙈" onSluit={() => setMelding(0)}>
          <span className="text-2xl font-semibold">De leerkracht beslist over je straf.</span>
        </WegScherm>
      )}
      {wacht && (
        <WegScherm straf={`${Math.ceil((tot - nu) / 1000)} s`}>
          <span className="text-2xl font-semibold">wachten omdat je het spel verliet</span>
        </WegScherm>
      )}
    </>
  );
}
