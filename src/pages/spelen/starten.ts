import { backend } from '../../live/config';
import { AANTAL_NUMMERS } from '../../live/codekraker';
import { koppelVragen, metOpgaven, opgaveVragen, publiekThema, trekOplossing } from '../../live/cluedo';
import { KLEURPLATEN } from '../../live/territorium';
import { raster } from '../../live/puzzel';
import { verhoudingVan } from '../../lib/cover';
import { afbeeldingenVan } from '../../lib/figuur';
import { alsVragen, maakDoelen, publiek } from '../../live/grafiekjacht';
import { maakEscapeCode } from '../../live/escape';
import { publiekRaadsel } from '../../live/whodunit';
import { publiekeVraag } from '../../live/logic';
import { maakSleutelpaar } from '../../live/handtekening';
import { beginTeambord } from '../../live/teambord';
import { gebalanceerd } from '../../lib/questions';
import { shuffle } from '../../lib/random';
import { nieuweSessie, TEAM_KLEUREN } from '../../lib/session';
import { nieuweBom } from '../../lib/bom';
import type { CluedoThema, Klas, Leerling, NaamVolgorde, Sessie, SpelType, Team, Vraag, Vragenset } from '../../lib/types';
import { EIGEN_TEMPO, KAN_IN_TEAMS, type Keuzes } from './keuzes';
import { grafiekSet } from './Grafiekjacht';

/** Alles wat stap 4 gekozen heeft. */
export interface Start {
  spel: SpelType;
  /** De gekozen vragenset(s), samengevoegd (null bij Graph Sniper). */
  set: Vragenset | null;
  bronSets: Vragenset[];
  /** De vragen die meedoen. */
  vragen: Vraag[];
  /** Live quiz: zoveel vragen trekken (0 = alle). */
  liveAantal: number;
  klas: Klas | null;
  teams: Team[];
  naamVolgorde?: NaamVolgorde;
  kortNaam: (l: Leerling) => string;
  k: Keuzes;
  demo: boolean;
  puzzelFoto: string | null;
  cluedoThema: CluedoThema;
}

/** Quizbord, vier op een rij of bom vooraan op het bord (zonder laptops). */
export function startOpBord({ spel, set, vragen, klas, teams, naamVolgorde, k }: Start): Sessie {
  const sessie = nieuweSessie({ spelType: spel, set: set!, vragen, klasNaam: klas?.naam ?? 'zonder klas', teams, timer: spel === 'bom' ? null : k.timer, naamVolgorde, dubbelIndividueel: spel === 'quizbord' && k.dubbel });
  if (spel === 'bom') sessie.bom = nieuweBom(teams.length, k.bomTijd);
  return sessie;
}

/** Quizbord, vier op een rij of bom met de antwoorden van de laptops (het bord blijft op de projector). */
export async function startOpLaptops({ spel, set: s, vragen, klas, teams, naamVolgorde, kortNaam, k, demo }: Start): Promise<Sessie> {
  const set = s!;
  const soort = demo ? 'lokaal' : 'supabase';
  const leerlingen = teams.flatMap((t) => t.leerlingen);
  const metNamen = klas !== null && leerlingen.length > 0;
  const namen: Record<string, string[]> = metNamen ? Object.fromEntries(leerlingen.map((l) => [kortNaam(l), [l.id]])) : {};
  if (spel === 'vieropeenrij' && k.vierGroep > 0) {
    // Vier op een rij in groepjes: in eigen tempo per bord (escape-modus), de vragen staan op elke laptop.
    const server = await backend(soort).maakSessie({
      titel: set.titel,
      namen: Object.keys(namen),
      vrijeNaam: !metNamen || k.vrijeNaam,
      aantalVragen: AANTAL_NUMMERS,
      timer: null,
      modus: 'escape',
      vragen: vragen.map(publiekeVraag),
      wachttijd: 0,
      vierduel: { versie: 1, rondeSec: k.vierRondeSec },
    });
    const basis = nieuweSessie({ spelType: 'vieropeenrij', set, vragen, klasNaam: klas?.naam ?? 'zonder klas', teams: [{ naam: klas?.naam ?? 'Spelers', kleur: TEAM_KLEUREN[0], leerlingen }], timer: null, naamVolgorde, getallenPerLeerling: true });
    return {
      ...basis,
      vraagVolgorde: vragen.map((v) => v.id),
      live: {
        backend: soort,
        sessieId: server.id,
        code: server.code,
        snelheidsbonus: false,
        afgesloten: false,
        ...(metNamen ? { namen } : {}),
        vierduel: { teamVan: {}, groep: k.vierGroep, ronde: -1, fase: 'wacht' as const, nr: 0, borden: [], uitslagen: [], ...(k.zelfKiezen ? { zelfKiezen: true } : {}) },
      },
    };
  }
  const server = await backend(soort).maakSessie({ titel: set.titel, namen: Object.keys(namen), vrijeNaam: !metNamen || k.vrijeNaam, aantalVragen: vragen.length, timer: null, modus: 'quiz', afbeeldingen: afbeeldingenVan(vragen) });
  const sessie = nieuweSessie({ spelType: spel, set, vragen, klasNaam: klas?.naam ?? 'zonder klas', teams, timer: spel === 'bom' ? null : k.timer, naamVolgorde });
  if (spel === 'bom') sessie.bom = nieuweBom(teams.length, k.bomTijd);
  sessie.live = { backend: soort, sessieId: server.id, code: server.code, snelheidsbonus: false, afgesloten: false, ...(metNamen ? { namen } : {}), teambord: { ...beginTeambord(), ...(k.zelfKiezen ? { zelfKiezen: true } : {}) } };
  return sessie;
}

