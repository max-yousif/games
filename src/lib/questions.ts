import { newId, nu } from './ids';
import type { SpelType, Vak, Vraag, Vragenset } from './types';
import { gatenVan, gatLabel, WAAR_ONWAAR } from './vraagtypes';
import { metGetallen, onbekendeVariabelen } from './variabelen';

export function nieuweVraag(vorige?: Vraag): Vraag {
  return {
    id: newId(),
    categorie: vorige?.categorie ?? '',
    punten: vorige ? Math.min(vorige.punten + 100, 500) : 100,
    type: 'open',
    tekst: '',
    antwoord: '',
    opties: ['', '', '', ''],
    juisteOptie: 0,
    tolerantie: 0,
    paren: [
      ['', ''],
      ['', ''],
      ['', ''],
    ],
    alsCode: false,
    uitleg: '',
  };
}

/** Kopie van een vraag met een nieuw id (lijsten worden mee gekopieerd). */
export function kopieVraag(v: Vraag): Vraag {
  return { ...v, id: newId(), opties: [...v.opties], alternatieven: v.alternatieven && [...v.alternatieven], paren: v.paren?.map((p) => [...p] as [string, string]) };
}

export function nieuweSet(): Vragenset {
  return {
    id: newId(),
    titel: 'Nieuwe vragenset',
    beschrijving: '',
    vak: 'wiskunde',
    leerjaar: '',
    vragen: [nieuweVraag()],
    aangemaakt: nu(),
    gewijzigd: nu(),
  };
}

export function dupliceerSet(set: Vragenset): Vragenset {
  return {
    ...set,
    id: newId(),
    titel: `${set.titel} (kopie)`,
    voorbeeld: undefined,
    statistiek: undefined,
    vragen: set.vragen.map(kopieVraag),
    aangemaakt: nu(),
    gewijzigd: nu(),
  };
}

/**
 * Set `van` samenvoegen in set `naar`: de vragen van `van` komen achteraan erbij (met een nieuw id
 * als dat al bestaat), de vakken samen. De rest (titel, cover, statistiek) blijft van `naar`.
 */
export function voegSamen(van: Vragenset, naar: Vragenset): Vragenset {
  const ids = new Set(naar.vragen.map((v) => v.id));
  const vakken = [...new Set([...vakkenVan(naar), ...vakkenVan(van)])];
  return {
    ...naar,
    vakken,
    vragen: [...naar.vragen, ...van.vragen.map((v) => (ids.has(v.id) ? kopieVraag(v) : v))],
    gewijzigd: nu(),
  };
}

/**
 * Een mooi verdeelde keuze van n vragen: evenveel uit elke vragenset en daarbinnen evenveel uit elke
 * categorie (om beurt, in willekeurige volgorde). De gekozen vragen blijven in hun oorspronkelijke volgorde.
 */
export function gebalanceerd(vragen: readonly Vraag[], n: number, setVan: (v: Vraag) => string, rand: () => number = Math.random): Vraag[] {
  if (n <= 0 || n >= vragen.length) return [...vragen];
  const schud = <T,>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const groepeer = <T,>(lijst: readonly T[], sleutel: (x: T) => string) => {
    const m = new Map<string, T[]>();
    for (const x of lijst) m.set(sleutel(x), [...(m.get(sleutel(x)) ?? []), x]);
    return schud([...m.values()]);
  };
  /** Om beurt één uit elke rij, tot alle rijen leeg zijn. */
  const omBeurt = <T,>(rijen: T[][]) => {
    const uit: T[] = [];
    for (let i = 0; rijen.some((r) => i < r.length); i++) for (const r of rijen) if (i < r.length) uit.push(r[i]);
    return uit;
  };
  // Per set: om beurt uit elke categorie; dan om beurt uit elke set.
  const perSet = groepeer(vragen, setVan).map((uitSet) => omBeurt(groepeer(uitSet, (v) => v.categorie.trim().toLowerCase()).map(schud)));
  const gekozen = new Set(omBeurt(perSet).slice(0, n));
  return vragen.filter((v) => gekozen.has(v));
}

