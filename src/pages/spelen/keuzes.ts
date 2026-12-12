import { BOM_TIJDEN, type BomTijd } from '../../lib/bom';
import type { SpelInstellingen } from '../../lib/instellingen';
import type { SpelType } from '../../lib/types';
import { RONDE_TIJDEN } from '../../live/touwtrek';
import { VIER_RONDE_TIJDEN } from '../../live/vierduel';
import { KLEURPLATEN, STANDAARD_SECONDEN, TEKENTIJDEN, type TerritoriumModus } from '../../live/territorium';
import { STUKJES } from '../../live/puzzel';
import { BASIS_IDS, TRANSFORMATIES, type BasisId, type Transformatie } from '../../live/grafiekjacht';

/** De instellingen van stap 4 (voor alle spellen samen; elk spel gebruikt er een deel van). */
export interface Keuzes {
  aantal: number;
  timer: number | null;
  snelheidsbonus: boolean;
  willekeurig: boolean;
  /** Live quiz: zoveel vragen (0 = alle). */
  aantalLive: number;
  vrijeNaam: boolean;
  dubbel: boolean;
  /** Quizbord: op de laptops in plaats van vooraan op het bord (bom en vier op een rij altijd op de laptops). */
  opLaptops: boolean;
  /** Teams op de laptops: de leerlingen kiezen zelf hun team (in plaats van willekeurig). */
  zelfKiezen: boolean;
  /** Vier op een rij: 2 grote teams (0), of groepjes van 2 of 3 op een paar borden tegelijk. */
  vierGroep: number;
  vierRondeSec: number;
  bomTijd: BomTijd;
  aantalGrafieken: number;
  stukjes: number;
  harten: number;
  perBeurt: number;
  klasTijd: number;
  groep: number;
  /** Escape room, whodunit, Murder Mystery: alleen (0) of in teams van 2 of 3. */
  teamGrootte: number;
  rondeSec: number;
  basissen: BasisId[];
  transformaties: Transformatie[];
  hacken: boolean;
  tekenSeconden: number;
  territoriumModus: TerritoriumModus;
  /** Samen inkleuren: de gekozen tekening ('' = willekeurig). */
  kleurplaat: string;
  escapeMinuten: number | null;
  wachttijd: number;
  /** Escape room: aantal sloten (0 = alle vragen). */
  aantalSloten: number;
  strafTijd: number;
}

export const BEGIN_KEUZES: Keuzes = {
  aantal: 2,
  timer: null,
  snelheidsbonus: true,
  willekeurig: true,
  aantalLive: 0,
  vrijeNaam: false,
  dubbel: true,
  opLaptops: false,
  zelfKiezen: false,
  vierGroep: 2,
  vierRondeSec: 600,
  bomTijd: 'normaal',
  aantalGrafieken: 8,
  stukjes: 12,
  harten: 3,
  perBeurt: 10,
  klasTijd: 30,
  groep: 2,
  teamGrootte: 0,
  rondeSec: 180,
  basissen: ['kwadraat', 'abs', 'wortel'],
  transformaties: ['verschuiven', 'uitrekken', 'spiegelen'],
  hacken: true,
  tekenSeconden: STANDAARD_SECONDEN,
  territoriumModus: 'strijd',
  kleurplaat: '',
  escapeMinuten: 20,
  wachttijd: 15,
  aantalSloten: 0,
  strafTijd: 60,
};

export const ESCAPE_MINUTEN = [null, 10, 15, 20, 30, 40, 45, 60];
export const AANTAL_GRAFIEKEN = [5, 8, 10, 12, 15];
/** Live quiz: zoveel vragen (0 = alle); een lesuur heeft geen plaats voor 100 vragen. */
export const LIVE_AANTALLEN = [25, 30, 40, 50];
export const WACHTTIJDEN = [0, 10, 15, 30, 60];
/** Escape room: straftijd na een foute code (seconden). */
export const STRAFTIJDEN = [30, 60, 120, 180];
export const TIMERS = [null, 30, 60, 90, 120, 180];
export const AANTAL_TEAMS = [2, 3, 4, 5, 6];
export const HARTEN = [2, 3, 4];
export const PER_BEURT = [5, 10, 0];
export const KLAS_TIJDEN = [15, 20, 30, 45, 60, 90];

