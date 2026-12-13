import type { Toestand as ChallengerToestand, Uitslag as ChallengerUitslag } from '../live/challenger';
export type Vak = 'wiskunde' | 'python' | 'ict' | 'andere';

export type VraagType = 'open' | 'meerkeuze' | 'waaronwaar' | 'getal' | 'invullen' | 'ordenen' | 'koppelen' | 'python';

/** Een grafiek bij een vraag: één tot drie voorschriften (f, g, h) in een assenstelsel. */
export interface GrafiekFiguur {
  functies: string[];
  /** Zichtbaar deel van het assenstelsel (standaard x van −8 tot 8 en y van −6 tot 6). */
  venster?: { xMin: number; xMax: number; yMin: number; yMax: number };
}

/** Een test van een Python-opdracht: de argumenten en het verwachte resultaat, als Python. */
export interface PythonTestgeval {
  invoer: string;
  verwacht: string;
  /** Niet getoond aan de leerlingen (tegen uitkomsten die er gewoon in geschreven worden). */
  verborgen?: boolean;
}

/** Python-opdracht (Codewedstrijd): schrijf een functie die de tests doorstaat. */
export interface PythonOpdracht {
  functie: string;
  /** Code waarmee de leerling begint, bv. "def kwadraat(x):\n    ". */
  start?: string;
  tests: PythonTestgeval[];
  /** Voorbeeldoplossing (enkel voor de leerkracht, om de tests te controleren). */
  oplossing?: string;
}

/** Een variabele in een vraag: elke leerling krijgt een getal uit het bereik (stap 1, tenzij anders). */
export interface Variabele {
  /** Eén letter, bv. a. */
  naam: string;
  van: number;
  tot: number;
  stap?: number;
  /** 0 niet gebruiken (bv. een coëfficiënt). */
  nietNul?: boolean;
}

/** Een afbeelding en/of grafiek bij een vraag. */
export interface Figuur {
  /** Verkleinde afbeelding als data-URL. In een live spel ook "#n": de n-de afbeelding van de sessie. */
  afbeelding?: string;
  grafiek?: GrafiekFiguur;
}

export interface Vraag {
  id: string;
  /** Kolom op het quizbord, bv. "Ontbinden". */
  categorie: string;
  punten: number;
  type: VraagType;
  /**
   * Tekst met $LaTeX$, `code` en ```codeblokken```.
   * Bij invullen staan de gaten tussen dubbele vierkante haken: [[antwoord]] of [[0,5|1/2]].
   */
  tekst: string;
  /** Antwoord bij een open vraag of een getal. */
  antwoord: string;
  /** Open vraag: andere antwoorden die ook juist zijn. */
  alternatieven?: string[];
  /** Open vraag: elke wiskundig gelijkwaardige uitdrukking is juist (bij integralen mag de constante verschillen). */
  gelijkwaardig?: boolean;
  /** Meerkeuze: de opties. Ordenen: de items in de juiste volgorde. */
  opties: string[];
  /** Meerkeuze: index van de juiste optie. Waar/onwaar: 0 = waar, 1 = onwaar. */
  juisteOptie: number;
  /** Getal: toegelaten afwijking (absoluut), bv. 0,01. */
  tolerantie?: number;
  /** Koppelen: paren [links, rechts]. */
  paren?: [string, string][];
  /** Ordenen: items tonen als code (bv. Python-lijnen met inspringing). */
  alsCode?: boolean;
  /** Afbeelding of grafiek bij de vraag. */
  figuur?: Figuur;
  /** Python-opdracht (type python). */
  code?: PythonOpdracht;
  /** Variabelen: {{a}} of {{2*a}} in de tekst, de antwoorden en de grafiek krijgen per leerling andere getallen. */
  variabelen?: Variabele[];
  uitleg: string;
}