/** Een live spel: elke leerling op de eigen laptop. Geeft een foutmelding als het niet kan. */
export async function startLive({ spel, set, bronSets, vragen, liveAantal, klas, teams, naamVolgorde, kortNaam, k, demo, puzzelFoto, cluedoThema }: Start): Promise<Sessie | string> {
  const leerlingen = teams.flatMap((t) => t.leerlingen);
  const soort = demo ? 'lokaal' : 'supabase';
  const metNamen = klas !== null && leerlingen.length > 0;
  const escape = EIGEN_TEMPO.includes(spel);
  const whodunit = spel === 'whodunit';
  const codekraker = spel === 'codekraker';
  const kwadratentoren = spel === 'kwadratentoren';
  const cluedo = spel === 'cluedo';
  const territorium = spel === 'territorium';
  const grafiekjacht = spel === 'grafiekjacht';
  const puzzel = spel === 'puzzel';
  const challenger = spel === 'challenger';
  const touwtrek = spel === 'touwtrek';
  const inTeams = KAN_IN_TEAMS.includes(spel) && k.teamGrootte > 0;
  const verhouding = puzzel ? await verhoudingVan(puzzelFoto!) : 1;
  const doelen = grafiekjacht ? maakDoelen(k.aantalGrafieken, k.basissen, k.transformaties) : [];
  const spelSet = grafiekjacht ? grafiekSet(alsVragen(doelen)) : set!;
  const kleurplaat = territorium && k.territoriumModus === 'samen' ? k.kleurplaat || KLEURPLATEN[Math.floor(Math.random() * KLEURPLATEN.length)].id : undefined;
  // Escape room: een (willekeurige) selectie van de vragen als sloten, in vaste volgorde.
  // Cluedo: de oplossing nu al trekken. Met een vraag per kaart krijgt nu elke kaart (behalve de
  // oplossing) een vraag uit de gekozen vragen; die opgaven zijn de vragen van het spel.
  const koppeling = cluedo && cluedoThema.metVragen ? koppelVragen(cluedoThema, vragen) : null;
  if (koppeling && 'fout' in koppeling) return koppeling.fout;
  const spelThema = koppeling ? koppeling.thema : cluedoThema;
  const cluedoOplossing = cluedo ? (koppeling ? koppeling.oplossing : trekOplossing(cluedoThema)) : undefined;
  const metKaartOpgaven = cluedo && metOpgaven(spelThema);
  const gekozen = grafiekjacht
    ? spelSet.vragen
    : metKaartOpgaven
      ? shuffle(opgaveVragen(spelThema, cluedoOplossing!, spelSet.vragen))
      : spel === 'escape'
        ? k.aantalSloten > 0 && k.aantalSloten < vragen.length
          ? shuffle(vragen).slice(0, k.aantalSloten)
          : vragen
        : liveAantal
          ? gebalanceerd(vragen, liveAantal, (v) => bronSets.find((b) => b.vragen.some((w) => w.id === v.id))?.id ?? '')
          : vragen;
  const escapeCode = spel === 'escape' ? maakEscapeCode(gekozen.length) : undefined;
  // Challenger: geen timer op de server; de klas krijgt haar tijd per vraag van het bord.
  const spelTimer = escape ? (k.escapeMinuten ? k.escapeMinuten * 60 : null) : challenger ? null : k.timer;
  // Op de server enkel voornamen; de koppeling met de klaslijst blijft hier.
  const namen: Record<string, string[]> = metNamen ? Object.fromEntries(leerlingen.map((l) => [kortNaam(l), [l.id]])) : {};
  // In teams: het bord ondertekent de gedeelde voortgang (het geheime deel blijft op deze laptop).
  const teamSleutels = inTeams ? await maakSleutelpaar() : null;
  const server = await backend(soort).maakSessie({
    titel: spelSet.titel,
    namen: Object.keys(namen),
    vrijeNaam: !metNamen || k.vrijeNaam,
    // Codekraker: de vragen komen steeds opnieuw; nummers vanaf ACTIE_BASIS zijn acties.
    aantalVragen: codekraker || kwadratentoren || cluedo || territorium || puzzel || touwtrek || spel === 'escape' || inTeams ? AANTAL_NUMMERS : gekozen.length,
    timer: spelTimer,
    modus: escape || touwtrek ? 'escape' : 'quiz',
    // Grafiekjacht: geen vragen, enkel de punten van de grafieken (het voorschrift blijft hier).
    vragen: grafiekjacht ? [] : escape || touwtrek ? gekozen.map(publiekeVraag) : undefined,
    // Quiz en Challenger: de vraag gaat bij elke wijziging mee, de afbeeldingen maar één keer.
    afbeeldingen: escape || touwtrek || grafiekjacht ? undefined : afbeeldingenVan(gekozen),
    wachttijd: spel === 'escape' || spel === 'cluedo' ? k.strafTijd : grafiekjacht || kwadratentoren || spel === 'codewedstrijd' ? 0 : escape ? k.wachttijd : 0,
    raadsel: whodunit && spelSet.raadsel ? publiekRaadsel(spelSet.raadsel) : undefined,
    codekraker: codekraker ? { hacken: k.hacken } : undefined,
    kwadratentoren: kwadratentoren ? { versie: 1 } : undefined,
    cluedo: cluedo ? publiekThema(spelThema) : undefined,
    territorium: territorium ? { versie: 1, seconden: k.tekenSeconden, ...(kleurplaat ? { modus: 'samen' as const, kleurplaat } : {}) } : undefined,
    grafiekjacht: grafiekjacht ? publiek(doelen) : undefined,
    puzzel: puzzel ? { versie: 1, ...raster(k.stukjes, verhouding), verhouding } : undefined,
    challenger: challenger ? { versie: 1, harten: k.harten, perBeurt: k.perBeurt, klasTijd: k.klasTijd } : undefined,
    overblijver: spel === 'overblijver' ? { versie: 1, levens: k.levens } : undefined,
    codewedstrijd: spel === 'codewedstrijd' ? { versie: 1 } : undefined,
    touwtrek: touwtrek ? { versie: 1, rondeSec: k.rondeSec } : undefined,
    teamspel: inTeams ? { versie: 1, groep: k.teamGrootte, zelfKiezen: k.zelfKiezen, sleutel: teamSleutels!.publiek } : undefined,
  });
  // De foto apart, zodat ze maar één keer naar elke laptop gaat.
  if (puzzel) await backend(soort).zetBijlage(server.id, puzzelFoto!);
  const basis = nieuweSessie({
    spelType: spel,
    set: spelSet,
    vragen: gekozen,
    getallenPerLeerling: escape || touwtrek,
    klasNaam: klas?.naam ?? 'zonder klas',
    teams: [{ naam: klas?.naam ?? 'Spelers', kleur: TEAM_KLEUREN[0], leerlingen: metNamen ? leerlingen : [] }],
    timer: spelTimer,
    naamVolgorde,
  });
  return {
    ...basis,
    ...(whodunit && spelSet.raadsel ? { raadsel: spelSet.raadsel } : {}),
    // De oplossing blijft op deze laptop; de server krijgt enkel het thema.
    ...(cluedo ? { cluedo: { thema: spelThema, oplossing: cluedoOplossing! } } : {}),
    vraagVolgorde: (k.willekeurig || challenger) && !escape && !touwtrek ? basis.vraagVolgorde : gekozen.map((v) => v.id),
    live: {
      backend: soort,
      sessieId: server.id,
      code: server.code,
      snelheidsbonus: !escape && spel !== 'overblijver' && k.snelheidsbonus && k.timer !== null,
      afgesloten: false,
      escapeCode,
      ...(codekraker ? { hacken: k.hacken } : {}),
      ...(territorium ? { tekenSeconden: k.tekenSeconden, ...(kleurplaat ? { kleurplaat } : {}) } : {}),
      ...(grafiekjacht ? { doelen } : {}),
      ...(puzzel ? { stukjes: k.stukjes } : {}),
      ...(spel === 'overblijver' ? { overblijver: { levens: k.levens } } : {}),
      ...(touwtrek ? { touwtrek: { teamVan: {}, groep: k.groep, ronde: -1, fase: 'wacht' as const, uitslagen: [], ...(k.zelfKiezen ? { zelfKiezen: true } : {}) } } : {}),
      ...(inTeams ? { teamspel: { teamVan: {}, aantal: 0, fase: 'wacht' as const, groep: k.teamGrootte, zelfKiezen: k.zelfKiezen }, teamSleutel: teamSleutels!.geheim } : {}),
      ...(metNamen ? { namen } : {}),
    },
  };
}