/** Spellen waarin elke leerling op de eigen laptop speelt (één "team" met de hele klas). */
export const LIVE_SPELLEN: SpelType[] = ['live', 'kwadratentoren', 'escape', 'codekraker', 'challenger', 'touwtrek', 'territorium', 'puzzel', 'grafiekjacht', 'cluedo', 'whodunit'];
/** Elke leerling werkt in eigen tempo. */
export const EIGEN_TEMPO: SpelType[] = ['escape', 'whodunit', 'codekraker', 'kwadratentoren', 'cluedo', 'territorium', 'grafiekjacht', 'puzzel'];
/** Alleen of in teams van 2 of 3. */
export const KAN_IN_TEAMS: SpelType[] = ['escape', 'whodunit', 'cluedo'];

/** Een onthouden waarde enkel overnemen als ze nog een van de keuzes is. */
function neem<T>(waarde: T | undefined, keuzes: readonly T[]): waarde is T {
  return waarde !== undefined && keuzes.includes(waarde);
}

/** De instellingen van de vorige keer met dit spel (en deze klas) over de huidige keuzes leggen. */
export function metOnthouden(k: Keuzes, type: SpelType, i: SpelInstellingen): Keuzes {
  const n = { ...k };
  if (neem(i.aantal, AANTAL_TEAMS)) n.aantal = i.aantal;
  if (neem(i.timer, TIMERS)) n.timer = i.timer;
  if (neem(i.snelheidsbonus, [true, false])) n.snelheidsbonus = i.snelheidsbonus;
  // Willekeurige volgorde staat altijd standaard aan (niet onthouden).
  if (neem(i.vrijeNaam, [true, false])) n.vrijeNaam = i.vrijeNaam;
  if (neem(i.dubbel, [true, false])) n.dubbel = i.dubbel;
  if (type === 'quizbord' && neem(i.opLaptops, [true, false])) n.opLaptops = i.opLaptops;
  if (neem(i.zelfKiezen, [true, false])) n.zelfKiezen = i.zelfKiezen;
  if (neem(i.bomTijd as BomTijd | undefined, Object.keys(BOM_TIJDEN) as BomTijd[])) n.bomTijd = i.bomTijd as BomTijd;
  if (neem(i.aantalGrafieken, AANTAL_GRAFIEKEN)) n.aantalGrafieken = i.aantalGrafieken;
  if (neem(i.stukjes, STUKJES)) n.stukjes = i.stukjes;
  if (neem(i.harten, HARTEN)) n.harten = i.harten;
  if (neem(i.perBeurt, PER_BEURT)) n.perBeurt = i.perBeurt;
  if (neem(i.klasTijd, KLAS_TIJDEN)) n.klasTijd = i.klasTijd;
  if (neem(i.groep, [2, 3])) n.groep = i.groep;
  if (neem(i.rondeSec, RONDE_TIJDEN)) n.rondeSec = i.rondeSec;
  if (neem(i.teamGrootte, [0, 2, 3])) n.teamGrootte = i.teamGrootte;
  if (neem(i.vierGroep, [0, 2, 3])) n.vierGroep = i.vierGroep;
  if (neem(i.vierRondeSec, VIER_RONDE_TIJDEN)) n.vierRondeSec = i.vierRondeSec;
  const b = (i.basissen ?? []).filter((x): x is BasisId => (BASIS_IDS as readonly string[]).includes(x));
  if (b.length) n.basissen = b;
  const tids: string[] = TRANSFORMATIES.map((t) => t.id);
  if (i.transformaties) n.transformaties = i.transformaties.filter((x) => tids.includes(x)) as Transformatie[];
  if (neem(i.hacken, [true, false])) n.hacken = i.hacken;
  if (neem(i.tekenSeconden, TEKENTIJDEN)) n.tekenSeconden = i.tekenSeconden;
  if (neem(i.territoriumModus as TerritoriumModus | undefined, ['strijd', 'samen'])) n.territoriumModus = i.territoriumModus as TerritoriumModus;
  if (neem(i.kleurplaat, ['', ...KLEURPLATEN.map((x) => x.id)])) n.kleurplaat = i.kleurplaat;
  if (neem(i.escapeMinuten, ESCAPE_MINUTEN)) n.escapeMinuten = i.escapeMinuten;
  if (neem(i.wachttijd, WACHTTIJDEN)) n.wachttijd = i.wachttijd;
  if (i.aantalSloten !== undefined) n.aantalSloten = i.aantalSloten;
  if (neem(i.aantalLive, [0, ...LIVE_AANTALLEN])) n.aantalLive = i.aantalLive;
  if (neem(i.strafTijd, STRAFTIJDEN)) n.strafTijd = i.strafTijd;
  return n;
}

/** Aantal teams bij het kiezen van een spel: vier op een rij 2, live spellen 1 (de hele klas). */
export function teamsVoor(type: SpelType, aantal: number): number {
  return type === 'vieropeenrij' ? 2 : LIVE_SPELLEN.includes(type) ? 1 : aantal;
}
