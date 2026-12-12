import { AantalTeams, KnopKeuze, Timer, type InstellingenProps, type SpelDef } from './gedeeld';

export const QUIZBORD: SpelDef = {
  type: 'quizbord',
  icoon: '🟦',
  naam: 'Quizbord',
  tekst: 'Teams kiezen om beurt een vak. 2 tot 6 teams.',
  uitleg:
    'Een bord met categorieën en punten. De teams kiezen om beurt een vak en beantwoorden de vraag; juist = de punten. Met dubbele punten verdient een leerling die alleen antwoordt (zonder overleggen) het dubbele. Op de laptops kiest één teamlid (om beurt) het vak en antwoordt elk teamlid; de meerderheid beslist.',
  Boven: ({ k, zet }: InstellingenProps) => (
    <KnopKeuze
      label="Spelen op"
      waarde={k.opLaptops}
      onChange={(w) => zet('opLaptops', w)}
      opties={[
        [false, '🖥️ Vooraan op het bord'],
        [true, '💻 Op de laptops'],
      ]}
    />
  ),
  Keuzes: (p: InstellingenProps) => (
    <>
      <AantalTeams {...p} />
      <Timer {...p} />
    </>
  ),
  Onder: ({ k, zet, ctx }: InstellingenProps) =>
    ctx.klas && !k.opLaptops ? (
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={k.dubbel} onChange={(e) => zet('dubbel', e.target.checked)} />
        Dubbele punten als één leerling alleen antwoordt
      </label>
    ) : null,
};
