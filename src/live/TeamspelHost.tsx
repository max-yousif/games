import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Button } from '../components/ui';
import { speel } from '../lib/geluid';
import type { Sessie } from '../lib/types';
import { schermNaam } from './logic';
import { onderteken } from './handtekening';
import { maxPerTeam, verwerkKeuzes, vulAan } from './teamkeuze';
import { isKeuzeNr, naarTeam, samenvatting, teamId, teamKleur, teamNaam, teamSpelers, type TeamspelLive } from './teamspel';
import { aantalTouwTeams } from './touwtrek';
import { maakTouwTeams } from './TouwtrekHost';
import type { LiveAntwoord, LiveBackend, LiveSessie, LiveSpeler } from './types';

type Toestand = NonNullable<NonNullable<Sessie['live']>['teamspel']>;

/**
 * Teams in de escape room, whodunit en Murder Mystery (op het bord): de teams maken of laten kiezen,
 * de antwoorden per team, en elk team zijn gedeelde voortgang doorsturen. Zonder teams verandert er niets.
 */
export function useTeamspel(opts: {
  sessie: Sessie;
  onUpdate: (s: Sessie) => void;
  be: LiveBackend;
  server: LiveSessie | null | undefined;
  spelers: LiveSpeler[];
  antwoorden: LiveAntwoord[];
}) {
  const { sessie, onUpdate, be, server, spelers, antwoorden } = opts;
  const live = sessie.live!;
  const t: Toestand | undefined = live.teamspel;
  const sessieRef = useRef(sessie);
  sessieRef.current = sessie;
  const bewaar = (nieuw: Partial<Toestand>) => {
    const s = sessieRef.current;
    const oud = s.live!.teamspel!;
    const ns = { ...s, live: { ...s.live!, teamspel: { ...oud, ...nieuw } } };
    sessieRef.current = ns;
    onUpdate(ns);
  };

  const actief = !!t && t.fase !== 'wacht';
  const verbonden = spelers.filter((s) => s.verbonden).map((s) => s.id);
  const max = t ? maxPerTeam(verbonden.length, t.aantal) : 1;
  const spelersT = useMemo(() => (t && actief ? teamSpelers(t.aantal, spelers, t.teamVan) : spelers), [t, actief, spelers]);
  const antwoordenT = useMemo(() => (t && actief ? naarTeam(antwoorden, t.teamVan) : antwoorden), [t, actief, antwoorden]);

  // Teamkeuze: in volgorde van binnenkomen; een vol team wordt geweigerd (de leerling kiest opnieuw).
  const bezig = useRef(false);
  useEffect(() => {
    if (!t || t.fase !== 'keuze' || bezig.current || server?.status !== 'bezig') return;
    const keuzes = antwoorden.filter((a) => isKeuzeNr(a.vraagNr) && a.juist === null).sort((a, b) => a.tijdMs - b.tijdMs);
    if (!keuzes.length) return;
    const { teamVan } = verwerkKeuzes(t.teamVan, keuzes.map((a) => ({ spelerId: a.spelerId, team: Number(a.antwoord) })), t.aantal, max);
    bezig.current = true;
    bewaar({ teamVan });
    void be
      .beoordeel(
        live.sessieId,
        keuzes.map((a) => ({ id: a.id, juist: teamVan[a.spelerId] !== undefined, punten: 0 })),
      )
      .catch(() => {})
      .finally(() => (bezig.current = false));
  });

  // Tijdens het spel: wie later binnenkomt, gaat naar het kleinste team.
  useEffect(() => {
    if (!t || t.fase !== 'spel') return;
    const zonder = verbonden.filter((id) => !(id in t.teamVan));
    if (zonder.length) bewaar({ teamVan: vulAan(t.teamVan, zonder, t.aantal) });
  });

  // Naar alle laptops: de fase en wie in welk team zit (klein, verandert zelden).
  const teamspelLive: TeamspelLive | null = t && actief
    ? {
        fase: t.fase as 'keuze' | 'spel',
        aantal: t.aantal,
        teamVan: t.teamVan,
        ...(t.fase === 'keuze'
          ? { keuze: { max, leden: Array.from({ length: t.aantal }, (_, i) => spelers.filter((s) => t.teamVan[s.id] === i).map((s) => ({ id: s.id, naam: schermNaam(s) }))) } }
          : {}),
      }
    : null;
  const liveJson = JSON.stringify(teamspelLive);
  const verstuurd = useRef('');
  useEffect(() => {
    if (!teamspelLive || !server || server.status !== 'bezig' || liveJson === verstuurd.current) return;
    verstuurd.current = liveJson;
    void be.wijzigSessie(live.sessieId, { oplossing: { juisteOptie: null, antwoord: '', uitleg: '', teamspel: teamspelLive } }).catch(() => (verstuurd.current = ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveJson, server?.status]);

  // Naar elk team (enkel de laptops van dat team): de gedeelde voortgang, bij elke wijziging en om de 8 s.
  const perTeam = useMemo(
    () => (t && t.fase === 'spel' ? Array.from({ length: t.aantal }, (_, i) => JSON.stringify(samenvatting(antwoordenT.filter((a) => a.spelerId === teamId(i))))) : []),
    [t, antwoordenT],
  );
  const gezonden = useRef<string[]>([]);
  const perTeamRef = useRef(perTeam);
  perTeamRef.current = perTeam;
  // Ondertekend door het bord (oudere spellen zonder sleutel: zoals vroeger, zonder handtekening).
  const zend = useCallback(
    async (team: number, json: string) => be.zendTeam(live.sessieId, team, live.teamSleutel ? await onderteken(live.teamSleutel, json) : JSON.parse(json)),
    [be, live.sessieId, live.teamSleutel],
  );
  useEffect(() => {
    if (server?.status !== 'bezig') return;
    perTeam.forEach((json, i) => {
      if (gezonden.current[i] === json) return;
      gezonden.current[i] = json;
      zend(i, json).catch(() => (gezonden.current[i] = ''));
    });
  }, [perTeam, server?.status, zend]);
  useEffect(() => {
    if (server?.status !== 'bezig' || !t) return;
    const id = window.setInterval(() => perTeamRef.current.forEach((json, i) => void zend(i, json).catch(() => {})), 8000);
    return () => window.clearInterval(id);
  }, [server?.status, t, zend]);

  /** Starten: willekeurige teams en meteen spelen, of eerst laten kiezen. */
  async function start(gewoon: () => Promise<void>) {
    if (!t) return gewoon();
    const aantal = aantalTouwTeams(verbonden.length, t.groep);
    if (t.zelfKiezen) {
      await be.startEscape(live.sessieId);
      bewaar({ fase: 'keuze', aantal, teamVan: {} });
      return;
    }
    bewaar({ fase: 'spel', aantal, teamVan: maakTouwTeams(verbonden, t.groep) });
    await gewoon();
  }

  /** Na het kiezen: de rest aanvullen en het spel starten (de klok begint opnieuw). */
  async function speelNaKeuze() {
    if (!t) return;
    bewaar({ fase: 'spel', teamVan: vulAan(t.teamVan, verbonden, t.aantal) });
    await be.startEscape(live.sessieId);
    speel('start');
  }

  const zonderTeam = t ? spelers.filter((s) => s.verbonden && !(s.id in t.teamVan)) : [];
  const keuzeScherm: ReactNode =
    t && t.fase === 'keuze' ? (
      <div className="flex flex-col gap-4">
        <h2 className="mt-2 text-center text-3xl font-black">🙋 Kies je team op je laptop</h2>
        <p className="text-center text-lg text-slate-600">
          Maximaal {max} per team · code <span className="font-mono">{live.code}</span>
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: t.aantal }, (_, i) => {
            const leden = spelers.filter((s) => t.teamVan[s.id] === i);
            return (
              <div key={i} className="rounded-2xl border-4 bg-surface p-4" style={{ borderColor: teamKleur(i) }} data-keuze-team={i}>
                <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: teamKleur(i) }}>
                  {teamNaam(i)}
                  <span className="font-mono text-base text-slate-500">
                    {leden.length}/{max}
                  </span>
                </div>
                <div className="mt-2 text-lg">{leden.map(schermNaam).join(', ')}</div>
              </div>
            );
          })}
        </div>
        {zonderTeam.length > 0 && (
          <p className="text-center text-lg text-slate-600" data-zonder-team>
            Nog geen team: {zonderTeam.map(schermNaam).join(', ')}
          </p>
        )}
        <div className="flex justify-center gap-3">
          <Button disabled={zonderTeam.length === 0} onClick={() => bewaar({ teamVan: vulAan(t.teamVan, verbonden, t.aantal) })}>
            🎲 Vul de rest random aan
          </Button>
          <Button variant="primary" className="px-8 py-3 text-lg" onClick={() => void speelNaKeuze()}>
            ▶ Start
          </Button>
        </div>
      </div>
    ) : null;

  /** Voor het bord: de sessie bewaren via dezelfde (altijd recente) kopie. */
  const bewaarSessie = (s: Sessie) => {
    sessieRef.current = s;
    onUpdate(s);
  };
  return { actief, keuze: t?.fase === 'keuze', spelersT, antwoordenT, start, keuzeScherm, teamVan: t?.teamVan ?? {}, metTeams: !!t, sessieRef, bewaarSessie };
}
