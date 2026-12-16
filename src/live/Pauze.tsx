import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

/*
 * De pauze op de laptop van de leerling: de leerkracht zet het spel stil (met de afstandsbediening
 * of op het bord). Het spelscherm meldt de pauze hier; PauzeLaag legt er een scherm over en zet de
 * rest van de pagina stil (niets aanklikken of typen).
 */

let pauze = false;
const luisteraars = new Set<() => void>();

function zet(p: boolean) {
  if (p === pauze) return;
  pauze = p;
  for (const l of luisteraars) l();
}

/** Voor de klokken op de laptop: tijdens de pauze staan ze stil. */
export const isGepauzeerd = () => pauze;

/** Het spelscherm: is het spel nu gepauzeerd? */
export function useMeldPauze(actief: boolean) {
  useEffect(() => {
    zet(actief);
    return () => zet(false);
  }, [actief]);
}

const abonneer = (l: () => void) => {
  luisteraars.add(l);
  return () => luisteraars.delete(l);
};

export function PauzeLaag() {
  const p = useSyncExternalStore(abonneer, () => pauze);
  useEffect(() => {
    const root = document.getElementById('root');
    if (!p || !root) return;
    root.inert = true;
    (document.activeElement as HTMLElement | null)?.blur?.();
    return () => {
      root.inert = false;
    };
  }, [p]);
  if (!p) return null;
  return createPortal(
    <div className="pop fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-indigo-700 text-center text-white" data-pauze>
      <span className="text-9xl">⏸</span>
      <span className="text-6xl font-black tracking-tight">Even opletten!</span>
      <span className="text-2xl font-semibold opacity-80">Kijk naar het bord.</span>
    </div>,
    document.body,
  );
}
