import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { foutTekst } from './Invoer';
import { isKeuzeNr, samenvoegen, teamId, teamKleur, teamNaam, volgendeKeuzeNr } from './teamspel';
import { isEcht, isGetekend } from './handtekening';
import type { LiveAntwoord, LiveBackend, LiveSessie } from './types';

/**
 * Escape room, whodunit of Murder Mystery in teams, op de laptop: eerst eventueel een team kiezen,
 * daarna het gewone spel met de gedeelde voortgang van het team (alsof het team één speler is).
 */
export function TeamspelSpeler({
  be,
  sessie,
  antwoorden,
  spelerId,
  spel,
}: {
  be: LiveBackend;
  sessie: LiveSessie;
  antwoorden: LiveAntwoord[];
  spelerId: string | null;
  spel: (antwoorden: LiveAntwoord[], spelerId: string | null) => ReactNode;
}) {
  const live = sessie.oplossing?.teamspel;
  const team = live && spelerId ? live.teamVan[spelerId] : undefined;
  const [fout, setFout] = useState<string | null>(null);

  // De gedeelde voortgang van het team (van het bord, via het kanaal van het team). Met een sleutel
  // enkel wat het bord ondertekende: een leerling kan zo geen valse voortgang naar een team sturen.
  const [gedeeld, setGedeeld] = useState<LiveAntwoord[]>([]);
  // Als tekst: de sessie komt bij elke wijziging als nieuw object binnen (anders telkens opnieuw volgen).
  const sleutelTekst = sessie.teamspel?.sleutel ? JSON.stringify(sessie.teamspel.sleutel) : '';
  useEffect(() => {
    const sleutel = sleutelTekst ? (JSON.parse(sleutelTekst) as JsonWebKey) : null;
    setGedeeld([]);
    if (team === undefined) return;
    let volgnummer = 0;
    return be.volgTeam(sessie.id, team, (data) => {
      if (!sleutel) {
        if (Array.isArray(data)) setGedeeld(data as LiveAntwoord[]);
        return;
      }
      const nr = ++volgnummer;
      void isEcht(sleutel, data).then((echt) => {
        if (!echt || nr !== volgnummer || !isGetekend(data)) return;
        const lijst = JSON.parse(data.t) as unknown;
        if (Array.isArray(lijst)) setGedeeld(lijst as LiveAntwoord[]);
      });
    });
  }, [be, sessie.id, team, sleutelTekst]);
  const eigen = useMemo(() => antwoorden.filter((a) => a.spelerId === spelerId), [antwoorden, spelerId]);
  const samen = useMemo(() => (team === undefined ? [] : samenvoegen(gedeeld, eigen, teamId(team))), [gedeeld, eigen, team]);

  if (live?.fase === 'keuze' && live.keuze && sessie.status === 'bezig') {
    const k = live.keuze;
    const gekozen = k.leden.findIndex((l) => l.some((x) => x.id === spelerId));
    const keuzes = eigen.filter((a) => isKeuzeNr(a.vraagNr)).sort((a, b) => a.tijdMs - b.tijdMs);
    const laatste = keuzes.at(-1);
    if (gekozen >= 0) {
      return (
        <Kaart>
          <div className="text-xl" data-gekozen>
            ✓ Je zit in{' '}
            <span className="font-bold" style={{ color: teamKleur(gekozen) }}>
              {teamNaam(gekozen)}
            </span>
            <div className="mt-1 text-base text-slate-600">{k.leden[gekozen].map((x) => x.naam).join(', ')}</div>
            <div className="mt-3 text-base text-slate-500">Wacht tot de leerkracht start.</div>
          </div>
        </Kaart>
      );
    }
    if (laatste && laatste.juist === null) return <Kaart>⏳</Kaart>;
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">🙋 Kies je team</h1>
        {laatste?.juist === false && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">Dat team was al volzet. Kies een ander team.</p>}
        {fout && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">{fout}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {k.leden.map((leden, i) => {
            const vol = leden.length >= k.max;
            return (
              <button
                key={i}
                type="button"
                disabled={vol}
                onClick={() => {
                  setFout(null);
                  void be.antwoord(sessie.id, volgendeKeuzeNr(eigen), String(i)).catch((e) => setFout(foutTekst(e)));
                }}
                className="rounded-2xl border-4 bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ borderColor: teamKleur(i) }}
                data-team-knop={i}
              >
                <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: teamKleur(i) }}>
                  {teamNaam(i)}
                  <span className="font-mono text-base text-slate-500">{vol ? 'volzet' : `${leden.length}/${k.max}`}</span>
                </div>
                <div className="mt-1 min-h-6 text-slate-600">{leden.map((x) => x.naam).join(', ')}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Nog geen team (wachtzaal of net binnen): het gewone wachtscherm van het spel.
  if (sessie.status === 'lobby' || !live || team === undefined) {
    if (sessie.status === 'bezig') return <Kaart>Even wachten op je team…</Kaart>;
    return spel(antwoorden, spelerId);
  }

  const leden = Object.entries(live.teamVan).filter(([, t]) => t === team).map(([id]) => id);
  const namen = sessie.stand.find((r) => r.id === teamId(team))?.naam.replace(/^[^(]*\(|\)$/g, '');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full px-4 py-1.5 text-lg font-bold text-white" style={{ background: teamKleur(team) }} data-mijn-team>
          {teamNaam(team)}
        </span>
        <span className="text-slate-600">{namen && namen !== teamNaam(team) ? namen : `${leden.length} spelers`}</span>
      </div>
      {spel(samen, teamId(team))}
    </div>
  );
}

function Kaart({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-surface p-6 text-center text-lg shadow-sm">{children}</div>;
}
