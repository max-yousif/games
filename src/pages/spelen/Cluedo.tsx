import { useState } from 'react';
import { CluedoThemaEditor } from '../../components/CluedoThemaEditor';
import { Button } from '../../components/ui';
import type { CluedoThema, Vragenset } from '../../lib/types';
import { moderniseer, STANDAARD_THEMA, themaProblemen } from '../../live/cluedo';
import { Straftijd, TeamGrootte, TotaleTijd, type InstellingenProps, type SpelDef } from './gedeeld';

/** Het thema voor dit spel (start van het thema van de vragenset, of het standaardthema). */
export function useCluedoKeuze(beginSet: Vragenset | undefined) {
  const [thema, setThema] = useState<CluedoThema>(() => moderniseer(beginSet?.cluedo ?? STANDAARD_THEMA));
  const [sleutel, setSleutel] = useState(0);
  // Open bij een set met een eigen thema; daarna beslist de leerkracht (niet vanzelf dichtklappen).
  const [open, setOpen] = useState(() => Boolean(beginSet?.cluedo));
  const laad = (t: CluedoThema) => {
    setThema(moderniseer(t));
    setSleutel((x) => x + 1);
  };
  return { thema, setThema, sleutel, laad, open, setOpen };
}
export type CluedoKeuze = ReturnType<typeof useCluedoKeuze>;

function CluedoThemaKeuze({ ctx }: InstellingenProps) {
  const { set, hoofdSet, store, cluedo } = ctx;
  const t = cluedo.thema;
  return (
    <details className="rounded-xl border border-slate-200 p-3" open={cluedo.open} onToggle={(e) => cluedo.setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">
        🔎 Verdachten, locaties en wapens voor dit spel: “{t.titel}” ({t.verdachten.length} + {t.locaties.length} + {t.wapens.length})
      </summary>
      <div className="mt-3">
        <CluedoThemaEditor key={cluedo.sleutel} thema={t} vragen={set?.vragen ?? []} setTitel={set?.titel} onChange={cluedo.setThema} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={!set || themaProblemen(t).length > 0} onClick={() => hoofdSet && store.setSets((all) => all.map((s) => (s.id === hoofdSet.id ? { ...s, cluedo: t } : s)))}>
            💾 Bewaar als thema van deze vragenset
          </Button>
          {set?.cluedo && <Button onClick={() => cluedo.laad(set.cluedo!)}>↺ Thema van de vragenset</Button>}
          <Button onClick={() => cluedo.laad(STANDAARD_THEMA)}>↺ Standaardthema</Button>
        </div>
      </div>
    </details>
  );
}

export const CLUEDO: SpelDef = {
  type: 'cluedo',
  icoon: '🔎',
  naam: 'Murder Mystery',
  tekst: 'Wie, waar en waarmee? Streep kaarten weg.',
  uitleg:
    'De laptop van de leerkracht trekt in het geheim een dader, een plaats en een wapen. Leerlingen beantwoorden vragen in eigen tempo; elk juist antwoord streept een kaart weg die niet de oplossing is. Wie denkt het te weten, beschuldigt: juist = opgelost, fout = straftijd. Wie het snelst oplost, wint. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <TeamGrootte {...p} />
      <TotaleTijd {...p} />
      <Straftijd {...p} label="Straftijd na foute beschuldiging" />
    </>
  ),
  Extra: CluedoThemaKeuze,
};
