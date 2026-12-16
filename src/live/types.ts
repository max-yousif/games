import type { AfstandToestand, Opdracht } from './afstand';
import type { CluedoThema, Figuur, Variabele, VraagType } from '../lib/types';
import type { CodekrakerInstellingen } from './codekraker';
import type { PubliekRaadsel } from './whodunit';
import type { TerritoriumModus } from './territorium';
import type { GrafiekjachtPubliek } from './grafiekjacht';
import type { PuzzelPubliek } from './puzzel';
import type { ChallengerInstellingen, ChallengerVraag, Uitslag } from './challenger';
import type { TeambordUitslag, TeambordVraag } from './teambord';
import type { TouwInstellingen, TouwLive } from './touwtrek';
import type { VierInstellingen, VierLive } from './vierduel';
import type { TeamspelInstellingen, TeamspelLive } from './teamspel';
import type { OverblijverInstellingen } from './overblijver';
import type { CodewedstrijdInstellingen } from './codewedstrijd';

/** Vraag zoals leerlingen ze zien: zonder antwoord. */
export interface PubliekeVraag {
  /** Bij invullen staan de gaten als merktekens ⟦1⟧, ⟦2⟧ ... in de tekst (getoond als ★, ●, ...). */
  tekst: string;
  type: VraagType;
  /** Keuzevragen: de opties. Ordenen: de items door elkaar. */
  opties: string[];
  /** Koppelen: linkerkolom (vaste volgorde) en rechterkolom (door elkaar). */
  links: string[];
  rechts: string[];
  /** Invullen: aantal gaten. */
  gaten: number;
  alsCode: boolean;
  punten: number;
  categorie: string;
  /** Afbeelding of grafiek; de afbeelding in een quiz als verwijzing "#n" naar LiveSessie.afbeeldingen. */
  figuur?: Figuur;
  /** Python-opdracht: de functie, de startcode en de zichtbare tests (de verborgen enkel geteld). */
  code?: { functie: string; start?: string; voorbeelden: { invoer: string; verwacht: string }[]; verborgen: number };
  /** Spellen in eigen tempo: de laptop vult de getallen zelf in (zelfde getallen als bij het nakijken). */
  variabelen?: Variabele[];
  /** Challenger: fase, wie de challenger is en de hulplijnen. */
  challenger?: ChallengerVraag;
  /** Quizbord, vier op een rij en bom op de laptops: fase, team aan de beurt en wie kiest. */
  teambord?: TeambordVraag;
}

export interface Oplossing {
  /** Index van de juiste optie bij meerkeuze, anders null. */
  juisteOptie: number | null;
  antwoord: string;
  uitleg: string;
  /** Challenger: wie eruit vloog, wie terugkwam, punten. */
  challenger?: Uitslag;
  teambord?: TeambordUitslag;
  /** Touwtrekken: de duels, de touwen en de stand (het bord stuurt dit door). */
  touwtrek?: TouwLive;
  /** Vier op een rij in duels: de borden en de stand. */
  vierduel?: VierLive;
  /** Kwadratentoren: de gouden minuten die de leerkracht zelf startte (ms sinds de start). */
  kwadraat?: { goud: [number, number][] };
  /** Escape room, whodunit, Murder Mystery in teams: wie in welk team zit (en de teamkeuze). */
  teamspel?: TeamspelLive;
}

export interface StandRij {
  /** Id van de speler (om de eigen plaats te vinden). */
  id?: string;
  /** Naam zoals op het scherm: de bijnaam als die ingesteld is. */
  naam: string;
  punten: number;
  juist: number;
  /** Escape room: tijd tot ontsnappen (ms), of null als nog niet ontsnapt. */
  tijdMs?: number | null;
  /** Codekraker: firewall actief, vermenigvuldiger, laatste melding (gehackt …). */
  firewall?: boolean;
  mult?: number;
  /** Territorium: kleurnummer en huidige reeks juiste antwoorden. */
  kleur?: number;
  reeks?: number;
  /** Last man standing: levens die nog over zijn (0 = uitgeschakeld). */
  levens?: number;
  /** Challenger: rol en harten (van de challenger). */
  rol?: 'klas' | 'zone' | 'challenger';
  harten?: number;
  /** Spellen in teams op de laptops: het team van de speler. */
  team?: number;
  /** Bom op de laptops: ontploffingen van het team. */
  ontploffingen?: number;
  /** Grafiekjacht: aantal afgewerkte rondes. */
  klaar?: number;
  /** Codekraker: hoe vaak het wachtwoord gekraakt werd (dan kiest de leerling een nieuw). */
  gehackt?: number;
  melding?: { tekst: string; tijdMs: number };
}