/**
 * Whodunit: een logisch raadsel. Leerlingen vullen een tabel in (per categorie een waarde per kolom)
 * en verdienen hints door de oefeningen van de vragenset juist op te lossen.
 */
export interface Raadsel {
  titel: string;
  /** Het verhaal (met opmaak zoals bij vragen). */
  verhaal: string;
  /** Uitleg boven de kolommen, bv. "Deze leerling is gecrasht als...". */
  kolomTitel: string;
  /** Kolommen van de tabel, bv. 1e, 2e, 3e, 4e. */
  kolommen: string[];
  /** Rijen van de tabel; per categorie de juiste waarde in elke kolom (de oplossing). */
  categorieen: { naam: string; oplossing: string[] }[];
  /** Hints ("roddels"), te verdienen met de oefeningen. */
  hints: string[];
}

export interface Vragenset {
  id: string;
  titel: string;
  beschrijving: string;
  /** Het eerste vak (voor oudere versies); alle vakken staan in `vakken`. */
  vak: Vak;
  /** Eén of meer vakken. Ontbreekt bij oudere sets: dan enkel `vak`. */
  vakken?: Vak[];
  /** Leerjaren (1-6). Ontbreekt bij oudere sets: dan afgeleid uit de tekst `leerjaar`. */
  jaren?: number[];
  /** Lesuren per week (bv. 3 u in humane, 5 u in het 3e jaar). Ontbreekt: afgeleid uit de tekst `leerjaar`. */
  uren?: number[];
  leerjaar: string;
  vragen: Vraag[];
  /** Id van een voorbeeldset, zodat die niet dubbel toegevoegd wordt. */
  voorbeeld?: string;
  /** Raadsel voor het spel Whodunit. */
  raadsel?: Raadsel;
  /** Cluedo: eigen verdachten, locaties en wapens (anders het standaardthema). */
  cluedo?: CluedoThema;
  /** Coverafbeelding (JPEG als data-URL, 16:9). */
  cover?: string;
  /** Foto voor de puzzel (data-URL, verkleind). */
  puzzelFoto?: string;
  /** Hoe vaak deze set gespeeld werd en met hoeveel spelers in totaal (blijft, ook als resultaten gewist worden). */
  statistiek?: { gespeeld: number; spelers: number };
  aangemaakt: string;
  gewijzigd: string;
}

export interface Leerling {
  id: string;
  naam: string;
}

/** Hoe de namen in een klas geschreven zijn: "Anna Peeters" of "Peeters Anna". */
export type NaamVolgorde = 'voornaam' | 'achternaam';

export interface Klas {
  id: string;
  naam: string;
  leerlingen: Leerling[];
  /** Standaard voornaam eerst. */
  naamVolgorde?: NaamVolgorde;
  /** Leerjaar (1-7), zelf gekozen; 0 = geen jaar. Ontbreekt: afgeleid uit de naam (3A = 3). */
  jaar?: number;
  /** Lesuren per week van het vak in deze klas (bv. 3 in humane, 6 in wiskunde-wetenschappen); ontbreekt = niet aangeduid. */
  uren?: number;
}

/** Cluedo: de kaarten waaruit de oplossing getrokken wordt. */
export interface CluedoThema {
  titel: string;
  verdachten: string[];
  locaties: string[];
  wapens: string[];
  /**
   * Cluedo met opgaven per kaart (bv. integralen): bij elke kaart (zelfde volgorde als de namen) een
   * opgave en de uitkomst. Een juiste uitkomst streept die kaart weg. Een kaart zonder opgave is de
   * oplossing (hoogstens één per soort); zonder zo'n kaart kiest de laptop de oplossing.
   */
  opgaven?: Record<'verdachten' | 'locaties' | 'wapens', KaartOpgave[]>;
  /** Enkel op de server: de uitkomst bij elke kaart, om op het detectiveblad te tonen (zonder opgaven). */
  uitkomsten?: Record<'verdachten' | 'locaties' | 'wapens', string[]>;
  /** Enkel op de server: met opgaven per kaart (de leerling kiest zelf een opgave). */
  metOpgaven?: boolean;
  /** De oplossing, door de leerkracht aangeduid (per soort; wat ontbreekt, kiest de laptop). */
  oplossing?: Partial<CluedoOplossing>;
  /**
   * Elke kaart (behalve de oplossing) krijgt bij de start een eigen vraag uit de set: een vraag met
   * "Wie? Naam" in de uitleg die kaart, de andere willekeurig.
   */
  metVragen?: boolean;
}

