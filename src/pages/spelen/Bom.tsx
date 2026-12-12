import { BOM_TIJDEN, type BomTijd } from '../../lib/bom';
import { AantalTeams, Keuze, type InstellingenProps, type SpelDef } from './gedeeld';

export const BOM: SpelDef = {
  type: 'bom',
  icoon: '💣',
  naam: 'Bom doorgeven',
  tekst: 'Juist = bom naar het volgende team. In teams.',
  uitleg:
    'De bom tikt bij het team aan de beurt. Juist = de bom naar het volgende team; fout = een nieuwe vraag terwijl de bom verder tikt. Niemand weet wanneer ze ontploft. Alle vragen komen aan bod; de minste ontploffingen wint. Het eerste antwoord van het team met de bom telt. Overslaan kan, maar kost 20 s straftijd terwijl de bom verder tikt; de vraag kan later bij een ander team terugkomen.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <AantalTeams {...p} />
      <Keuze
        label="Tijd tot de bom ontploft"
        breedte="w-48"
        waarde={p.k.bomTijd}
        onChange={(w) => p.zet('bomTijd', w as BomTijd)}
        opties={(Object.keys(BOM_TIJDEN) as BomTijd[]).map((t) => [t, BOM_TIJDEN[t].naam] as const)}
      />
    </>
  ),
};