export type LiveStatus = 'lobby' | 'vraag' | 'antwoord' | 'bezig' | 'einde';
export type LiveModus = 'quiz' | 'escape';

export interface LiveSessie {
  id: string;
  code: string;
  titel: string;
  modus: LiveModus;
  namen: string[];
  vrijeNaam: boolean;
  status: LiveStatus;
  vraagNr: number;
  aantalVragen: number;
  vraag: PubliekeVraag | null;
  /** Escape room: alle sloten. */
  vragen: PubliekeVraag[] | null;
  /**
   * De afbeeldingen van de vragen (één keer opgehaald, niet bij elke wijziging): een vraag verwijst
   * ernaar met "#n", zodat ze niet bij elke nieuwe stand opnieuw naar elke laptop gaan.
   */
  afbeeldingen?: (string | null)[] | null;
  /** Escape room: seconden wachten na een fout antwoord. */
  wachttijd: number;
  /** Whodunit (escape-modus met een raadsel): het raadsel zonder oplossing. */
  raadsel?: PubliekRaadsel | null;
  /** Codekraker (escape-modus): de instellingen. */
  codekraker?: CodekrakerInstellingen | null;
  /** Kwadratentoren (escape-modus). */
  kwadratentoren?: { versie: 1 } | null;
  /** Cluedo (escape-modus): het thema, zonder oplossing. */
  cluedo?: CluedoThema | null;
  /** Territorium (escape-modus): ingesteld = dit spel. */
  territorium?: { versie: 1; seconden?: number; modus?: TerritoriumModus; kleurplaat?: string } | null;
  /** Grafiekjacht (escape-modus): per ronde de punten van de doelgrafiek. */
  grafiekjacht?: GrafiekjachtPubliek | null;
  /** Puzzel (escape-modus): het raster; de foto komt apart (bijlage). */
  puzzel?: PuzzelPubliek | null;
  /** Challenger (quiz-modus): de instellingen. */
  challenger?: ChallengerInstellingen | null;
  /** Last man standing: levens bij de start. */
  overblijver?: OverblijverInstellingen | null;
  /** Codewedstrijd: de opdrachten staan in vragen (met de zichtbare tests). */
  codewedstrijd?: CodewedstrijdInstellingen | null;
  /** Touwtrekken (escape-modus): de instellingen. */
  touwtrek?: TouwInstellingen | null;
  /** Vier op een rij in duels (escape-modus): de instellingen. */
  vierduel?: VierInstellingen | null;
  /** Escape room, whodunit, Murder Mystery: in teams met gedeelde voortgang. */
  teamspel?: TeamspelInstellingen | null;
  vraagStart: string | null;
  timer: number | null;
  oplossing: Oplossing | null;
  stand: StandRij[];
  /** De leerkracht pauzeerde het spel: alle laptops staan stil. */
  pauze?: boolean;
}

export interface LiveSpeler {
  id: string;
  naam: string;
  /** Bijnaam voor op het scherm, of null. */
  bijnaam: string | null;
  /** false = losgekoppeld door de leerkracht. */
  verbonden: boolean;
}

export interface LiveAntwoord {
  id: string;
  spelerId: string;
  vraagNr: number;
  /**
   * Keuzevragen: index van de optie (als tekst). Open en getal: de getypte tekst.
   * Invullen, ordenen en koppelen: een JSON-lijst met teksten (zie antwoordUit in logic.ts).
   */
  antwoord: string;
  tijdMs: number;
  juist: boolean | null;
  punten: number;
  /** Escape room: pogingnummer (1, 2, ...). */
  poging: number;
  /** Escape room: het cijfer van de code bij een juist antwoord. */
  beloning: string | null;
}

export interface SessieInfo {
  id: string;
  titel: string;
  vrijeNamen: string[];
  vrijeNaam: boolean;
  status: LiveStatus;
}

