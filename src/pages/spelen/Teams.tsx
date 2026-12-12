import type { Dispatch, SetStateAction } from 'react';
import type { Klas, Leerling, Team } from '../../lib/types';

/** De teams (of bij een live spel: wie aanwezig is). Klik op een naam: naar het volgende team; ✕: afwezig. */
export function Teams({
  teams,
  setTeams,
  afwezig,
  setAfwezig,
  isLive,
  klas,
  kortNaam,
}: {
  teams: Team[];
  setTeams: Dispatch<SetStateAction<Team[]>>;
  afwezig: Leerling[];
  setAfwezig: Dispatch<SetStateAction<Leerling[]>>;
  isLive: boolean;
  klas: Klas | null;
  kortNaam: (l: Leerling) => string;
}) {
  function markeerAfwezig(ti: number, l: Leerling) {
    setTeams((ts) => ts.map((t, i) => (i === ti ? { ...t, leerlingen: t.leerlingen.filter((x) => x.id !== l.id) } : t)));
    setAfwezig((a) => [...a, l]);
  }

  function terugAanwezig(l: Leerling) {
    setAfwezig((a) => a.filter((x) => x.id !== l.id));
    // Bij het kleinste team zetten.
    setTeams((ts) => {
      const kleinste = ts.reduce((best, t, i) => (t.leerlingen.length < ts[best].leerlingen.length ? i : best), 0);
      return ts.map((t, i) => (i === kleinste ? { ...t, leerlingen: [...t.leerlingen, l] } : t));
    });
  }

  function verplaats(ti: number, leerlingId: string) {
    setTeams((ts) => {
      if (ts.length < 2) return ts;
      const l = ts[ti].leerlingen.find((x) => x.id === leerlingId)!;
      const doel = (ti + 1) % ts.length;
      return ts.map((t, i) =>
        i === ti ? { ...t, leerlingen: t.leerlingen.filter((x) => x.id !== leerlingId) } : i === doel ? { ...t, leerlingen: [...t.leerlingen, l] } : t,
      );
    });
  }

  return (
    <>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(teams.length, 3)}, minmax(0, 1fr))` }} hidden={isLive && !klas}>
        {teams.map((t, ti) => (
          <div key={ti} className="rounded-xl border-2 p-3" style={{ borderColor: isLive ? 'var(--color-slate-200)' : t.kleur }}>
            {isLive ? (
              <div className="mb-2 px-1 font-semibold text-slate-600">Aanwezig ({t.leerlingen.length})</div>
            ) : (
              <input
                className="mb-2 w-full rounded border-0 bg-transparent px-1 font-semibold outline-none focus:ring-2"
                style={{ color: t.kleur }}
                value={t.naam}
                onChange={(e) => setTeams((ts) => ts.map((x, i) => (i === ti ? { ...x, naam: e.target.value } : x)))}
                aria-label="Teamnaam"
              />
            )}
            <div className="flex flex-wrap gap-1">
              {t.leerlingen.map((l) => (
                <span key={l.id} className="inline-flex items-center rounded-full bg-slate-100 text-sm">
                  <button type="button" onClick={() => verplaats(ti, l.id)} title="Klik om naar het volgende team te verplaatsen" className="rounded-l-full py-1 pr-1 pl-2.5 hover:bg-slate-200">
                    {kortNaam(l)}
                  </button>
                  <button
                    type="button"
                    onClick={() => markeerAfwezig(ti, l)}
                    title="Afwezig"
                    aria-label={`${l.naam} afwezig`}
                    className="rounded-r-full py-1 pr-2 pl-1 text-slate-400 hover:bg-red-100 hover:text-red-600"
                  >
                    ✕
                  </button>
                </span>
              ))}
              {t.leerlingen.length === 0 && <span className="text-sm text-slate-400">{klas ? 'leeg team' : 'geen namen'}</span>}
            </div>
          </div>
        ))}
      </div>
      {afwezig.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1 text-sm">
          <span className="mr-1 text-slate-500">Afwezig:</span>
          {afwezig.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => terugAanwezig(l)}
              title="Toch aanwezig"
              className="rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-slate-500 line-through hover:bg-slate-50"
            >
              {kortNaam(l)}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
