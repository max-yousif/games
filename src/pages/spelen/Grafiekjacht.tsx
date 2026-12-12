import { labelClass } from '../../components/ui';
import type { Vraag, Vragenset } from '../../lib/types';
import { BASIS_IDS, BASISFUNCTIES, TRANSFORMATIES } from '../../live/grafiekjacht';
import { AANTAL_GRAFIEKEN } from './keuzes';
import { Chip, Keuze, TotaleTijd, type InstellingenProps, type SpelDef } from './gedeeld';

/** Grafiekjacht heeft geen vragenset: de grafieken worden bij de start gemaakt. */
export function grafiekSet(vragen: Vraag[]): Vragenset {
  const nu = new Date().toISOString();
  return { id: 'grafiekjacht', titel: 'Graph Sniper', beschrijving: '', vak: 'wiskunde', leerjaar: '', vragen, aangemaakt: nu, gewijzigd: nu };
}

export const GRAFIEKJACHT: SpelDef = {
  type: 'grafiekjacht',
  icoon: '🎯',
  naam: 'Graph Sniper',
  tekst: 'Voorschrift zoeken bij een grafiek. Zonder vragenset.',
  uitleg:
    'Elke leerling zoekt in eigen tempo het voorschrift bij dezelfde reeks grafieken en ziet de eigen grafiek meteen over de doelgrafiek. De leerling ziet de vorm (bv. y = a(x − c)² + d) en punten met gehele coördinaten. Eerst één transformatie per grafiek (bij de sinus twee), daarna telkens meer, op het einde alle gekozen. Vanaf grafiek 4 kan bij de sinus de horizontale as in stappen van π/4 of π/3 staan. Vanaf grafiek 7 ziet de leerling de eigen grafiek pas bij het indienen. Eerste poging juist = 3 punten, tweede = 2, daarna 1. Na 2 foute pogingen mag een leerling de oplossing zien en verdergaan.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <TotaleTijd {...p} />
      <Keuze
        label="Aantal grafieken"
        id="grafieken"
        breedte="w-40"
        waarde={p.k.aantalGrafieken}
        onChange={(w) => p.zet('aantalGrafieken', Number(w))}
        opties={AANTAL_GRAFIEKEN.map((n) => [n, n] as const)}
      />
    </>
  ),
  Extra: ({ k, zet }: InstellingenProps) => (
    <div className="space-y-3">
      <div>
        <div className={labelClass}>Basisfuncties</div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Basisfuncties">
          {BASIS_IDS.map((b) => (
            <Chip key={b} aan={k.basissen.includes(b)} onClick={() => zet('basissen', k.basissen.includes(b) ? k.basissen.filter((x) => x !== b) : [...k.basissen, b])}>
              {BASISFUNCTIES[b].naam}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <div className={labelClass}>Transformaties: y = a·f(b(x − c)) + d</div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Transformaties">
          {TRANSFORMATIES.map((t) => (
            <Chip key={t.id} aan={k.transformaties.includes(t.id)} onClick={() => zet('transformaties', k.transformaties.includes(t.id) ? k.transformaties.filter((x) => x !== t.id) : [...k.transformaties, t.id])}>
              {t.naam}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  ),
};
