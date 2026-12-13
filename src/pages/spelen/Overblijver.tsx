import { LEVENS_KEUZES } from '../../live/overblijver';
import { LIVE_AANTALLEN } from './keuzes';
import { Keuze, Timer, type InstellingenProps, type SpelBron } from './gedeeld';

export const OVERBLIJVER: SpelBron = {
  type: 'overblijver',
  tekst: 'Fout kost een leven; wie blijft over?',
  uitleg:
    'Iedereen beantwoordt dezelfde vraag op de eigen laptop. Een fout antwoord of geen antwoord binnen de tijd kost een leven; zonder levens ben je uitgeschakeld (je kan nog oefenen, maar het telt niet meer). Zouden alle overblijvers tegelijk uitgeschakeld worden, dan blijven ze allemaal in het spel met één leven. Het spel stopt als er nog één overblijver is.',
  Keuzes: (p: InstellingenProps) => {
    const n = p.ctx.vragen.length;
    return (
      <>
        <Keuze label="Levens" id="levens" breedte="w-36" waarde={p.k.levens} onChange={(w) => p.zet('levens', Number(w))} opties={LEVENS_KEUZES.map((l) => [l, `${'❤️'.repeat(l)} ${l}`] as const)} />
        <Keuze
          label="Aantal vragen"
          id="aantaloverblijver"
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
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={k.willekeurig} onChange={(e) => zet('willekeurig', e.target.checked)} />
      Vragen in willekeurige volgorde
    </label>
  ),
};