export interface KaartOpgave {
  opgave: string;
  uitkomst: string;
  /**
   * Een (meerkeuze)vraag uit de vragenset in plaats van een eigen opgave. Het juiste antwoord streept
   * deze kaart weg; een fout antwoord stil een andere kaart.
   */
  vraagId?: string;
}

export interface CluedoOplossing {
  verdachte: string;
  locatie: string;
  wapen: string;
}

export type SpelType = 'quizbord' | 'vieropeenrij' | 'bom' | 'live' | 'overblijver' | 'codewedstrijd' | 'escape' | 'whodunit' | 'codekraker' | 'cluedo' | 'territorium' | 'grafiekjacht' | 'puzzel' | 'challenger' | 'touwtrek' | 'kwadratentoren';

export interface Team {
  naam: string;
  kleur: string;
  leerlingen: Leerling[];
}

export interface Beurt {
  vraagId: string;
  team: number;
  /** null = het hele team antwoordde. */
  leerlingId: string | null;
  juist: boolean;
  punten: number;
  tijd: string;
}

export interface Zet {
  team: number;
  kolom: number;
}

/** Extra gegevens van een live spel (elke leerling op de eigen laptop). */
export interface LiveInfo {
  backend: 'supabase' | 'lokaal';
  sessieId: string;
  code: string;
  snelheidsbonus: boolean;
  /** true wanneer de server-gegevens gewist zijn (na "Afsluiten"). */
  afgesloten: boolean;
  /** Last man standing: levens per leerling bij de start. */
  overblijver?: { levens: number };
  /** Escape room: de geheime code (enkel bij de leerkracht). */
  escapeCode?: string;
  /** Teams: de geheime sleutel waarmee het bord de gedeelde voortgang ondertekent (blijft op deze laptop). */
  teamSleutel?: JsonWebKey;
  /** Escape room: tijd tot ontsnappen (ms) per leerlingnaam. */
  ontsnapt?: Record<string, number>;
  /** Codekraker: munten per leerlingnaam op het einde. */
  munten?: Record<string, number>;
  /** Territorium: kleur per speler-id en gebied (vakjes) per leerlingnaam op het einde. */
  kleuren?: Record<string, number>;
  gebied?: Record<string, number>;
  /** Territorium: seconden per tekenbeurt. */
  tekenSeconden?: number;
  /** Territorium: samen een kleurplaat inkleuren (id van de tekening) in plaats van tegen elkaar. */
  kleurplaat?: string;
  /** Territorium: het veld en de ranglijst op het einde (om het eindscherm te tonen). */
  eindveld?: string;
  eindstand?: { id?: string; naam: string; punten: number; juist: number; fout?: number; kleur?: number; tijdMs?: number | null }[];
  /** Codekraker: hacken toegestaan. */
  hacken?: boolean;
  /** Grafiekjacht: de doelgrafieken (het voorschrift blijft op deze laptop). */
  doelen?: { basis: string; a: number; b: number; c: number; d: number; schaal?: 3 | 4 }[];
  /** Challenger: de toestand van het spel en per gespeelde vraag de uitslag (null = overgeslagen). */
  challenger?: { toestand: ChallengerToestand; log: { q: number; vraagId: string; uitslag: ChallengerUitslag | null }[] };
  /** Escape room, whodunit, Murder Mystery in teams: wie in welk team zit en de fase. */
  teamspel?: { teamVan: Record<string, number>; aantal: number; fase: 'wacht' | 'keuze' | 'spel'; groep: number; zelfKiezen: boolean };
  /** Touwtrekken: teams per speler, de lopende ronde en de uitslagen (om te kunnen hervatten). */
  touwtrek?: {
    teamVan: Record<string, number>;
    /** Groepjes van 2 of 3. */
    groep: number;
    /** De leerlingen kiezen zelf hun team; het aantal teams ligt vast vanaf het kiezen. */
    zelfKiezen?: boolean;
    aantalTeams?: number;
    ronde: number;
    fase: 'wacht' | 'teamkeuze' | 'spel' | 'pauze' | 'einde';
    eindeOm?: number;
    uitslagen: import('../live/touwtrek').RondeUitslag[];
  };
  /** Kwadratentoren: de gouden minuten die de leerkracht zelf startte (ms sinds de start). */
  kwadraatGoud?: [number, number][];
  /** Vier op een rij in duels (groepjes op de laptops): teams, ronde, borden en uitslagen. */
  vierduel?: {
    teamVan: Record<string, number>;
    groep: number;
    zelfKiezen?: boolean;
    aantalTeams?: number;
    ronde: number;
    fase: 'wacht' | 'teamkeuze' | 'spel' | 'pauze' | 'einde';
    eindeOm?: number;
    /** Volgend vrij stapnummer op de server. */
    nr: number;
    borden: import('../live/vierduel').Bord[];
    uitslagen: import('../live/touwtrek').RondeUitslag[];
  };
  /** Quizbord, vier op een rij en bom op de laptops: teams, beurten om te kiezen, volgnummer. */
  teambord?: import('../live/teambord').TeambordToestand;
  /** Puzzel: aantal stukjes (de foto zelf staat enkel op de server en in de vragenset). */
  stukjes?: number;
  /** Namen op de server (voornaam, of een groepje "Anna & Bert") met de leerlingen erachter. */
  namen?: Record<string, string[]>;
  /** Bijnamen per leerlingnaam (voor op het scherm). */
  bijnamen?: Record<string, string>;
}

