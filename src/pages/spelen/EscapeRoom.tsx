import { Keuze, Straftijd, TeamGrootte, TotaleTijd, type InstellingenProps, type SpelDef } from './gedeeld';

export const ESCAPE_ROOM: SpelDef = {
  type: 'escape',
  icoon: '🗝️',
  naam: 'Escape room',
  tekst: 'Elk antwoord geeft een cijfer van de code.',
  uitleg:
    'Elk antwoord geeft een cijfer van de code, juist of niet. Wie denkt de code te hebben, test ze: juist = ontsnapt, fout = straftijd. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  Keuzes: (p: InstellingenProps) => {
    const n = p.ctx.vragen.length;
    return (
      <>
        <TeamGrootte {...p} />
        <Keuze
          label="Aantal sloten"
          breedte="w-40"
          waarde={p.k.aantalSloten}
          onChange={(w) => p.zet('aantalSloten', Number(w))}
          opties={[[0, `alle (${n})`] as const, ...[3, 4, 5, 6, 8, 10, 12].filter((a) => a < n).map((a) => [a, `${a} (willekeurig gekozen)`] as const)]}
        />
        <TotaleTijd {...p} />
        <Straftijd {...p} label="Straftijd na foute code" />
      </>
    );
  },
};
