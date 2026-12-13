/**
 * Python-code van leerlingen testen op de laptop van de leerkracht (Codewedstrijd), met Pyodide in
 * een worker. Elke inzending krijgt een verse worker (niets blijft hangen van een vorige leerling);
 * er staan er altijd een paar klaar, zodat een test meteen kan starten. Loopt de code te lang (bv.
 * een oneindige lus), dan wordt de worker gestopt.
 */

export interface PythonTest {
  /** De argumenten als Python, bv. "3, 4" of "[1, 2]". */
  invoer: string;
  /** Het verwachte resultaat als Python, bv. "7" of "'abc'". */
  verwacht: string;
  /** Verborgen test: loopt als laatste, zonder dat de uitvoer (print) terugkomt. */
  verborgen?: boolean;
}

export interface TestUitslag {
  /** De code kon niet starten (bv. een SyntaxError) of de functie ontbreekt. */
  fout?: string;
  /** Per test: juist, wat de functie teruggaf, of de fout. */
  resultaten?: { ok: boolean; kreeg?: string; fout?: string }[];
  /** Wat de code afdrukte (print). */
  uitvoer?: string;
}

const TIJD_MS = 4000;
const KLAAR_AANTAL = 3;

type Wachtende = { worker: Worker; klaar: Promise<Worker> };

let voorraad: Wachtende[] = [];
const maakWorker = () => new Worker(new URL('./pythonWorker.ts', import.meta.url), { type: 'module' });
const indexURL = () => new URL('pyodide/', document.baseURI).href;

// Eén keer Python volledig laden (± 1,5 s) en daar een momentopname van nemen: elke verse worker
// start daaruit in een fractie van die tijd. Lukt dat niet, dan laadt elke worker Python gewoon zelf.
let momentopname: Promise<Uint8Array | null> | null = null;
function neemMomentopname(): Promise<Uint8Array | null> {
  momentopname ??= new Promise((ok) => {
    const w = maakWorker();
    const klaar = (b: Uint8Array | null) => {
      w.terminate();
      ok(b);
    };
    w.onmessage = (e: MessageEvent) => klaar(e.data?.soort === 'momentopname' ? (e.data.b as Uint8Array) : null);
    w.onerror = () => klaar(null);
    w.postMessage({ soort: 'momentopname', indexURL: indexURL() });
  });
  return momentopname;
}

function nieuweWorker(): Wachtende {
  const worker = maakWorker();
  const klaar = new Promise<Worker>((ok, nok) => {
    worker.onmessage = (e: MessageEvent) => {
      if (e.data?.soort === 'klaar') ok(worker);
      else if (e.data?.soort === 'mislukt') nok(new Error(e.data.bericht));
    };
    worker.onerror = (e) => nok(new Error(e.message));
    void neemMomentopname().then((b) => worker.postMessage({ soort: 'start', indexURL: indexURL(), ...(b ? { momentopname: b } : {}) }));
  });
  // Niet laten hangen als niemand erop wacht.
  klaar.catch(() => undefined);
  return { worker, klaar };
}

/** Een paar workers alvast laden (bv. in de wachtruimte), zodat de eerste test meteen kan. */
export function warmPython() {
  while (voorraad.length < KLAAR_AANTAL) voorraad.push(nieuweWorker());
}

/** Alles stoppen (einde van het spel). */
export function stopPython() {
  for (const w of voorraad) w.worker.terminate();
  voorraad = [];
  momentopname = null;
}

/** De functie van een leerling testen. Gooit enkel als Python zelf niet kan laden. */
export async function testPython(code: string, functie: string, tests: readonly PythonTest[]): Promise<TestUitslag> {
  warmPython();
  const { worker, klaar } = voorraad.shift()!;
  warmPython();
  await klaar;
  const kenmerk = crypto.randomUUID();
  try {
    return await new Promise<TestUitslag>((ok) => {
      const stop = window.setTimeout(() => ok({ fout: 'Je code bleef te lang lopen (een oneindige lus?).' }), TIJD_MS);
      worker.onmessage = (e: MessageEvent) => {
        // Enkel de echte uitslag telt (met het geheime kenmerk).
        if (e.data?.soort !== 'uitslag' || e.data.kenmerk !== kenmerk) return;
        window.clearTimeout(stop);
        const { fout, resultaten, uitvoer } = e.data as TestUitslag;
        ok({ fout, resultaten, uitvoer });
      };
      worker.postMessage({ soort: 'test', kenmerk, code, functie, tests: JSON.stringify(tests) });
    });
  } finally {
    worker.terminate();
  }
}