export interface Sessie {
  id: string;
  spelType: SpelType;
  setId: string;
  setTitel: string;
  klasNaam: string;
  /** Kopie van de vragen bij de start, zodat latere wijzigingen de sessie niet breken. */
  vragen: Vraag[];
  teams: Team[];
  /** Seconden per vraag, of null zonder timer. */
  timer: number | null;
  /** Volgorde waarin vragen getrokken worden (vier op een rij). */
  vraagVolgorde: string[];
  beurten: Beurt[];
  /** Vier op een rij: gevallen schijven. */
  zetten: Zet[];
  gestart: string;
  beeindigd: string | null;
  live?: LiveInfo;
  /** Whodunit: kopie van het raadsel (met de oplossing) bij de start. */
  raadsel?: Raadsel;
  /** Cluedo: het thema en de oplossing (enkel op de laptop van de leerkracht). */
  cluedo?: { thema: CluedoThema; oplossing: CluedoOplossing };
  /** Bom doorgeven: levens, wie de bom heeft en de ronde. */
  bom?: import('./bom').BomToestand;
  /** Meegeteld in de statistiek van de vragenset. */
  geteld?: boolean;
  /**
   * De leerkracht koos "Resultaten bewaren". Enkel bewaarde spellen staan bij de resultaten en gaan
   * naar de cloud; niet-bewaarde spellen worden opgeruimd. (Ontbreekt bij spellen van vroeger.)
   */
  bewaard?: boolean;
  /** Quizbord: dubbele punten voor een leerling die alleen antwoordt. */
  dubbelIndividueel?: boolean;
  /** Naamvolgorde van de klas, voor de korte namen op het scorebord. */
  naamVolgorde?: NaamVolgorde;
}
