import { RONDE_TIJDEN } from '../../live/touwtrek';
import { Keuze, type InstellingenProps, type SpelDef } from './gedeeld';

export const TOUWTREKKEN: SpelDef = {
  type: 'touwtrek',
  icoon: '🪢',
  naam: 'Touwtrekken',
  tekst: 'Duels in teams van 2 of 3: juist trekt het touw.',
  uitleg:
    'Teams van 2 of 3 spelen duels tegen elkaar, alle duels tegelijk. Elke leerling beantwoordt vragen in eigen tempo: juist trekt het touw naar het eigen team, fout één stap terug. Wie 8 stappen voorsprong heeft, wint meteen; anders telt waar het touw hangt als de tijd om is. Iedereen speelt één keer tegen iedereen (winst 2 punten, gelijk 1). Een team van 2 trekt per antwoord iets harder dan een team van 3.',
  Keuzes: ({ k, zet }: InstellingenProps) => (
    <>
      <Keuze label="Groepjes van" id="groep" breedte="w-36" waarde={k.groep} onChange={(w) => zet('groep', Number(w))} opties={[2, 3].map((n) => [n, `${n} leerlingen`] as const)} />
      <Keuze label="Tijd per ronde" id="rondetijd" breedte="w-44" waarde={k.rondeSec} onChange={(w) => zet('rondeSec', Number(w))} opties={RONDE_TIJDEN.map((n) => [n, `${n / 60} minuten`] as const)} />
    </>
  ),
};
