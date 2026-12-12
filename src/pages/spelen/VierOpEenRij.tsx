import { VIER_RONDE_TIJDEN } from '../../live/vierduel';
import { Keuze, Timer, type InstellingenProps, type SpelDef } from './gedeeld';

export const VIER_OP_EEN_RIJ: SpelDef = {
  type: 'vieropeenrij',
  icoon: '🔴',
  naam: 'Vier op een rij',
  tekst: 'Juist = een schijf. Groepjes, borden tegelijk.',
  uitleg:
    'Twee teams beantwoorden om beurt een vraag op hun laptops; de meerderheid van het team beslist. Juist = een teamlid kiest de kolom voor de schijf (de eerste klik telt). Wie eerst vier op een rij heeft, wint. In groepjes van 2 of 3 spelen een paar borden tegelijk, in rondes iedereen tegen iedereen; met 2 grote teams speelt de klas op één bord.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <Keuze
        label="Teams"
        id="viergroep"
        breedte="w-64"
        waarde={p.k.vierGroep}
        onChange={(w) => p.zet('vierGroep', Number(w))}
        opties={[
          [0, '2 grote teams, 1 bord'],
          [2, 'groepjes van 2, borden tegelijk'],
          [3, 'groepjes van 3, borden tegelijk'],
        ]}
      />
      {p.k.vierGroep > 0 ? (
        <Keuze
          label="Tijd per ronde"
          id="vierronde"
          breedte="w-44"
          waarde={p.k.vierRondeSec}
          onChange={(w) => p.zet('vierRondeSec', Number(w))}
          opties={VIER_RONDE_TIJDEN.map((n) => [n, `${n / 60} minuten`] as const)}
        />
      ) : (
        // Eén bord: de klas antwoordt om beurt, met een timer per vraag.
        <Timer {...p} />
      )}
    </>
  ),
};
