/// <reference lib="webworker" />
/**
 * Voert de Python-code van een leerling uit met Pyodide, in een aparte worker: zonder toegang tot de
 * pagina, de browseropslag of het account van de leerkracht. De laptop van de leerkracht stopt de
 * worker als de code te lang loopt (zie python.ts).
 */

type Py = {
  runPython: (code: string) => unknown;
  globals: { get: (k: string) => (...a: string[]) => unknown };
  setStdout: (o: { batched: (s: string) => void }) => void;
  makeMemorySnapshot?: () => Uint8Array;
};

let py: Py | null = null;
let uitvoer = '';
/** Tijdens de verborgen tests: niets van de uitvoer terugsturen (een print zou de invoer verraden). */
let stil = false;

// De testronde in Python, in twee stappen die JavaScript oproept: eerst de code van de leerling laden,
// dan elke test apart. De hulpfuncties zitten in een afgesloten functie (niet bereikbaar via
// __main__) en houden alles vast wat ze nodig hebben vóór de code van de leerling loopt; enkel gewone
// waarden worden vergeleken: een eigen object dat zich "altijd gelijk" noemt, telt niet.
const HARNAS = `
def _maak():
    import builtins, math, sys, traceback
    _isclose, _tb, _stdout = math.isclose, traceback.extract_tb, sys.stdout
    _type, _all, _zip, _len, _repr, _bool, _callable = type, all, zip, len, repr, bool, callable
    _eval, _exec, _compile, _Base, _getattr = eval, exec, compile, BaseException, getattr
    # De tests rekenen met de echte ingebouwde functies, ook als de code van de leerling ze vervangt.
    _schoon = {'__builtins__': dict(builtins.__dict__)}
    _GEWOON = (int, float, str, bool, type(None), list, tuple, dict, set, frozenset)
    staat = {}

    def kort(e):
        regel = _getattr(e, 'lineno', None)
        if regel is None:
            for f in _tb(e.__traceback__):
                if f.filename == 'jouw_code.py':
                    regel = f.lineno
        # Bij een SyntaxError enkel de boodschap (die zegt anders zelf ook nog bestand en regel).
        tekst = _getattr(e, 'msg', None) if _type(e) in (SyntaxError, IndentationError, TabError) else None
        return f"{_type(e).__name__}: {tekst or e}" + (f" (regel {regel})" if regel else "")

    def gewoon(x):
        t = _type(x)
        if t not in _GEWOON:
            return False
        if t in (list, tuple, set, frozenset):
            return _all(gewoon(y) for y in x)
        if t is dict:
            return _all(gewoon(k) and gewoon(v) for k, v in x.items())
        return True

    def gelijk(a, b):
        if not gewoon(a):
            return False
        ta, tb = _type(a), _type(b)
        if ta in (int, float) and tb in (int, float):
            return _isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)
        if ta is not tb:
            return False
        if ta in (list, tuple):
            return _len(a) == _len(b) and _all(gelijk(x, y) for x, y in _zip(a, b))
        if ta is dict:
            return a.keys() == b.keys() and _all(gelijk(a[k], b[k]) for k in a)
        return a == b

    def geen_input(*a, **k):
        raise RuntimeError("input() werkt hier niet: gebruik de parameters van de functie.")

    def laad(code, functie):
        ns = {'__name__': 'jouw_code', 'input': geen_input}
        try:
            _exec(_compile(code, 'jouw_code.py', 'exec'), ns)
        except _Base as e:
            return kort(e)
        f = ns.get(functie)
        if not _callable(f):
            return f"De functie {functie} bestaat niet."
        staat['f'] = f
        return ''

    def een(invoer, verwacht):
        try:
            args = _eval("(" + invoer + ",)", _schoon) if invoer.strip() else ()
            v = _eval(verwacht, _schoon)
        except _Base as e:
            return {'ok': False, 'fout': "Fout in de test zelf: " + kort(e)}
        try:
            kreeg = staat['f'](*args)
        except _Base as e:
            return {'ok': False, 'fout': kort(e)}
        return {'ok': _bool(gelijk(kreeg, v)), 'kreeg': _repr(kreeg)[:200]}

    def spoel():
        try:
            _stdout.flush()
        except _Base:
            pass

    return laad, een, spoel

_laad, _een, _spoel = _maak()
del _maak

# Geen toegang tot JavaScript (en zo tot de browser) vanuit de code van de leerling.
import sys
for _m in ('js', 'pyodide_js', 'pyodide', 'pyodide.ffi', 'pyodide.code', 'pyodide.http'):
    sys.modules.pop(_m, None)
class _Blokkeer:
    def find_spec(self, naam, pad=None, doel=None):
        if naam.split('.')[0] in ('js', 'pyodide_js', 'pyodide', '_pyodide', 'micropip'):
            raise ImportError(f"{naam} is hier niet beschikbaar")
        return None
sys.meta_path.insert(0, _Blokkeer())
`;

