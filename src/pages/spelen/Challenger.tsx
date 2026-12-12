import { HARTEN, KLAS_TIJDEN, PER_BEURT } from './keuzes';
import { Keuze, type InstellingenProps, type SpelDef } from './gedeeld';

export const CHALLENGER: SpelDef = {
  type: 'challenger',
  icoon: '⚔️',
  naam: 'Challenger',
  tekst: 'Eén leerling tegen de hele klas.',
  uitleg:
    'Eén leerling is de challenger, de rest is de klas. De klas antwoordt eerst, dan de challenger alleen. Juist? Wie in de klas fout was, vliegt naar de Comeback Zone (GET OUT!) en komt terug met twee juiste antwoorden na elkaar. Fout? Een hart minder. Hulplijnen, elk één keer per leerling in het hele spel: 📊 Wat denkt de klas?, 🐱 Copycat en 🎯 Tweede kans. Eén keer per beurt: 💰 inzet ×2.',
  Keuzes: ({ k, zet }: InstellingenProps) => (
    <>
      <Keuze label="Harten" id="harten" breedte="w-36" waarde={k.harten} onChange={(w) => zet('harten', Number(w))} opties={HARTEN.map((n) => [n, `${'❤️'.repeat(n)} ${n}`] as const)} />
      <Keuze label="Vragen per beurt" id="perbeurt" breedte="w-44" waarde={k.perBeurt} onChange={(w) => zet('perBeurt', Number(w))} opties={PER_BEURT.map((n) => [n, n ? n : 'tot de harten op zijn'] as const)} />
      <Keuze label="Tijd voor de klas" id="klastijd" breedte="w-44" waarde={k.klasTijd} onChange={(w) => zet('klasTijd', Number(w))} opties={KLAS_TIJDEN.map((n) => [n, `${n} seconden`] as const)} />
    </>
  ),
};
