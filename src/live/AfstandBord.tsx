import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { heeftKnop, PAUZE, VERDER, voegSamen, type AfstandDeel, type AfstandToestand } from './afstand';
import type { LiveBackend, LiveSessie } from './types';

/*
 * Op het bord: verzamelt wat het spel (en de wachtzaal) te bedienen geeft, zet dat klaar voor de
 * afstandsbediening en voert de opdrachten van de gsm uit. Toont ook de pauze.
 */

interface Bijdrage {
  deel: AfstandDeel;
  acties: Record<string, () => unknown>;
  /** Enkel het spel zelf: de pauze zoals de server ze kent (null = pauzeren kan nu niet). */
  pauze?: boolean | null;
}

interface Register {
  zet(id: string, b: Bijdrage | null): void;
  zetPauze(p: boolean): void;
}

// Het register verandert niet (anders zou elk deel zich opnieuw aanmelden); de pauze apart.
const AfstandContext = createContext<Register | null>(null);
const PauzeContext = createContext<boolean | null>(null);

/** Wanneer wijzigingen naar de gsm gaan (samengenomen). */
const ZEND_MS = 400;

export function AfstandBord({ be, sessieId, spel, titel, code, children }: { be: LiveBackend; sessieId: string; spel: string; titel: string; code: string; children: ReactNode }) {
  const bijdragen = useRef(new Map<string, Bijdrage>());
  const [pauze, setPauze] = useState<boolean | null>(null);
  const timer = useRef<number | null>(null);
  const laatst = useRef('');
  const toestand = useRef<AfstandToestand | null>(null);

  const register = useMemo<Register>(() => {
    const samen = (): AfstandToestand => {
      const lijst = [...bijdragen.current.values()];
      const p = lijst.find((b) => b.pauze !== undefined)?.pauze ?? null;
      return voegSamen({ spel, titel, code, pauze: p }, lijst.map((b) => b.deel));
    };
    const zend = () => {
      timer.current = null;
      const t = samen();
      toestand.current = t;
      setPauze(t.pauze);
      const json = JSON.stringify(t);
      if (json === laatst.current) return;
      laatst.current = json;
      be.zetAfstand(sessieId, t).catch(() => {
        // Opnieuw proberen bij de volgende wijziging (of zonder bijgewerkt schema: dan niet).
        laatst.current = '';
      });
    };
    return {
      zet(id, b) {
        if (b) bijdragen.current.set(id, b);
        else bijdragen.current.delete(id);
        toestand.current = samen();
        timer.current ??= window.setTimeout(zend, ZEND_MS);
      },
      zetPauze: (p) => void be.wijzigSessie(sessieId, { pauze: p }).catch(() => undefined),
    };
  }, [be, sessieId, spel, titel, code]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  // Opdrachten van de gsm: enkel knoppen die nu op het bord bestaan.
  useEffect(
    () =>
      be.volgOpdrachten(sessieId, ({ knop }) => {
        const t = toestand.current;
        if (!t || !heeftKnop(t, knop)) return;
        if (knop === PAUZE || knop === VERDER) return register.zetPauze(knop === PAUZE);
        for (const b of bijdragen.current.values()) {
          if (b.acties[knop]) {
            void b.acties[knop]();
            return;
          }
        }
      }),
    [be, sessieId, register],
  );

  return (
    <AfstandContext.Provider value={register}>
      <PauzeContext.Provider value={pauze}>{children}</PauzeContext.Provider>
      {pauze && (
        <div className="pop fixed inset-0 z-[90] flex flex-col items-center justify-center gap-6 bg-indigo-700/95 text-center text-white" data-pauze-bord>
          <span className="text-9xl">⏸</span>
          <span className="text-7xl font-black tracking-tight">Pauze</span>
          <button type="button" onClick={() => register.zetPauze(false)} className="mt-4 cursor-pointer rounded-2xl bg-white px-10 py-4 text-3xl font-bold text-indigo-700 shadow-lg hover:brightness-95">
            ▶ Verder
          </button>
        </div>
      )}
    </AfstandContext.Provider>
  );
}

/** Kan dit spel nu gepauzeerd worden? Enkel tijdens het spel zelf. */
export const pauzeVan = (server: LiveSessie | null | undefined): boolean | null =>
  server && (server.status === 'vraag' || server.status === 'antwoord' || server.status === 'bezig') ? !!server.pauze : null;

/**
 * Wat dit deel van het bord op de afstandsbediening zet. `acties` geeft per knop-id wat er moet
 * gebeuren; `server` (enkel vanuit het spel zelf) bepaalt of pauzeren kan.
 */
export function useAfstand(deel: AfstandDeel, acties: Record<string, () => unknown>, server?: LiveSessie | null) {
  const r = useContext(AfstandContext);
  const id = useId();
  const json = JSON.stringify(deel);
  const pauze = server === undefined ? undefined : pauzeVan(server);
  const actiesRef = useRef(acties);
  actiesRef.current = acties;
  // De acties via een ref: altijd de nieuwste, zonder bij elke render opnieuw te zenden.
  const proxy = useMemo(
    () =>
      new Proxy({} as Record<string, () => unknown>, {
        get: (_, k: string) => actiesRef.current[k],
      }),
    [],
  );
  useLayoutEffect(() => {
    r?.zet(id, { deel: JSON.parse(json) as AfstandDeel, acties: proxy, ...(pauze !== undefined ? { pauze } : {}) });
  }, [r, id, json, pauze, proxy]);
  useEffect(() => () => r?.zet(id, null), [r, id]);
}

/** Voor de bovenbalk van het bord: pauzeren (of verder) als dat nu kan. */
export function usePauzeKnop(): { pauze: boolean | null; zet: (p: boolean) => void } | null {
  const r = useContext(AfstandContext);
  const pauze = useContext(PauzeContext);
  return r ? { pauze, zet: r.zetPauze } : null;
}
