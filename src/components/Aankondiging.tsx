import { useEffect } from 'react';

let gebied: HTMLElement | null = null;
let timer = 0;
let wisTimer = 0;
let wachtend: string[] = [];

/** Eén onzichtbaar aria-live-gebied voor de hele pagina, zodat schermlezers meldingen voorlezen. */
function liveGebied(): HTMLElement {
  if (gebied?.isConnected) return gebied;
  gebied = document.createElement('div');
  gebied.setAttribute('aria-live', 'polite');
  gebied.setAttribute('role', 'status');
  gebied.className = 'sr-only';
  gebied.dataset.aankondiging = '';
  document.body.appendChild(gebied);
  return gebied;
}

/** Laat een schermlezer `tekst` voorlezen (ook als dezelfde tekst al eens gemeld werd). Meldingen vlak na elkaar worden samengevoegd. */
export function kondigAan(tekst: string) {
  const el = liveGebied();
  el.textContent = '';
  wachtend.push(tekst);
  window.clearTimeout(timer);
  window.clearTimeout(wisTimer);
  timer = window.setTimeout(() => {
    el.textContent = wachtend.join(' ');
    wachtend = [];
    // Daarna weer leeg: oude meldingen horen niet meer bij wat er op het scherm staat.
    wisTimer = window.setTimeout(() => (el.textContent = ''), 7000);
  }, 60);
}

/**
 * Meldt `tekst` aan schermlezers zodra die (of `sleutel`) verandert. Niets wordt getoond. Met de
 * sleutel (bv. het id van het antwoord) wordt een tweede "Juist!" na elkaar ook gemeld.
 */
export function Aankondiging({ tekst, sleutel }: { tekst: string | null | undefined; sleutel?: string | number | null }) {
  useEffect(() => {
    if (tekst) kondigAan(tekst);
  }, [tekst, sleutel]);
  return null;
}
