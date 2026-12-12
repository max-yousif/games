import { Notice } from '../../components/ui';
import { ga, href } from '../../lib/route';
import { nieuwRaadsel } from '../../live/whodunit';
import { TeamGrootte, TotaleTijd, Wachttijd, type InstellingenProps, type SpelDef } from './gedeeld';

/** Wat er aan het raadsel ontbreekt, met een link om het in te stellen. */
function RaadselFouten({ ctx }: InstellingenProps) {
  const { raadselFouten, set, bronSets, hoofdSet, store } = ctx;
  if (raadselFouten.length === 0 || !set) return null;
  return (
    <Notice tone="warn">
      {raadselFouten.join(' ')}{' '}
      {set.raadsel ? (
        <a className="font-semibold underline" href={href({ pagina: 'set', id: bronSets.find((b) => b.raadsel)?.id ?? '' })}>
          Raadsel instellen
        </a>
      ) : (
        <button
          type="button"
          className="font-semibold underline"
          onClick={() => {
            const id = hoofdSet!.id;
            store.setSets((all) => all.map((s) => (s.id === id ? { ...s, raadsel: nieuwRaadsel() } : s)));
            ga({ pagina: 'set', id });
          }}
        >
          Raadsel toevoegen aan deze vragenset
        </button>
      )}
    </Notice>
  );
}

export const WHODUNIT: SpelDef = {
  type: 'whodunit',
  icoon: '🕵️',
  naam: 'Whodunit',
  tekst: 'Hints verdienen voor een logisch raadsel.',
  uitleg:
    'Leerlingen lezen het verhaal, lossen de oefeningen op en krijgen voor elk juist antwoord een hint. Met de hints vullen ze de tabel in; wie de tabel als eerste volledig juist heeft, wint. Het raadsel stel je in onderaan de editor van de vragenset. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <TeamGrootte {...p} />
      <TotaleTijd {...p} />
      <Wachttijd {...p} label="Straftijd na een fout" />
    </>
  ),
  Extra: RaadselFouten,
};