/** Emoji's waarmee leerlingen kunnen reageren terwijl ze wachten. */
export const REACTIES = [
  { emoji: '😠', naam: 'boos' },
  { emoji: '😂', naam: 'grappig' },
  { emoji: '❤️', naam: 'hartje' },
  { emoji: '😢', naam: 'droevig' },
  { emoji: '💀', naam: 'doodskop' },
  { emoji: '🐐', naam: 'geit' },
] as const;

export type MeldingSoort = 'weg';
/** Een melding voor het bord; de naam komt van de server (niet te vervalsen door een leerling). */
export interface Melding {
  naam: string;
  soort: MeldingSoort;
}

/** Een reactie van een leerling (wordt niet bewaard, enkel doorgestuurd naar het bord). */
export interface Reactie {
  emoji: string;
  /** Naam zoals op het scherm (bijnaam als die er is). */
  naam: string;
}

export function isGeldigeReactie(r: unknown): r is Reactie {
  const x = r as Partial<Reactie> | null;
  return !!x && typeof x.naam === 'string' && REACTIES.some((e) => e.emoji === x.emoji);
}

export interface Beoordeling {
  id: string;
  juist: boolean;
  punten: number;
  beloning?: string | null;
}

export type FoutCode =
  | 'onbekende_code'
  | 'gesloten'
  | 'ongeldige_naam'
  | 'naam_bezet'
  | 'geen_vraag'
  | 'al_geantwoord'
  | 'te_laat'
  | 'al_opgelost'
  | 'wacht'
  | 'te_snel'
  | 'te_veel_laptops'
  | 'bijnaam_bezet'
  | 'geen_speler'
  | 'niet_aangemeld'
  | 'anoniem_uit'
  | 'schema_oud'
  | 'login_fout'
  | 'geen_leerkracht'
  | 'verbinding';

export const FOUT_TEKST: Record<FoutCode, string> = {
  onbekende_code: 'Deze code bestaat niet. Controleer de code op het bord.',
  gesloten: 'Dit spel is al afgelopen.',
  ongeldige_naam: 'Deze naam staat niet op de lijst.',
  naam_bezet: 'Deze naam is al gekozen op een andere laptop. Vraag de leerkracht om je los te koppelen.',
  geen_vraag: 'Deze vraag is al afgesloten.',
  al_geantwoord: 'Je hebt deze vraag al beantwoord.',
  te_laat: 'Te laat: de tijd was om.',
  al_opgelost: 'Dit is al beantwoord.',
  wacht: 'Even wachten voor je opnieuw probeert.',
  te_snel: 'Even rustig: te veel antwoorden na elkaar. Probeer het over een paar seconden opnieuw.',
  te_veel_laptops: 'Te veel nieuwe laptops na elkaar op dit netwerk. Probeer het over enkele minuten opnieuw.',
  bijnaam_bezet: 'Die bijnaam kan niet: het is de naam van een klasgenoot of iemand anders gebruikt hem al.',
  geen_speler: 'Je bent niet (meer) aangemeld in dit spel.',
  niet_aangemeld: 'Aanmelden is mislukt. Herlaad de pagina.',
  anoniem_uit: 'Anoniem aanmelden staat uit in Supabase (Authentication → Sign In / Providers → Allow anonymous sign-ins).',
  schema_oud: 'Deze functie vraagt een bijgewerkte database. Leerkracht: voer supabase/schema.sql opnieuw uit in Supabase.',
  login_fout: 'Gebruikersnaam of wachtwoord is niet juist.',
  geen_leerkracht: 'Dit kan enkel een leerkracht. Meld je aan met je leerkrachtaccount (rechtsboven).',
  verbinding: 'Geen verbinding met de server. Controleer het internet en probeer opnieuw.',
};

export class LiveFout extends Error {
  constructor(public code: FoutCode) {
    super(FOUT_TEKST[code]);
  }
}

/** Alles wat de app nodig heeft van de server (Supabase of de lokale demo). */
export interface LiveBackend {
  soort: 'supabase' | 'lokaal';

