import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { heeftKnop, later, PAUZE, VERDER, verschil, voegSamen, type AfstandDeel, type AfstandToestand } from './afstand';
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
  /** Enkel het spel zelf: sinds wanneer de klok loopt (schuift op na een pauze). */
  vraagStart?: string | null;
  /** Na een pauze van zoveel ms: wat het spel zelf nog moet opschuiven. */
  opVerder?: (ms: number) => void;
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

/** De lopende pauze (blijft bewaard als het bord herladen wordt). */
interface PauzeStand {
  sinds: number;
  /** De start van de klok bij het begin van de pauze: begint er tijdens de pauze een nieuwe vraag, dan telt enkel de rest. */
  start: string | null;
  /** Pauzetijd die nog niet bij de start geteld is, omdat Verder mislukte (geen verbinding). */
  tegoed: number;
}
const pauzeSleutel = (sessieId: string) => `games.v1.pauzeSinds.${sessieId}`;
function leesPauze(sessieId: string): PauzeStand | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(pauzeSleutel(sessieId)) ?? 'null') as PauzeStand | null;
    return typeof p?.sinds === 'number' ? p : null;
  } catch {
    return null;
  }
}
const bewaarPauze = (sessieId: string, p: PauzeStand) => sessionStorage.setItem(pauzeSleutel(sessieId), JSON.stringify(p));

export function AfstandBord({ be, sessieId, spel, titel, code, children }: { be: LiveBackend; sessieId: string; spel: string; titel: string; code: string; children: ReactNode }) {
  const bijdragen = useRef(new Map<string, Bijdrage>());
  const [pauze, setPauze] = useState<boolean | null>(null);
  const timer = useRef<number | null>(null);
  const laatst = useRef('');
  const toestand = useRef<AfstandToestand | null>(null);

  const register = useMemo<Register>(() => {
    let verderBezig = false;
    const hetSpel = () => [...bijdragen.current.values()].find((b) => b.pauze !== undefined);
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
        // Een nieuwe vraag tijdens de pauze: haar klok staat pas stil vanaf nu.
        const p = b?.pauze && b.vraagStart ? leesPauze(sessieId) : null;
        if (p && !verderBezig && verschil(p.start, b!.vraagStart) !== 0) bewaarPauze(sessieId, { sinds: Date.now(), start: b!.vraagStart!, tegoed: 0 });
        toestand.current = samen();
        timer.current ??= window.setTimeout(zend, ZEND_MS);
      },
      zetPauze(p) {
        // De klok staat stil: na de pauze schuift de start van het spel op met de duur ervan.
        const start = hetSpel()?.vraagStart ?? null;
        if (p) {
          if (hetSpel()?.pauze) return;
          bewaarPauze(sessieId, { sinds: Date.now(), start, tegoed: 0 });
          void be.wijzigSessie(sessieId, { pauze: true }).catch(() => sessionStorage.removeItem(pauzeSleutel(sessieId)));
          return;
        }
        if (verderBezig) return;
        verderBezig = true;
        const stand = leesPauze(sessieId);
        const nu = Date.now();
        const duur = stand ? Math.max(0, nu - stand.sinds) : 0;
        const totaal = duur + (stand?.tegoed ?? 0);
        // De klokken van het bord zelf eerst: zodra de server verder gaat, moeten ze juist staan.
        if (duur) for (const b of bijdragen.current.values()) b.opVerder?.(duur);
        void be
          .wijzigSessie(sessieId, { pauze: false, ...(totaal && start ? { vraagStart: later(start, totaal) } : {}) })
          .then(
            // (Werd er intussen opnieuw gepauzeerd, dan blijft die pauze staan.)
            () => leesPauze(sessieId)?.sinds === stand?.sinds && sessionStorage.removeItem(pauzeSleutel(sessieId)),
            // Nog altijd pauze: bij een nieuwe poging telt ook deze tijd mee.
            () => bewaarPauze(sessieId, { sinds: nu, start, tegoed: totaal }),
          )
          .finally(() => (verderBezig = false));
      },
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
 * gebeuren; `server` (enkel vanuit het spel zelf) bepaalt of pauzeren kan. `opVerder` krijgt na
 * een pauze de duur ervan, voor klokken die niet op de start van de server lopen.
 */
export function useAfstand(deel: AfstandDeel, acties: Record<string, () => unknown>, server?: LiveSessie | null, opVerder?: (ms: number) => void) {
  const r = useContext(AfstandContext);
  const id = useId();
  const json = JSON.stringify(deel);
  const pauze = server === undefined ? undefined : pauzeVan(server);
  const vraagStart = server?.vraagStart;
  const actiesRef = useRef(acties);
  actiesRef.current = acties;
  const verderRef = useRef(opVerder);
  verderRef.current = opVerder;
  // De acties via een ref: altijd de nieuwste, zonder bij elke render opnieuw te zenden.
  const proxy = useMemo(
    () =>
      new Proxy({} as Record<string, () => unknown>, {
        get: (_, k: string) => actiesRef.current[k],
      }),
    [],
  );
  useLayoutEffect(() => {
    r?.zet(id, {
      deel: JSON.parse(json) as AfstandDeel,
      acties: proxy,
      opVerder: (ms) => verderRef.current?.(ms),
      ...(pauze !== undefined ? { pauze, vraagStart } : {}),
    });
  }, [r, id, json, pauze, vraagStart, proxy]);
  useEffect(() => () => r?.zet(id, null), [r, id]);
}

/** Voor de bovenbalk van het bord: pauzeren (of verder) als dat nu kan. */
export function usePauzeKnop(): { pauze: boolean | null; zet: (p: boolean) => void } | null {
  const r = useContext(AfstandContext);
  const pauze = useContext(PauzeContext);
  return r ? { pauze, zet: r.zetPauze } : null;
}