type Laad = (o: { indexURL: string; _makeSnapshot?: boolean; _loadSnapshot?: Uint8Array }) => Promise<Py>;
const laadPyodide = async (indexURL: string) => ((await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`)) as { loadPyodide: Laad }).loadPyodide;

/** Een momentopname van een vers geladen Python: daaruit start elke volgende worker veel sneller. */
async function maakMomentopname(indexURL: string): Promise<Uint8Array> {
  const p = await (await laadPyodide(indexURL))({ indexURL, _makeSnapshot: true });
  p.runPython('import builtins, math, sys, traceback');
  return p.makeMemorySnapshot!();
}

async function start(indexURL: string, momentopname?: Uint8Array) {
  const laad = await laadPyodide(indexURL);
  let p: Py;
  try {
    p = momentopname ? await laad({ indexURL, _loadSnapshot: momentopname }) : await laad({ indexURL });
  } catch (fout) {
    if (!momentopname) throw fout;
    p = await laad({ indexURL });
  }
  p.setStdout({ batched: (s) => void (stil || (uitvoer = (uitvoer + s + '\n').slice(0, 2000))) });
  p.runPython(HARNAS);
  // Pyodide is geladen: geen netwerk of opslag meer voor de code die volgt.
  const g = self as unknown as Record<string, unknown>;
  for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'indexedDB', 'caches', 'importScripts', 'BroadcastChannel']) {
    try {
      Object.defineProperty(g, k, { value: undefined, configurable: false, writable: false });
    } catch {
      // niet te overschrijven: dan maar zo
    }
  }
  py = p;
}

// Elke worker test maar één inzending (een verse Python voor elke leerling); de uitslag draagt een
// geheim kenmerk dat de code van de leerling niet kent (geen valse uitslag via JavaScript).
let gebruikt = false;
self.onmessage = async (e: MessageEvent) => {
  const m = e.data as { soort: 'momentopname'; indexURL: string } | { soort: 'start'; indexURL: string; momentopname?: Uint8Array } | { soort: 'test'; kenmerk: string; code: string; functie: string; tests: string };
  if (m.soort === 'momentopname') {
    try {
      const b = await maakMomentopname(m.indexURL);
      self.postMessage({ soort: 'momentopname', b }, [b.buffer]);
    } catch (fout) {
      self.postMessage({ soort: 'mislukt', bericht: String(fout) });
    }
    return;
  }
  if (m.soort === 'start') {
    try {
      await start(m.indexURL, m.momentopname);
      self.postMessage({ soort: 'klaar' });
    } catch (fout) {
      self.postMessage({ soort: 'mislukt', bericht: String(fout) });
    }
    return;
  }
  if (!py || gebruikt) return;
  gebruikt = true;
  const { kenmerk } = m;
  const zend = self.postMessage.bind(self);
  uitvoer = '';
  try {
    // De functies van de testronde nemen vóór de code van de leerling loopt (die kan __main__ wijzigen).
    const [laad, een, spoel] = ['_laad', '_een', '_spoel'].map((k) => py!.globals.get(k));
    const fout = laad(m.code, m.functie);
    if (fout) {
      zend({ soort: 'uitslag', kenmerk, fout: String(fout), uitvoer });
      return;
    }
    // Eerst de zichtbare tests, dan de verborgen (zonder uitvoer). Rechtstreeks als argumenten: de
    // verborgen tests komen pas in Python als er niets meer naar de leerling gaat.
    const tests = JSON.parse(m.tests) as { invoer: string; verwacht: string; verborgen?: boolean }[];
    const resultaten: unknown[] = new Array(tests.length);
    for (const verborgen of [false, true]) {
      if (verborgen) {
        spoel();
        stil = true;
      }
      tests.forEach((t, i) => {
        if (!!t.verborgen !== verborgen) return;
        // Als gewone waarden overnemen (niet via json in Python, dat de code van de leerling kan wijzigen).
        const r = een(t.invoer, t.verwacht) as { toJs: (o: object) => { ok: unknown; kreeg?: unknown; fout?: unknown }; destroy: () => void };
        const { ok, kreeg, fout } = r.toJs({ dict_converter: Object.fromEntries });
        r.destroy();
        resultaten[i] = { ok: ok === true, ...(typeof kreeg === 'string' ? { kreeg } : {}), ...(typeof fout === 'string' ? { fout } : {}) };
      });
    }
    zend({ soort: 'uitslag', kenmerk, resultaten, uitvoer });
  } catch (fout) {
    zend({ soort: 'uitslag', kenmerk, fout: String(fout).split('\n').slice(-1)[0], uitvoer });
  }
};
