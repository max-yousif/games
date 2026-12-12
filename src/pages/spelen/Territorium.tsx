import { KLEURPLATEN, TEKENTIJDEN } from '../../live/territorium';
import { Keuze, TotaleTijd, Wachttijd, type InstellingenProps, type SpelDef } from './gedeeld';

export const TERRITORIUM: SpelDef = {
  type: 'territorium',
  icoon: '🖌️',
  naam: 'Territorium',
  tekst: 'Juist = even tekenen in je eigen kleur.',
  uitleg:
    'Juist antwoord = even tekenen in je eigen kleur; meer juist na elkaar = een groter penseel. 1 tegen allen: het meeste gebied wint, je mag over anderen kleuren. Samen inkleuren: samen één tekening inkleuren, elk in de eigen kleur. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <TotaleTijd {...p} />
      <Keuze
        label="Tekentijd per beurt"
        id="tekentijd"
        breedte="w-40"
        waarde={p.k.tekenSeconden}
        onChange={(w) => p.zet('tekenSeconden', Number(w))}
        opties={TEKENTIJDEN.map((t) => [t, `${t} seconden`] as const)}
      />
      <Wachttijd {...p} />
    </>
  ),
  Extra: ({ k, zet }: InstellingenProps) => (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Modus">
        {(
          [
            ['strijd', '⚔️ 1 tegen allen'],
            ['samen', '🤝 Samen inkleuren'],
          ] as const
        ).map(([m, naam]) => (
          <button
            key={m}
            type="button"
            aria-pressed={k.territoriumModus === m}
            onClick={() => zet('territoriumModus', m)}
            className={`rounded-xl border-2 px-4 py-2 text-left transition ${k.territoriumModus === m ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
          >
            <div className="font-semibold">{naam}</div>
          </button>
        ))}
      </div>
      {k.territoriumModus === 'samen' && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tekening">
          {[{ id: '', naam: 'Willekeurig', icoon: '🎲' }, ...KLEURPLATEN].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={k.kleurplaat === t.id}
              onClick={() => zet('kleurplaat', t.id)}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition ${k.kleurplaat === t.id ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
            >
              {t.icoon} {t.naam}
            </button>
          ))}
        </div>
      )}
    </div>
  ),
};