/**
 * Meerdere vragensets samen in één spel, zonder ze samen te voegen: een tijdelijke set (niet
 * bewaren) met de vragen van alle sets. Een vraag zonder categorie krijgt de titel van haar set
 * (een kolom per set op het quizbord). Foto, cover, raadsel en Cluedo-thema van de eerste set die er
 * een heeft. Het id is dat van de sets met een + ertussen.
 */
export function samenSpelen(sets: readonly Vragenset[]): Vragenset {
  if (sets.length === 1) return sets[0];
  const vragen: Vraag[] = [];
  for (const set of sets)
    for (const v of set.vragen) if (!vragen.some((w) => w.id === v.id)) vragen.push(v.categorie.trim() ? v : { ...v, categorie: set.titel });
  const vakken = [...new Set(sets.flatMap((x) => vakkenVan(x)))];
  const eerste = <K extends keyof Vragenset>(k: K) => sets.find((x) => x[k])?.[k];
  return {
    id: sets.map((x) => x.id).join('+'),
    titel: sets.map((x) => x.titel).join(' + '),
    beschrijving: '',
    vak: vakken[0] ?? 'wiskunde',
    vakken,
    jaren: [...new Set(sets.flatMap((x) => x.jaren ?? []))].sort(),
    leerjaar: eerste('leerjaar') ?? '',
    vragen,
    raadsel: eerste('raadsel'),
    cluedo: eerste('cluedo'),
    cover: eerste('cover'),
    puzzelFoto: eerste('puzzelFoto'),
    aangemaakt: sets[0]?.aangemaakt ?? '',
    gewijzigd: sets[0]?.gewijzigd ?? '',
  };
}

/** Het juiste antwoord als tekst (met opmaak voor RichText). */
export function juistAntwoord(v: Vraag): string {
  switch (v.type) {
    case 'meerkeuze':
      return v.opties[v.juisteOptie] ?? '';
    case 'waaronwaar':
      return WAAR_ONWAAR[v.juisteOptie] ?? '';
    case 'getal':
      return v.tolerantie ? `${v.antwoord} (± ${String(v.tolerantie).replace('.', ',')})` : v.antwoord;
    case 'invullen':
      return gatenVan(v.tekst)
        .map((g, i) => `${gatLabel(i)} ${g[0] ?? ''}`)
        .join('\n');
    case 'ordenen':
      return v.alsCode ? `\`\`\`\n${v.opties.join('\n')}\n\`\`\`` : v.opties.map((o, i) => `${i + 1}. ${o}`).join('\n');
    case 'koppelen':
      return (v.paren ?? []).map(([l, r]) => `${l}  →  ${r}`).join('\n');
    case 'python':
      return v.code?.oplossing ? `\`\`\`\n${v.code.oplossing}\n\`\`\`` : '';
    default:
      // Enkel het eerste antwoord; andere schrijfwijzen ("ook juist") tellen mee bij het nakijken.
      return juisteAntwoorden(v)[0] ?? '';
  }
}

/** Open vraag: het antwoord en de andere antwoorden die ook juist zijn (zonder lege). */
export function juisteAntwoorden(v: Vraag): string[] {
  return [v.antwoord, ...(v.alternatieven ?? [])].filter((a) => a.trim());
}