  // Leerkracht
  maakSessie(input: {
    titel: string;
    namen: string[];
    vrijeNaam: boolean;
    aantalVragen: number;
    timer: number | null;
    modus?: LiveModus;
    vragen?: PubliekeVraag[];
    /** De afbeeldingen waarnaar de vragen verwijzen ("#n"); één keer naar elke laptop. */
    afbeeldingen?: (string | null)[];
    wachttijd?: number;
    raadsel?: PubliekRaadsel;
    codekraker?: CodekrakerInstellingen;
    kwadratentoren?: { versie: 1 };
    cluedo?: CluedoThema;
    territorium?: { versie: 1; seconden?: number; modus?: TerritoriumModus; kleurplaat?: string };
    grafiekjacht?: GrafiekjachtPubliek;
    puzzel?: PuzzelPubliek;
    challenger?: ChallengerInstellingen;
    overblijver?: OverblijverInstellingen;
    codewedstrijd?: CodewedstrijdInstellingen;
    touwtrek?: TouwInstellingen;
    vierduel?: VierInstellingen;
    teamspel?: TeamspelInstellingen;
  }): Promise<LiveSessie>;
  startVraag(sessieId: string, nr: number, vraag: PubliekeVraag): Promise<void>;
  startEscape(sessieId: string): Promise<void>;
  wijzigSessie(sessieId: string, patch: Partial<Pick<LiveSessie, 'status' | 'oplossing' | 'stand' | 'pauze' | 'vraagStart'>>): Promise<void>;
  beoordeel(sessieId: string, items: Beoordeling[]): Promise<void>;
  ontkoppel(spelerId: string): Promise<void>;
  wisBijnaam(spelerId: string): Promise<void>;
  verwijderSessie(sessieId: string): Promise<void>;
  /** Een bijlage bij de sessie (de foto van de puzzel), één keer na het maken. */
  zetBijlage(sessieId: string, data: string): Promise<void>;
  volgSpelers(sessieId: string, cb: (s: LiveSpeler[]) => void): () => void;
  volgAntwoorden(sessieId: string, cb: (a: LiveAntwoord[]) => void): () => void;

  // Leerling
  sessieInfo(code: string): Promise<SessieInfo | null>;
  deelnemen(code: string, naam: string): Promise<{ sessieId: string; spelerId: string; naam: string }>;
  mijnSpeler(sessieId: string): Promise<LiveSpeler | null>;
  /** Bijnaam instellen of wissen (lege tekst); geeft de bewaarde bijnaam terug. */
  bijnaam(sessieId: string, bijnaam: string): Promise<string | null>;
  /** Het spel verlaten: de naam komt weer vrij. */
  verlaten(sessieId: string): Promise<void>;
  antwoord(sessieId: string, vraagNr: number, antwoord: string): Promise<void>;

  // Beide (leerlingen zien enkel hun eigen antwoorden)
  /** De bijlage van de sessie, of null. */
  bijlage(sessieId: string): Promise<string | null>;
  volgSessie(sessieId: string, cb: (s: LiveSessie | null) => void): () => void;

  // Teams (escape room, whodunit, Murder Mystery): het bord stuurt elk team de gedeelde voortgang,
  // enkel naar de laptops van dat team (niet bewaard, telkens opnieuw doorgestuurd).
  zendTeam(sessieId: string, team: number, data: unknown): Promise<void>;
  volgTeam(sessieId: string, team: number, cb: (data: unknown) => void): () => void;

  // Reacties: niet bewaard, rechtstreeks doorgestuurd (Supabase Realtime of tussen tabbladen).
  reageer(sessieId: string, reactie: Reactie): Promise<void>;
  volgReacties(sessieId: string, cb: (r: Reactie) => void): () => void;

  // Meldingen voor het bord (bv. "verliet het spel"): via de server, die zelf de naam invult.
  meld(sessieId: string, soort: MeldingSoort): Promise<void>;
  volgMeldingen(sessieId: string, cb: (m: Melding) => void): () => void;

  // Afstandsbediening: enkel de leerkracht van het spel (ook op een ander toestel, met hetzelfde account).
  /** De lopende spellen van deze leerkracht, nieuwste eerst. */
  mijnSessies(): Promise<{ id: string; titel: string; code: string }[]>;
  zetAfstand(sessieId: string, toestand: AfstandToestand): Promise<void>;
  volgAfstand(sessieId: string, cb: (t: AfstandToestand | null) => void): () => void;
  stuurOpdracht(sessieId: string, opdracht: Opdracht): Promise<void>;
  volgOpdrachten(sessieId: string, cb: (o: Opdracht) => void): () => void;
}
