import { LIVE_AANTALLEN } from './keuzes';
import { Keuze, Timer, type InstellingenProps, type SpelDef } from './gedeeld';

export const LIVE_QUIZ: SpelDef = {
  type: 'live',
  icoon: '💻',
  naam: 'Live quiz',
  tekst: 'Klassieke quiz, elk op de eigen laptop.',
  uitleg:
    'Elke leerling beantwoordt dezelfde vraag op de eigen laptop; jij volgt live mee op het bord en kan afwijkende antwoorden nog goedkeuren. Met de snelheidsbonus levert sneller juist meer punten op.',
  Keuzes: (p: InstellingenProps) => {
    const n = p.ctx.vragen.length;
    return (
      <>
        <Keuze
          label="Aantal vragen"
          id="aantallive"
          breedte="w-44"
          waarde={p.k.aantalLive < n ? p.k.aantalLive : 0}
          onChange={(w) => p.zet('aantalLive', Number(w))}
          opties={[[0, `alle (${n})`] as const, ...LIVE_AANTALLEN.filter((a) => a < n).map((a) => [a, a] as const)]}
        />
        <Timer {...p} />
      </>
    );
  },
  Extra: ({ k, zet }: InstellingenProps) => (
    <>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={k.snelheidsbonus && k.timer !== null} disabled={k.timer === null} onChange={(e) => zet('snelheidsbonus', e.target.checked)} />
        Snelheidsbonus (enkel met timer)
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={k.willekeurig} onChange={(e) => zet('willekeurig', e.target.checked)} />
        Vragen in willekeurige volgorde
      </label>
    </>
  ),
};