/** Problemen die verhinderen dat een vraag gespeeld kan worden. */
export function vraagProblemen(sjabloon: Vraag): string[] {
  const p: string[] = [];
  if (!sjabloon.tekst.trim()) p.push('De vraag is leeg.');
  if (sjabloon.variabelen?.length) {
    const onbekend = onbekendeVariabelen(sjabloon);
    if (onbekend.length) p.push(`Onbekende variabele: ${onbekend.join(', ')}.`);
  }
  // Een variabele vraag: nakijken zoals een leerling ze krijgt (met getallen ingevuld).
  const v = metGetallen(sjabloon, 'controle');
  switch (v.type) {
    case 'open':
      if (!v.antwoord.trim()) p.push('Er is geen antwoord ingevuld.');
      break;
    case 'getal':
      if (!/\d/.test(v.antwoord)) p.push('Vul het juiste getal in.');
      break;
    case 'meerkeuze':
      if (v.opties.filter((o) => o.trim()).length < 2) p.push('Geef minstens twee opties.');
      if (!v.opties[v.juisteOptie]?.trim()) p.push('De juiste optie is leeg.');
      break;
    case 'invullen': {
      const gaten = gatenVan(v.tekst);
      if (gaten.length === 0) p.push('Zet minstens één antwoord tussen [[ en ]].');
      if (gaten.some((g) => g.length === 0)) p.push('Er is een leeg gat [[ ]].');
      break;
    }
    case 'ordenen':
      if (v.opties.filter((o) => o.trim()).length < 2) p.push('Geef minstens twee items om te ordenen.');
      break;
    case 'python':
      if (!/^[A-Za-z_]\w*$/.test(v.code?.functie ?? '')) p.push('Geef de naam van de functie (zonder haakjes).');
      if (!v.code?.tests.some((t) => t.verwacht.trim())) p.push('Geef minstens één test.');
      break;
    case 'koppelen': {
      const volledig = (v.paren ?? []).filter(([l, r]) => l.trim() && r.trim());
      if (volledig.length < 2) p.push('Geef minstens twee volledige paren.');
      if ((v.paren ?? []).some(([l, r]) => (l.trim() === '') !== (r.trim() === ''))) p.push('Er is een paar met maar één kant.');
      break;
    }
  }
  return p;
}

/** Python-opdrachten enkel in de Codewedstrijd, en daar enkel die. */
export const vragenVoorSpel = (spel: SpelType | null, vragen: Vraag[]): Vraag[] => vragen.filter((v) => (v.type === 'python') === (spel === 'codewedstrijd'));

/** Vragen die klaar zijn om te spelen; lege opties, items en paren worden weggelaten. */
export function speelbareVragen(set: Vragenset): Vraag[] {
  return set.vragen
    .filter((v) => vraagProblemen(v).length === 0)
    .map((v) => {
      if (v.type === 'meerkeuze') {
        const juist = v.opties[v.juisteOptie];
        const opties = v.opties.filter((o) => o.trim());
        return { ...v, opties, juisteOptie: opties.indexOf(juist) };
      }
      if (v.type === 'ordenen') return { ...v, opties: v.opties.filter((o) => o.trim()) };
      if (v.type === 'koppelen') return { ...v, paren: (v.paren ?? []).filter(([l, r]) => l.trim() && r.trim()) };
      if (v.type === 'open' && v.alternatieven) return { ...v, alternatieven: v.alternatieven.filter((a) => a.trim()) };
      return v;
    });
}

export interface BordKolom {
  categorie: string;
  vragen: Vraag[];
}

/** Quizbord: één kolom per categorie (in volgorde van voorkomen), vragen gesorteerd op punten. */
export function bordIndeling(vragen: readonly Vraag[]): BordKolom[] {
  const kolommen = new Map<string, Vraag[]>();
  for (const v of vragen) {
    const cat = v.categorie.trim() || 'Varia';
    kolommen.set(cat, [...(kolommen.get(cat) ?? []), v]);
  }
  return [...kolommen].map(([categorie, vs]) => ({
    categorie,
    vragen: [...vs].sort((a, b) => a.punten - b.punten),
  }));
}

/** Quizbord: de levels van een categorie (oplopende punten) en hoeveel vragen er nog vrij zijn. */
export function bordNiveaus(vakken: readonly { punten: number; vrij: boolean }[]): { punten: number; vrij: number }[] {
  const per = new Map<number, number>();
  for (const v of vakken) per.set(v.punten, (per.get(v.punten) ?? 0) + (v.vrij ? 1 : 0));
  return [...per].sort(([a], [b]) => a - b).map(([punten, vrij]) => ({ punten, vrij }));
}

/** Quizbord: een willekeurige vrije vraag met deze punten (null als er geen meer is). */
export function trekVak<T extends { punten: number; vrij: boolean }>(vakken: readonly T[], punten: number, rand: () => number = Math.random): T | null {
  const vrij = vakken.filter((v) => v.vrij && v.punten === punten);
  return vrij.length ? vrij[Math.floor(rand() * vrij.length)] : null;
}

/** Alle vakken van een vragenset (oudere sets: enkel het ene vak). */
export const vakkenVan = (s: Pick<Vragenset, 'vak' | 'vakken'>): Vak[] => (s.vakken?.length ? s.vakken : [s.vak]);
