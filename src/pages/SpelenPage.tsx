import { useMemo, useState, type ReactNode } from 'react';
import { GeluidMenu } from '../components/GeluidMenu';
import { Button, inputClass, labelClass, Notice, PageHeader, Section } from '../components/ui';
import { backend, supabaseIngesteld } from '../live/config';
import { AANTAL_NUMMERS } from '../live/codekraker';
import { RONDE_TIJDEN } from '../live/touwtrek';
import { VIER_RONDE_TIJDEN } from '../live/vierduel';
import { koppelVragen, metOpgaven, moderniseer, nodigeVragen, opgaveVragen, publiekThema, STANDAARD_THEMA, themaProblemen, trekOplossing } from '../live/cluedo';
import { KLEURPLATEN, STANDAARD_SECONDEN, TEKENTIJDEN, type TerritoriumModus } from '../live/territorium';
import { raster, STUKJES } from '../live/puzzel';
import { CoverFout, maakPuzzelFoto, verhoudingVan } from '../lib/cover';
import { alsVragen, BASIS_IDS, BASISFUNCTIES, maakDoelen, publiek, TRANSFORMATIES, type BasisId, type Transformatie } from '../live/grafiekjacht';
import { CluedoThemaEditor } from '../components/CluedoThemaEditor';
import { maakEscapeCode } from '../live/escape';
import { nieuwRaadsel, publiekRaadsel, raadselProblemen } from '../live/whodunit';
import { publiekeVraag } from '../live/logic';
import { beginTeambord } from '../live/teambord';
import { LiveFout } from '../live/types';
import { gebalanceerd, samenSpelen, speelbareVragen, vakkenVan } from '../lib/questions';
import { ga, href } from '../lib/route';
import { shuffle } from '../lib/random';
import { maakTeams, nieuweSessie, TEAM_KLEUREN } from '../lib/session';
import { korteNamen, naamVolgordeVan } from '../lib/students';
import type { Store } from '../lib/store';
import type { CluedoThema, Leerling, Sessie, SpelType, Team, Vak, Vraag, Vragenset } from '../lib/types';
import { VraagKeuze } from '../components/VraagKeuze';
import { jarenVanSet, urenVanSet, VAK_LABELS } from './SetsPage';
import { klasJaar } from './KlassenPage';
import { BOM_TIJDEN, nieuweBom, type BomTijd } from '../lib/bom';
import { bewaarInstellingen, leesInstellingen } from '../lib/instellingen';

/** Speluitleg bij stap 4, standaard ingeklapt. */
const SPELUITLEG: Record<SpelType, string> = {
  kwadratentoren:
    'Elke leerling klimt met een eigen blokpoppetje in een toren, in eigen tempo. Juist = één platform hoger en een wortel. Fout = twee platformen terug (je ziet het juiste antwoord), maar nooit onder je laatste checkpoint; elke 2de fout kost ook een wortel. De eerste 10 vragen zijn de gemakkelijkste (de laagste punten). Het spel draait in volledig scherm; wie langer dan 5 seconden naar een ander tabblad of programma gaat, hoort een alarm en zakt 5 platformen als jij dat op het bord bevestigt. De checkpoints liggen op de kwadraten 1, 4, 9, 16 …; wie er voor het eerst komt, krijgt k wortels bij k². Vanaf 5 juist op rij: een wortel extra per juist antwoord. Na 15 en 30 minuten, in de laatste minuut (met een totale tijd) of met de knop op het bord een gouden minuut met dubbele wortels. Met de wortels kopen leerlingen kleren, kapsels, dansjes en checkpoint-geluiden; bij elk checkpoint komt er meer in de winkel. Wie het hoogst staat, wint; bij gelijkstand wie minder fouten maakte. In de score bij de resultaten kost elke 2 foute antwoorden 1 punt (tegen gokken).',
  quizbord: 'Een bord met categorieën en punten. De teams kiezen om beurt een vak en beantwoorden de vraag; juist = de punten. Met dubbele punten verdient een leerling die alleen antwoordt (zonder overleggen) het dubbele. Op de laptops kiest één teamlid (om beurt) het vak en antwoordt elk teamlid; de meerderheid beslist.',
  vieropeenrij: 'Twee teams beantwoorden om beurt een vraag op hun laptops; de meerderheid van het team beslist. Juist = een teamlid kiest de kolom voor de schijf (de eerste klik telt). Wie eerst vier op een rij heeft, wint. In groepjes van 2 of 3 spelen een paar borden tegelijk, in rondes iedereen tegen iedereen; met 2 grote teams speelt de klas op één bord.',
  bom: 'De bom tikt bij het team aan de beurt. Juist = de bom naar het volgende team; fout = een nieuwe vraag terwijl de bom verder tikt. Niemand weet wanneer ze ontploft. Alle vragen komen aan bod; de minste ontploffingen wint. Het eerste antwoord van het team met de bom telt. Overslaan kan, maar kost 20 s straftijd terwijl de bom verder tikt; de vraag kan later bij een ander team terugkomen.',
  live: 'Elke leerling beantwoordt dezelfde vraag op de eigen laptop; jij volgt live mee op het bord en kan afwijkende antwoorden nog goedkeuren. Met de snelheidsbonus levert sneller juist meer punten op.',
  escape: 'Elk antwoord geeft een cijfer van de code, juist of niet. Wie denkt de code te hebben, test ze: juist = ontsnapt, fout = straftijd. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  codekraker:
    'Elke leerling kiest een geheim wachtwoord en beantwoordt vragen in eigen tempo (de vragen komen steeds opnieuw). Na een juist antwoord kiest de leerling een kistje: munten (1.000 tot 25.000), een vermenigvuldiger, een firewall, pech of een kans om te hacken (iemand uit de top 3). Wie het wachtwoord raadt, steelt een deel van diens munten. De meeste munten op het einde wint. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en verliest munten (10 %, daarna telkens meer) aan de 3 laatsten, als jij dat op het bord bevestigt.',
  territorium: 'Juist antwoord = even tekenen in je eigen kleur; meer juist na elkaar = een groter penseel. 1 tegen allen: het meeste gebied wint, je mag over anderen kleuren. Samen inkleuren: samen één tekening inkleuren, elk in de eigen kleur. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  touwtrek:
    'Teams van 2 of 3 spelen duels tegen elkaar, alle duels tegelijk. Elke leerling beantwoordt vragen in eigen tempo: juist trekt het touw naar het eigen team, fout één stap terug. Wie 8 stappen voorsprong heeft, wint meteen; anders telt waar het touw hangt als de tijd om is. Iedereen speelt één keer tegen iedereen (winst 2 punten, gelijk 1). Een team van 2 trekt per antwoord iets harder dan een team van 3.',
  challenger:
    'Eén leerling is de challenger, de rest is de klas. De klas antwoordt eerst, dan de challenger alleen. Juist? Wie in de klas fout was, vliegt naar de Comeback Zone (GET OUT!) en komt terug met twee juiste antwoorden na elkaar. Fout? Een hart minder. Hulplijnen, elk één keer per leerling in het hele spel: 📊 Wat denkt de klas?, 🐱 Copycat en 🎯 Tweede kans. Eén keer per beurt: 💰 inzet ×2.',
  puzzel: 'Elk juist antwoord geeft een stukje van de foto; de leerling sleept het naar de juiste plaats. Wie de puzzel als eerste af heeft, wint. De foto blijft bij de vragenset.',
  grafiekjacht:
    'Elke leerling zoekt in eigen tempo het voorschrift bij dezelfde reeks grafieken en ziet de eigen grafiek meteen over de doelgrafiek. De leerling ziet de vorm (bv. y = a(x − c)² + d) en punten met gehele coördinaten. Eerst één transformatie per grafiek (bij de sinus twee), daarna telkens meer, op het einde alle gekozen. Vanaf grafiek 4 kan bij de sinus de horizontale as in stappen van π/4 of π/3 staan. Vanaf grafiek 7 ziet de leerling de eigen grafiek pas bij het indienen. Eerste poging juist = 3 punten, tweede = 2, daarna 1. Na 2 foute pogingen mag een leerling de oplossing zien en verdergaan.',
  cluedo:
    'De laptop van de leerkracht trekt in het geheim een dader, een plaats en een wapen. Leerlingen beantwoorden vragen in eigen tempo; elk juist antwoord streept een kaart weg die niet de oplossing is. Wie denkt het te weten, beschuldigt: juist = opgelost, fout = straftijd. Wie het snelst oplost, wint. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
  whodunit:
    'Leerlingen lezen het verhaal, lossen de oefeningen op en krijgen voor elk juist antwoord een hint. Met de hints vullen ze de tabel in; wie de tabel als eerste volledig juist heeft, wint. Het raadsel stel je in onderaan de editor van de vragenset. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en moet 30 s wachten.',
};

const SPELLEN: { type: SpelType; icoon: string; naam: string; tekst: string }[] = [
  { type: 'quizbord', icoon: '🟦', naam: 'Quizbord', tekst: 'Teams kiezen om beurt een vak. 2 tot 6 teams.' },
  { type: 'vieropeenrij', icoon: '🔴', naam: 'Vier op een rij', tekst: 'Juist = een schijf. Groepjes, borden tegelijk.' },
  { type: 'bom', icoon: '💣', naam: 'Bom doorgeven', tekst: 'Juist = bom naar het volgende team. In teams.' },
  { type: 'live', icoon: '💻', naam: 'Live quiz', tekst: 'Klassieke quiz, elk op de eigen laptop.' },
  { type: 'escape', icoon: '🗝️', naam: 'Escape room', tekst: 'Elk antwoord geeft een cijfer van de code.' },
  { type: 'kwadratentoren', icoon: '🟧', naam: 'Kwadratentoren', tekst: 'Klim met je blokpoppetje, koop kleren.' },
  { type: 'codekraker', icoon: '🔐', naam: 'Codekraker', tekst: 'Munten verdienen en elkaars wachtwoord hacken.' },
  { type: 'territorium', icoon: '🖌️', naam: 'Territorium', tekst: 'Juist = even tekenen in je eigen kleur.' },
  { type: 'challenger', icoon: '⚔️', naam: 'Challenger', tekst: 'Eén leerling tegen de hele klas.' },
  { type: 'touwtrek', icoon: '🪢', naam: 'Touwtrekken', tekst: 'Duels in teams van 2 of 3: juist trekt het touw.' },
  { type: 'puzzel', icoon: '🧩', naam: 'Puzzel', tekst: 'Elk juist antwoord geeft een puzzelstukje.' },
  { type: 'grafiekjacht', icoon: '🎯', naam: 'Graph Sniper', tekst: 'Voorschrift zoeken bij een grafiek. Zonder vragenset.' },
  { type: 'cluedo', icoon: '🔎', naam: 'Murder Mystery', tekst: 'Wie, waar en waarmee? Streep kaarten weg.' },
  { type: 'whodunit', icoon: '🕵️', naam: 'Whodunit', tekst: 'Hints verdienen voor een logisch raadsel.' },
];

const BORD_SPELLEN: SpelType[] = ['quizbord', 'vieropeenrij', 'bom'];
const LIVE_SPELLEN: SpelType[] = ['live', 'kwadratentoren', 'escape', 'codekraker', 'challenger', 'touwtrek', 'territorium', 'puzzel', 'grafiekjacht', 'cluedo', 'whodunit'];
/** Een raadsel oplossen in plaats van zoveel mogelijk vragen: minder vaak gespeeld, dus onderaan. */
const RAADSEL_SPELLEN: SpelType[] = ['escape', 'cluedo', 'whodunit'];
const VAK_ICONEN: Partial<Record<string, string>> = { wiskunde: '📐', python: '🐍', ict: '💻', andere: '📚' };
const VAK_SLEUTEL = 'games.v1.spelvak';
const UREN_SLEUTEL = 'games.v1.speluren';

const ESCAPE_MINUTEN = [null, 10, 15, 20, 30, 40, 45, 60];
const AANTAL_GRAFIEKEN = [5, 8, 10, 12, 15];
/** Live quiz: zoveel vragen (0 = alle); een lesuur heeft geen plaats voor 100 vragen. */
const LIVE_AANTALLEN = [25, 30, 40, 50];

/** Grafiekjacht heeft geen vragenset: de grafieken worden bij de start gemaakt. */
function grafiekSet(vragen: Vraag[]): Vragenset {
  const nu = new Date().toISOString();
  return { id: 'grafiekjacht', titel: 'Graph Sniper', beschrijving: '', vak: 'wiskunde', leerjaar: '', vragen, aangemaakt: nu, gewijzigd: nu };
}
const WACHTTIJDEN = [0, 10, 15, 30, 60];

/** Welke vragen uit staan, onthouden per vragenset en klas (in deze browser). */
const VRAAGKEUZE = 'games.v1.vraagkeuze';
function leesVraagKeuze(setId: string, klasId: string): Set<string> {
  try {
    const alles = JSON.parse(localStorage.getItem(VRAAGKEUZE) ?? '{}') as Record<string, string[]>;
    return new Set(alles[`${setId}:${klasId}`] ?? []);
  } catch {
    return new Set();
  }
}
function bewaarVraagKeuze(setId: string, klasId: string, uit: Set<string>) {
  try {
    const alles = JSON.parse(localStorage.getItem(VRAAGKEUZE) ?? '{}') as Record<string, string[]>;
    if (uit.size) alles[`${setId}:${klasId}`] = [...uit];
    else delete alles[`${setId}:${klasId}`];
    localStorage.setItem(VRAAGKEUZE, JSON.stringify(alles));
  } catch {
    // Niet kunnen bewaren is geen probleem.
  }
}
/** Escape room: straftijd na een foute code (seconden). */
const STRAFTIJDEN = [30, 60, 120, 180];

const TIMERS = [null, 30, 60, 90, 120, 180];
const AANTAL_TEAMS = [2, 3, 4, 5, 6];
const HARTEN = [2, 3, 4];
const PER_BEURT = [5, 10, 0];
const KLAS_TIJDEN = [15, 20, 30, 45, 60, 90];

/** Een onthouden waarde enkel overnemen als ze nog een van de keuzes is. */
function neem<T>(waarde: T | undefined, keuzes: readonly T[], zet: (w: T) => void) {
  if (waarde !== undefined && keuzes.includes(waarde)) zet(waarde);
}

type Stap = 1 | 2 | 3 | 4;

export function SpelenPage({ setId, store }: { setId?: string; store: Store }) {
  // Niets vooraf gekozen: zo kan je niet per ongeluk met de verkeerde vragenset of klas starten.
  const [stap, setStap] = useState<Stap>(1);
  // Eén of meer vragensets (meerdere: samen in dit spel, de sets zelf blijven apart).
  const [gekozenSets, setGekozenSets] = useState<string[]>(setId ? [setId] : []);
  // Eigen sets en die van collega's die met jou delen (die kan je enkel spelen).
  const alleSets = useMemo(() => [...store.sets, ...store.gedeeld.map((g) => g.set)], [store.sets, store.gedeeld]);
  const vanWie = useMemo(() => new Map(store.gedeeld.map((g) => [g.set.id, g.van])), [store.gedeeld]);
  const [spel, setSpel] = useState<SpelType | null>(null);
  // null = nog niet gekozen, '' = zonder klas.
  const [klasId, setKlasId] = useState<string | null>(null);
  const [zoek, setZoek] = useState('');
  const [jaar, setJaar] = useState(0);
  // Vak van de vragensets (onthouden in deze browser): '' = alle vakken.
  const [vak, setVakState] = useState<Vak | ''>(() => {
    try {
      return (localStorage.getItem(VAK_SLEUTEL) as Vak | null) ?? '';
    } catch {
      return '';
    }
  });
  // Uren per week (0 = alle), onthouden zoals het vak.
  const [uren, setUrenState] = useState(() => {
    try {
      return Number(localStorage.getItem(UREN_SLEUTEL) ?? 0) || 0;
    } catch {
      return 0;
    }
  });
  const setUren = (u: number) => {
    setUrenState(u);
    try {
      localStorage.setItem(UREN_SLEUTEL, String(u));
    } catch {
      // niet onthouden
    }
  };
  const setVak = (v: Vak | '') => {
    setVakState(v);
    try {
      localStorage.setItem(VAK_SLEUTEL, v);
    } catch {
      // niet onthouden
    }
  };
  const [aantal, setAantal] = useState(2);
  const [timer, setTimer] = useState<number | null>(null);
  const [snelheidsbonus, setSnelheidsbonus] = useState(true);
  const [willekeurig, setWillekeurig] = useState(true);
  const [aantalLive, setAantalLive] = useState(0); // live quiz: 0 = alle vragen
  const [vrijeNaam, setVrijeNaam] = useState(false);
  const [dubbel, setDubbel] = useState(true);
  /** Quizbord, vier op een rij en bom: op de laptops van de leerlingen in plaats van vooraan op het bord. */
  // Enkel het quizbord kan ook vooraan op het bord (zonder laptops); bom en vier op een rij altijd op de laptops.
  const [opLaptopsKeuze, setOpLaptops] = useState(false);
  /** Teams op de laptops: de leerlingen kiezen zelf hun team (in plaats van willekeurig). */
  const [zelfKiezen, setZelfKiezen] = useState(false);
  // Vier op een rij op de laptops: 2 grote teams (0), of groepjes van 2 of 3 op een paar borden tegelijk.
  const [vierGroep, setVierGroep] = useState(2);
  const [vierRondeSec, setVierRondeSec] = useState(600);
  // Zonder live server (enkel bij het testen van de website) speelt alles in deze browser.
  const demo = !supabaseIngesteld;
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const klas = store.klassen.find((k) => k.id === klasId) ?? null;
  const bronSets = useMemo(() => gekozenSets.flatMap((id) => alleSets.filter((s) => s.id === id)), [gekozenSets, alleSets]);
  // De eerste gekozen set: daar komen een nieuwe puzzelfoto, raadsel of Cluedo-thema bij.
  const hoofdSet = bronSets[0] ?? null;
  const set = useMemo(() => (bronSets.length ? samenSpelen(bronSets) : null), [bronSets]);
  const gekozenSet = set?.id ?? '';
  const alleVragen = set ? speelbareVragen(set) : [];
  // Vragen die niet meedoen in dit spel (de vragenset zelf blijft ongewijzigd).
  const [uit, setUit] = useState<Set<string>>(new Set());
  const vragen = alleVragen.filter((v) => !uit.has(v.id));
  // Live quiz met een aantal vragen: evenveel uit elke gekozen set en categorie (bij de start getrokken).
  const liveAantal = spel === 'live' && aantalLive > 0 && aantalLive < vragen.length ? aantalLive : 0;
  const escapeVragen = vragen;
  const [bomTijdKeuze, setBomTijdKeuze] = useState<BomTijd>('normaal');
  const kanOpLaptops = spel === 'quizbord' || spel === 'vieropeenrij' || spel === 'bom';
  const opLaptops = spel === 'quizbord' ? opLaptopsKeuze : kanOpLaptops;
  const vierDuels = spel === 'vieropeenrij' && vierGroep > 0;
  const isLive = spel === 'live' || spel === 'escape' || spel === 'whodunit' || spel === 'codekraker' || spel === 'cluedo' || spel === 'territorium' || spel === 'grafiekjacht' || spel === 'puzzel' || spel === 'challenger' || spel === 'touwtrek' || spel === 'kwadratentoren';
  // Escape room en whodunit: elke leerling werkt in eigen tempo.
  const eigenTempo = spel === 'escape' || spel === 'whodunit' || spel === 'codekraker' || spel === 'kwadratentoren' || spel === 'cluedo' || spel === 'territorium' || spel === 'grafiekjacht' || spel === 'puzzel';
  const zonderSet = spel === 'grafiekjacht';
  const [aantalGrafieken, setAantalGrafieken] = useState(8);
  const [stukjes, setStukjes] = useState(12);
  const [harten, setHarten] = useState(3);
  const [perBeurt, setPerBeurt] = useState(10);
  const [klasTijd, setKlasTijd] = useState(30);
  const [groep, setGroep] = useState(2);
  // Escape room, whodunit, Murder Mystery: alleen (0) of in teams van 2 of 3.
  const [teamGrootte, setTeamGrootte] = useState(0);
  const kanInTeams = spel === 'escape' || spel === 'whodunit' || spel === 'cluedo';
  const inTeams = kanInTeams && teamGrootte > 0;
  const [rondeSec, setRondeSec] = useState(180);
  const [fotoFout, setFotoFout] = useState<string | null>(null);
  // De foto van de puzzel staat bij de vragenset (anders de cover).
  const puzzelFoto = set?.puzzelFoto ?? set?.cover ?? null;
  const [basissen, setBasissen] = useState<BasisId[]>(['kwadraat', 'abs', 'wortel']);
  const [transformaties, setTransformaties] = useState<Transformatie[]>(['verschuiven', 'uitrekken', 'spiegelen']);
  // Cluedo: het thema voor dit spel (start van het thema van de vragenset, of het standaardthema).
  const [cluedoThema, setCluedoThema] = useState<CluedoThema>(() => moderniseer(alleSets.find((s) => s.id === (setId ?? alleSets[0]?.id))?.cluedo ?? STANDAARD_THEMA));
  const [cluedoSleutel, setCluedoSleutel] = useState(0);
  // Het Cluedo-thema open bij een set met een eigen thema; daarna beslist de leerkracht (niet vanzelf dichtklappen).
  const [themaOpen, setThemaOpen] = useState(() => Boolean(alleSets.find((s) => s.id === (setId ?? alleSets[0]?.id))?.cluedo));
  const laadCluedo = (t: CluedoThema) => {
    setCluedoThema(moderniseer(t));
    setCluedoSleutel((k) => k + 1);
  };
  const cluedoFouten =
    spel === 'cluedo'
      ? [
          ...themaProblemen(cluedoThema),
          ...(cluedoThema.metVragen && vragen.length < nodigeVragen(cluedoThema) ? [`Elke kaart behalve de oplossing heeft een vraag nodig: ${nodigeVragen(cluedoThema)} vragen, er zijn er ${vragen.length} gekozen.`] : []),
        ]
      : [];
  const [hacken, setHacken] = useState(true);
  const [tekenSeconden, setTekenSeconden] = useState(STANDAARD_SECONDEN);
  const [territoriumModus, setTerritoriumModus] = useState<TerritoriumModus>('strijd');
  /** Samen inkleuren: de gekozen tekening ('' = willekeurig). */
  const [kleurplaatKeuze, setKleurplaatKeuze] = useState('');
  const raadselFouten = spel === 'whodunit' ? raadselProblemen(set?.raadsel) : [];
  const aantalTeams = vierDuels || isLive ? 1 : spel === 'vieropeenrij' ? 2 : aantal;
  // Op het scherm enkel voornamen (met initiaal bij dezelfde voornaam).
  const naamVolgorde = klas ? naamVolgordeVan(klas.leerlingen.map((l) => l.naam), klas.naamVolgorde) : undefined;
  const kort = useMemo(() => {
    const l = klas?.leerlingen ?? [];
    const k = korteNamen(
      l.map((x) => x.naam),
      naamVolgorde,
    );
    return new Map(l.map((x, i) => [x.id, k[i]]));
  }, [klas, naamVolgorde]);
  const kortNaam = (l: Leerling) => kort.get(l.id) ?? l.naam;
  const [escapeMinuten, setEscapeMinuten] = useState<number | null>(20);
  const [wachttijd, setWachttijd] = useState(15);
  const [aantalSloten, setAantalSloten] = useState(0); // 0 = alle vragen
  const [strafTijd, setStrafTijd] = useState(60);

  const [teams, setTeams] = useState<Team[]>(() => maakTeams(klas?.leerlingen ?? [], aantalTeams));
  const [afwezig, setAfwezig] = useState<Leerling[]>([]);
  const verdeel = (leerlingen = klas?.leerlingen ?? [], n = aantalTeams, zonder = afwezig) => {
    const aanwezig = leerlingen.filter((l) => !zonder.some((a) => a.id === l.id));
    setTeams(maakTeams(aanwezig, n));
  };

  function markeerAfwezig(ti: number, l: Leerling) {
    setTeams((ts) => ts.map((t, i) => (i === ti ? { ...t, leerlingen: t.leerlingen.filter((x) => x.id !== l.id) } : t)));
    setAfwezig((a) => [...a, l]);
  }

  function terugAanwezig(l: Leerling) {
    setAfwezig((a) => a.filter((x) => x.id !== l.id));
    // Bij het kleinste team zetten.
    setTeams((ts) => {
      const kleinste = ts.reduce((best, t, i) => (t.leerlingen.length < ts[best].leerlingen.length ? i : best), 0);
      return ts.map((t, i) => (i === kleinste ? { ...t, leerlingen: [...t.leerlingen, l] } : t));
    });
  }

  /** Klik op een naam: de leerling schuift door naar het volgende team. */
  function verplaats(ti: number, leerlingId: string) {
    setTeams((ts) => {
      if (ts.length < 2) return ts;
      const l = ts[ti].leerlingen.find((x) => x.id === leerlingId)!;
      const doel = (ti + 1) % ts.length;
      return ts.map((t, i) =>
        i === ti ? { ...t, leerlingen: t.leerlingen.filter((x) => x.id !== leerlingId) } : i === doel ? { ...t, leerlingen: [...t.leerlingen, l] } : t,
      );
    });
  }

  function start() {
    if (!(set || zonderSet) || !spel) return;
    bewaarInstellingen(spel, klasId ?? '', {
      aantal, timer, snelheidsbonus, willekeurig, vrijeNaam, dubbel, opLaptops, zelfKiezen, bomTijd: bomTijdKeuze, aantalGrafieken, stukjes, harten, perBeurt, klasTijd, groep, rondeSec, teamGrootte, vierGroep, vierRondeSec,
      basissen, transformaties, hacken, tekenSeconden, territoriumModus, kleurplaat: kleurplaatKeuze, escapeMinuten, wachttijd, aantalSloten, aantalLive, strafTijd,
    });
    if (isLive) {
      void startLive();
      return;
    }
    if (kanOpLaptops && opLaptops) {
      void startOpLaptops();
      return;
    }
    const sessie = nieuweSessie({ spelType: spel, set: set!, vragen, klasNaam: klas?.naam ?? 'zonder klas', teams, timer: spel === 'bom' ? null : timer, naamVolgorde, dubbelIndividueel: spel === 'quizbord' && dubbel });
    if (spel === 'bom') sessie.bom = nieuweBom(teams.length, bomTijdKeuze);
    store.bewaarSessie(sessie);
    ga({ pagina: 'sessie', id: sessie.id });
  }

  /** Quizbord, vier op een rij of bom met de antwoorden van de laptops (het bord blijft op de projector). */
  async function startOpLaptops() {
    if (!spel || !set) return;
    setBezig(true);
    setFout(null);
    try {
      const soort = demo ? 'lokaal' : 'supabase';
      const leerlingen = teams.flatMap((t) => t.leerlingen);
      const metNamen = klas !== null && leerlingen.length > 0;
      const namen: Record<string, string[]> = metNamen ? Object.fromEntries(leerlingen.map((l) => [kortNaam(l), [l.id]])) : {};
      if (vierDuels) {
        // Vier op een rij in groepjes: in eigen tempo per bord (escape-modus), de vragen staan op elke laptop.
        const server = await backend(soort).maakSessie({
          titel: set.titel,
          namen: Object.keys(namen),
          vrijeNaam: !metNamen || vrijeNaam,
          aantalVragen: AANTAL_NUMMERS,
          timer: null,
          modus: 'escape',
          vragen: vragen.map(publiekeVraag),
          wachttijd: 0,
          vierduel: { versie: 1, rondeSec: vierRondeSec },
        });
        const basis = nieuweSessie({ spelType: 'vieropeenrij', set, vragen, klasNaam: klas?.naam ?? 'zonder klas', teams: [{ naam: klas?.naam ?? 'Spelers', kleur: TEAM_KLEUREN[0], leerlingen }], timer: null, naamVolgorde });
        const sessie: Sessie = {
          ...basis,
          vraagVolgorde: vragen.map((v) => v.id),
          live: {
            backend: soort,
            sessieId: server.id,
            code: server.code,
            snelheidsbonus: false,
            afgesloten: false,
            ...(metNamen ? { namen } : {}),
            vierduel: { teamVan: {}, groep: vierGroep, ronde: -1, fase: 'wacht' as const, nr: 0, borden: [], uitslagen: [], ...(zelfKiezen ? { zelfKiezen: true } : {}) },
          },
        };
        store.bewaarSessie(sessie);
        ga({ pagina: 'sessie', id: sessie.id });
        return;
      }
      const server = await backend(soort).maakSessie({ titel: set.titel, namen: Object.keys(namen), vrijeNaam: !metNamen || vrijeNaam, aantalVragen: vragen.length, timer: null, modus: 'quiz' });
      const sessie = nieuweSessie({ spelType: spel, set, vragen, klasNaam: klas?.naam ?? 'zonder klas', teams, timer: spel === 'bom' ? null : timer, naamVolgorde });
      if (spel === 'bom') sessie.bom = nieuweBom(teams.length, bomTijdKeuze);
      sessie.live = { backend: soort, sessieId: server.id, code: server.code, snelheidsbonus: false, afgesloten: false, ...(metNamen ? { namen } : {}), teambord: { ...beginTeambord(), ...(zelfKiezen ? { zelfKiezen: true } : {}) } };
      store.bewaarSessie(sessie);
      ga({ pagina: 'sessie', id: sessie.id });
    } catch (e) {
      setFout(e instanceof LiveFout ? e.message : 'Het spel kon niet gestart worden. Controleer de internetverbinding.');
    } finally {
      setBezig(false);
    }
  }

  async function startLive() {
    if (!spel || (!set && !zonderSet)) return;
    setBezig(true);
    setFout(null);
    try {
      const leerlingen = teams.flatMap((t) => t.leerlingen);
      const soort = demo ? 'lokaal' : 'supabase';
      const metNamen = klas !== null && leerlingen.length > 0;
      const escape = eigenTempo;
      const whodunit = spel === 'whodunit';
      const codekraker = spel === 'codekraker';
      const kwadratentoren = spel === 'kwadratentoren';
      const cluedo = spel === 'cluedo';
      const territorium = spel === 'territorium';
      const grafiekjacht = spel === 'grafiekjacht';
      const puzzel = spel === 'puzzel';
      const challenger = spel === 'challenger';
      const touwtrek = spel === 'touwtrek';
      const verhouding = puzzel ? await verhoudingVan(puzzelFoto!) : 1;
      const doelen = grafiekjacht ? maakDoelen(aantalGrafieken, basissen, transformaties) : [];
      const spelSet = grafiekjacht ? grafiekSet(alsVragen(doelen)) : set!;
      const kleurplaat = territorium && territoriumModus === 'samen' ? kleurplaatKeuze || KLEURPLATEN[Math.floor(Math.random() * KLEURPLATEN.length)].id : undefined;
      // Escape room: een (willekeurige) selectie van de vragen als sloten, in vaste volgorde.
      // Cluedo: de oplossing nu al trekken. Met een vraag per kaart krijgt nu elke kaart (behalve de
      // oplossing) een vraag uit de gekozen vragen; die opgaven zijn de vragen van het spel.
      const koppeling = cluedo && cluedoThema.metVragen ? koppelVragen(cluedoThema, vragen) : null;
      if (koppeling && 'fout' in koppeling) {
        setFout(koppeling.fout);
        return;
      }
      const spelThema = koppeling ? koppeling.thema : cluedoThema;
      const cluedoOplossing = cluedo ? (koppeling ? koppeling.oplossing : trekOplossing(cluedoThema)) : undefined;
      const metKaartOpgaven = cluedo && metOpgaven(spelThema);
      const gekozen = grafiekjacht
        ? spelSet.vragen
        : metKaartOpgaven
        ? shuffle(opgaveVragen(spelThema, cluedoOplossing!, spelSet.vragen))
        : spel === 'escape'
          ? aantalSloten > 0 && aantalSloten < escapeVragen.length
            ? shuffle(escapeVragen).slice(0, aantalSloten)
            : escapeVragen
          : liveAantal
            ? gebalanceerd(vragen, liveAantal, (v) => bronSets.find((b) => b.vragen.some((w) => w.id === v.id))?.id ?? '')
            : vragen;
      const escapeCode = spel === 'escape' ? maakEscapeCode(gekozen.length) : undefined;
      // Challenger: geen timer op de server; de klas krijgt haar tijd per vraag van het bord.
      const spelTimer = escape ? (escapeMinuten ? escapeMinuten * 60 : null) : challenger ? null : timer;
      // Op de server enkel voornamen; de koppeling met de klaslijst blijft hier.
      const namen: Record<string, string[]> = metNamen ? Object.fromEntries(leerlingen.map((l) => [kortNaam(l), [l.id]])) : {};
      const server = await backend(soort).maakSessie({
        titel: spelSet.titel,
        namen: Object.keys(namen),
        vrijeNaam: !metNamen || vrijeNaam,
        // Codekraker: de vragen komen steeds opnieuw; nummers vanaf ACTIE_BASIS zijn acties.
        aantalVragen: codekraker || kwadratentoren || cluedo || territorium || puzzel || touwtrek || spel === 'escape' || inTeams ? AANTAL_NUMMERS : gekozen.length,
        timer: spelTimer,
        modus: escape || touwtrek ? 'escape' : 'quiz',
        // Grafiekjacht: geen vragen, enkel de punten van de grafieken (het voorschrift blijft hier).
        vragen: grafiekjacht ? [] : escape || touwtrek ? gekozen.map(publiekeVraag) : undefined,
        wachttijd: spel === 'escape' || spel === 'cluedo' ? strafTijd : grafiekjacht || kwadratentoren ? 0 : escape ? wachttijd : 0,
        raadsel: whodunit && spelSet.raadsel ? publiekRaadsel(spelSet.raadsel) : undefined,
        codekraker: codekraker ? { hacken } : undefined,
        kwadratentoren: kwadratentoren ? { versie: 1 } : undefined,
        cluedo: cluedo ? publiekThema(spelThema) : undefined,
        territorium: territorium ? { versie: 1, seconden: tekenSeconden, ...(kleurplaat ? { modus: 'samen' as const, kleurplaat } : {}) } : undefined,
        grafiekjacht: grafiekjacht ? publiek(doelen) : undefined,
        puzzel: puzzel ? { versie: 1, ...raster(stukjes, verhouding), verhouding } : undefined,
        challenger: challenger ? { versie: 1, harten, perBeurt, klasTijd } : undefined,
        touwtrek: touwtrek ? { versie: 1, rondeSec } : undefined,
        teamspel: inTeams ? { versie: 1, groep: teamGrootte, zelfKiezen } : undefined,
      });
      // De foto apart, zodat ze maar één keer naar elke laptop gaat.
      if (puzzel) await backend(soort).zetBijlage(server.id, puzzelFoto!);
      const basis = nieuweSessie({
        spelType: whodunit ? 'whodunit' : codekraker ? 'codekraker' : kwadratentoren ? 'kwadratentoren' : cluedo ? 'cluedo' : territorium ? 'territorium' : grafiekjacht ? 'grafiekjacht' : puzzel ? 'puzzel' : challenger ? 'challenger' : touwtrek ? 'touwtrek' : escape ? 'escape' : 'live',
        set: spelSet,
        vragen: gekozen,
        klasNaam: klas?.naam ?? 'zonder klas',
        teams: [{ naam: klas?.naam ?? 'Spelers', kleur: TEAM_KLEUREN[0], leerlingen: metNamen ? leerlingen : [] }],
        timer: spelTimer,
        naamVolgorde,
      });
      const sessie = {
        ...basis,
        ...(whodunit && spelSet.raadsel ? { raadsel: spelSet.raadsel } : {}),
        // De oplossing blijft op deze laptop; de server krijgt enkel het thema.
        ...(cluedo ? { cluedo: { thema: spelThema, oplossing: cluedoOplossing! } } : {}),
        vraagVolgorde: (willekeurig || challenger) && !escape && !touwtrek ? basis.vraagVolgorde : gekozen.map((v) => v.id),
        live: {
          backend: soort,
          sessieId: server.id,
          code: server.code,
          snelheidsbonus: !escape && snelheidsbonus && timer !== null,
          afgesloten: false,
          escapeCode,
          ...(codekraker ? { hacken } : {}),
          ...(territorium ? { tekenSeconden, ...(kleurplaat ? { kleurplaat } : {}) } : {}),
          ...(grafiekjacht ? { doelen } : {}),
          ...(puzzel ? { stukjes } : {}),
          ...(touwtrek ? { touwtrek: { teamVan: {}, groep, ronde: -1, fase: 'wacht' as const, uitslagen: [], ...(zelfKiezen ? { zelfKiezen: true } : {}) } } : {}),
          ...(inTeams ? { teamspel: { teamVan: {}, aantal: 0, fase: 'wacht' as const, groep: teamGrootte, zelfKiezen } } : {}),
          ...(metNamen ? { namen } : {}),
        },
      } as const;
      store.bewaarSessie(sessie);
      ga({ pagina: 'sessie', id: sessie.id });
    } catch (e) {
      setFout(e instanceof LiveFout ? e.message : 'Het live spel kon niet gestart worden. Controleer de internetverbinding.');
    } finally {
      setBezig(false);
    }
  }

  const spelInfo = SPELLEN.find((s) => s.type === spel) ?? null;
  const klasGekozen = klasId !== null;

  /** De instellingen van de vorige keer met dit spel (en deze klas) terugzetten; geeft het aantal teams. */
  function laadInstellingen(type: SpelType, kid: string): number {
    const i = leesInstellingen(type, kid);
    neem(i.aantal, AANTAL_TEAMS, setAantal);
    neem(i.timer, TIMERS, setTimer);
    neem(i.snelheidsbonus, [true, false], setSnelheidsbonus);
    // Willekeurige volgorde staat altijd standaard aan (niet onthouden).
    neem(i.vrijeNaam, [true, false], setVrijeNaam);
    neem(i.dubbel, [true, false], setDubbel);
    if (type === 'quizbord') neem(i.opLaptops, [true, false], setOpLaptops);
    neem(i.zelfKiezen, [true, false], setZelfKiezen);
    neem(i.bomTijd as BomTijd | undefined, Object.keys(BOM_TIJDEN) as BomTijd[], setBomTijdKeuze);
    neem(i.aantalGrafieken, AANTAL_GRAFIEKEN, setAantalGrafieken);
    neem(i.stukjes, STUKJES, setStukjes);
    neem(i.harten, HARTEN, setHarten);
    neem(i.perBeurt, PER_BEURT, setPerBeurt);
    neem(i.klasTijd, KLAS_TIJDEN, setKlasTijd);
    neem(i.groep, [2, 3], setGroep);
    neem(i.rondeSec, RONDE_TIJDEN, setRondeSec);
    neem(i.teamGrootte, [0, 2, 3], setTeamGrootte);
    neem(i.vierGroep, [0, 2, 3], setVierGroep);
    neem(i.vierRondeSec, VIER_RONDE_TIJDEN, setVierRondeSec);
    const b = (i.basissen ?? []).filter((x): x is BasisId => (BASIS_IDS as readonly string[]).includes(x));
    if (b.length) setBasissen(b);
    const tids: string[] = TRANSFORMATIES.map((t) => t.id);
    if (i.transformaties) setTransformaties(i.transformaties.filter((x) => tids.includes(x)) as Transformatie[]);
    neem(i.hacken, [true, false], setHacken);
    neem(i.tekenSeconden, TEKENTIJDEN, setTekenSeconden);
    neem(i.territoriumModus as TerritoriumModus | undefined, ['strijd', 'samen'], setTerritoriumModus);
    neem(i.kleurplaat, ['', ...KLEURPLATEN.map((k) => k.id)], setKleurplaatKeuze);
    neem(i.escapeMinuten, ESCAPE_MINUTEN, setEscapeMinuten);
    neem(i.wachttijd, WACHTTIJDEN, setWachttijd);
    if (i.aantalSloten !== undefined) setAantalSloten(i.aantalSloten);
    neem(i.aantalLive, [0, ...LIVE_AANTALLEN], setAantalLive);
    neem(i.strafTijd, STRAFTIJDEN, setStrafTijd);
    return type === 'vieropeenrij' ? 2 : LIVE_SPELLEN.includes(type) ? 1 : AANTAL_TEAMS.includes(i.aantal ?? 0) ? i.aantal! : aantal;
  }

  function kiesSpel(type: SpelType) {
    setSpel(type);
    const n = klasId !== null ? laadInstellingen(type, klasId) : type === 'vieropeenrij' ? 2 : LIVE_SPELLEN.includes(type) ? 1 : aantal;
    verdeel(klas?.leerlingen, n, afwezig);
    if (type === 'live' && timer === null && leesInstellingen(type, klasId ?? '').timer === undefined) setTimer(30);
    setStap(klasGekozen ? (set || type === 'grafiekjacht' ? 4 : 3) : 2);
  }

  function kiesSets(ids: string[]) {
    const s = samenSpelen(ids.flatMap((id) => alleSets.filter((x) => x.id === id)));
    setGekozenSets(ids);
    setUit(leesVraagKeuze(s.id, klasId ?? ''));
    laadCluedo(s.cluedo ?? STANDAARD_THEMA);
    setThemaOpen(Boolean(s.cluedo));
  }

  function kiesSet(id: string) {
    kiesSets([id]);
    setStap(4);
  }

  /** Een set erbij nemen of weglaten (meerdere sets samen spelen). */
  function wisselSet(id: string) {
    const ids = gekozenSets.includes(id) ? gekozenSets.filter((x) => x !== id) : [...gekozenSets, id];
    if (ids.length) kiesSets(ids);
    else setGekozenSets([]);
  }

  function kiesKlas(id: string) {
    setKlasId(id);
    setAfwezig([]);
    const k = store.klassen.find((x) => x.id === id);
    verdeel(k?.leerlingen ?? [], spel ? laadInstellingen(spel, id) : aantalTeams, []);
    // Vragensets meteen gefilterd op het jaar en de uren van de klas.
    setJaar(k ? (klasJaar(k) ?? 0) : 0);
    // En op de uren van de klas (zonder uren: alle uren, zoals bij het jaar).
    setUren(k?.uren ?? 0);
    if (gekozenSet) setUit(leesVraagKeuze(gekozenSet, id));
    setStap(set || zonderSet ? 4 : 3);
  }

  // De vakken waarvoor er vragensets zijn (enkel dan een filter op vak).
  const vakkenInSets = (Object.keys(VAK_LABELS) as Vak[]).filter((v) => alleSets.some((s) => vakkenVan(s).includes(v)));
  // Een onthouden vak zonder vragensets (of maar één vak: dan geen knoppen) filtert niet.
  const vakFilter = vak && vakkenInSets.length > 1 && vakkenInSets.includes(vak) ? vak : '';
  const urenInSets = [...new Set(alleSets.flatMap((s) => urenVanSet(s)))].sort((a, b) => a - b);
  const urenFilter = urenInSets.length > 1 && urenInSets.includes(uren) ? uren : 0;
  // Vragensets: zoeken op titel, leerjaar of vak; recent gewijzigde eerst.
  const zoekterm = zoek.trim().toLowerCase();
  const sets = [...alleSets]
    // Sets zonder jaar passen bij elke klas.
    .filter((s) => !jaar || jarenVanSet(s).length === 0 || jarenVanSet(s).includes(jaar))
    .filter((s) => !vakFilter || vakkenVan(s).includes(vakFilter))
    // Sets zonder uren passen bij elk aantal uren (zoals sets zonder jaar).
    .filter((s) => !urenFilter || urenVanSet(s).length === 0 || urenVanSet(s).includes(urenFilter))
    .filter((s) => !zoekterm || `${s.titel} ${s.leerjaar} ${vakkenVan(s).map((v) => VAK_LABELS[v]).join(' ')} ${s.beschrijving}`.toLowerCase().includes(zoekterm))
    .sort((a, b) => b.gewijzigd.localeCompare(a.gewijzigd));

  const stappen: { nr: Stap; titel: string; kort?: string; waarde: string | null; kan: boolean }[] = [
    { nr: 1, titel: 'Spel', waarde: spelInfo ? `${spelInfo.icoon} ${spelInfo.naam}` : null, kan: true },
    { nr: 2, titel: 'Klas', waarde: klasGekozen ? (klas ? `${klas.naam} (${klas.leerlingen.length})` : 'Zonder klas') : null, kan: spel !== null },
    { nr: 3, titel: 'Vragenset', kort: 'Set', waarde: zonderSet ? 'niet nodig' : (set?.titel ?? null), kan: spel !== null && klasGekozen && !zonderSet },
    { nr: 4, titel: 'Instellingen en start', kort: 'Start', waarde: null, kan: spel !== null && (set !== null || zonderSet) && klasGekozen },
  ];

  const kanStarten = zonderSet
    ? klasGekozen && basissen.length > 0 && !bezig && !(!demo && !store.account.leerkracht)
    : (spel !== 'puzzel' || puzzelFoto !== null) && spel !== null && set !== null && klasGekozen && (vragen.length > 0 || (spel === 'cluedo' && metOpgaven(cluedoThema))) && (spel !== 'escape' || escapeVragen.length > 0) && !bezig && !((isLive || (kanOpLaptops && opLaptops)) && !demo && !store.account.leerkracht) && raadselFouten.length === 0 && cluedoFouten.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Spelen">
        <GeluidMenu />
      </PageHeader>

      {/* Stappen: wat al gekozen is, staat erbij; klik om het te wijzigen. */}
      <ol className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label="Stappen">
        {stappen.map((st) => (
          <li key={st.nr}>
            <button
              type="button"
              disabled={!st.kan}
              onClick={() => setStap(st.nr)}
              aria-current={stap === st.nr ? 'step' : undefined}
              className={`flex h-full w-full flex-col items-center gap-1 rounded-xl border-2 px-1 py-1.5 text-center transition disabled:opacity-40 sm:flex-row sm:gap-3 sm:px-3 sm:py-2 sm:text-left ${
                stap === st.nr ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${st.waarde ? 'bg-emerald-500 text-white' : stap === st.nr ? 'bg-[var(--accent)] text-white' : 'bg-slate-200 text-slate-600'}`}
              >
                {st.waarde ? '✓' : st.nr}
              </span>
              <span className="w-full min-w-0">
                <span className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                  <span className="sm:hidden">{st.kort ?? st.titel}</span>
                  <span className="hidden sm:inline">{st.titel}</span>
                </span>
                <span className="hidden truncate font-semibold sm:block">{st.waarde ?? (st.nr === 4 ? '' : 'kies…')}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      {stap === 1 && (
        <Section step={1} title="Welk spel?">
          {[
            { titel: 'Oefenen en herhalen', types: [...BORD_SPELLEN, ...LIVE_SPELLEN.filter((t) => !RAADSEL_SPELLEN.includes(t))] },
            { titel: 'Breinbrekers', types: RAADSEL_SPELLEN },
          ].map((groep) => (
            <div key={groep.titel} className="mb-5 last:mb-0">
              <h3 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">{groep.titel}</h3>
              <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
                {SPELLEN.filter((s) => groep.types.includes(s.type)).map((s) => (
                  <button
                    key={s.type}
                    type="button"
                    aria-label={s.naam}
                    onClick={() => kiesSpel(s.type)}
                    className={`rounded-xl border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${spel === s.type ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
                  >
                    <div className="flex items-center gap-2 sm:gap-3">
                      <span className="text-2xl sm:text-3xl">{s.icoon}</span>
                      <span className="leading-tight font-semibold sm:text-lg">{s.naam}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 sm:text-sm">{s.tekst}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </Section>
      )}

      {stap === 3 && (
        <Section step={3} title="Welke vragenset?">
          {set && gekozenSets.length > 1 && (
            <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-3">
              <span className="font-semibold text-[var(--accent-tekst)]">
                {set.titel} · {speelbareVragen(set).length} vragen
              </span>
              <Button variant="primary" className="ml-auto" onClick={() => setStap(4)}>
                Verder →
              </Button>
            </div>
          )}
          <input
            type="search"
            className={`${inputClass} mb-4 max-w-md`}
            placeholder="🔍 Zoek op titel, leerjaar of vak…"
            value={zoek}
            onChange={(e) => setZoek(e.target.value)}
            aria-label="Zoek een vragenset"
          />
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Leerjaar">
            {[0, 3, 4, 5, 6].map((j) => (
              <button
                key={j}
                type="button"
                aria-pressed={jaar === j}
                onClick={() => setJaar(j)}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${jaar === j ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
              >
                {j ? `${j}e jaar` : 'Alle jaren'}
              </button>
            ))}
          </div>
          {urenInSets.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Uren">
              {[0, ...urenInSets].map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={urenFilter === u}
                  onClick={() => setUren(u)}
                  className={`rounded-full border px-3 py-1 text-sm font-medium ${urenFilter === u ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
                >
                  {u ? `${u} u` : 'Alle uren'}
                </button>
              ))}
            </div>
          )}
          {vakkenInSets.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Vak">
              {(['', ...vakkenInSets] as (Vak | '')[]).map((v) => (
                <button
                  key={v || 'alle'}
                  type="button"
                  aria-pressed={vakFilter === v}
                  onClick={() => setVak(v)}
                  className={`rounded-full border px-3 py-1 text-sm font-medium ${vakFilter === v ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
                >
                  {v ? `${VAK_ICONEN[v]} ${VAK_LABELS[v]}` : 'Alle vakken'}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sets.map((s) => {
              const n = speelbareVragen(s).length;
              // Cluedo met opgaven per kaart heeft geen gewone vragen nodig.
              const opgaven = spel === 'cluedo' && s.cluedo && metOpgaven(s.cluedo) ? opgaveVragen(s.cluedo, trekOplossing(s.cluedo, () => 0), s.vragen).length : 0;
              const gekozen = gekozenSets.includes(s.id);
              const kiesbaar = n > 0 || opgaven > 0;
              return (
                <div key={s.id} className="relative">
                <button
                  type="button"
                  aria-label={`${s.titel}${s.leerjaar ? ` (${s.leerjaar})` : ''}`}
                  disabled={!kiesbaar}
                  onClick={() => (gekozenSets.length > 1 ? wisselSet(s.id) : kiesSet(s.id))}
                  className={`flex h-full w-full flex-col overflow-hidden rounded-xl border-2 text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-50 ${gekozen ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
                >
                  {s.cover ? (
                    <img src={s.cover} alt="" className="hidden aspect-[16/6] w-full object-cover sm:block" />
                  ) : (
                    <div className="hidden aspect-[16/6] w-full items-center justify-center bg-slate-100 text-4xl sm:flex" aria-hidden>
                      {VAK_ICONEN[s.vak] ?? '📚'}
                    </div>
                  )}
                  <div className="p-3 pr-20 sm:pr-3">
                    <div className="font-semibold">{s.titel}</div>
                    <div className="mt-1 text-sm text-slate-500">
                      {[s.leerjaar, vakkenVan(s).map((v) => VAK_LABELS[v]).join(', '), opgaven ? `${opgaven} opgaven` : `${n} vragen`].filter(Boolean).join(' · ')}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{vanWie.has(s.id) ? `👤 van ${vanWie.get(s.id)}` : s.statistiek?.gespeeld ? `al ${s.statistiek.gespeeld}× gespeeld` : 'nog niet gespeeld'}</div>
                  </div>
                </button>
                {kiesbaar && (
                  <label
                    className="absolute top-2 right-2 flex cursor-pointer items-center gap-1.5 rounded-lg bg-surface/90 px-2 py-1 text-xs font-medium shadow-sm"
                    title="Samen met andere vragensets spelen"
                  >
                    <input type="checkbox" className="h-4 w-4 cursor-pointer accent-[var(--accent)]" checked={gekozen} onChange={() => wisselSet(s.id)} aria-label={`${s.titel} samen spelen`} />
                    samen
                  </label>
                )}
                </div>
              );
            })}
            {alleSets.length === 0 ? (
              <Notice>
                Maak eerst een <a className="underline" href={href({ pagina: 'sets' })}>vragenset</a>.
              </Notice>
            ) : (
              sets.length === 0 && <p className="text-slate-500">{zoek ? `Geen vragenset gevonden voor “${zoek}”.` : 'Geen vragenset met deze filters.'}</p>
            )}
          </div>
        </Section>
      )}

      {stap === 2 && (
        <Section step={2} title="Welke klas?">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[...store.klassen]
              .sort((a, b) => (klasJaar(a) ?? 99) - (klasJaar(b) ?? 99) || a.naam.localeCompare(b.naam, 'nl', { numeric: true }))
              .map((k) => (
                <button
                  key={k.id}
                  type="button"
                  data-klas
                  aria-label={`Klas ${k.naam}`}
                  onClick={() => kiesKlas(k.id)}
                  className={`rounded-xl border-2 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${klasId === k.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
                >
                  <div className="text-2xl font-bold">{k.naam}</div>
                  <div className="text-sm text-slate-500">
                    {k.leerlingen.length} leerlingen{klasJaar(k) ? ` · ${klasJaar(k)}e jaar` : ''}{k.uren ? ` · ${k.uren} u` : ''}
                  </div>
                </button>
              ))}
          </div>
          <button
            type="button"
            aria-label="Zonder klas"
            onClick={() => kiesKlas('')}
            className={`mt-3 text-sm underline-offset-2 hover:underline ${klasId === '' ? 'font-semibold text-[var(--accent-tekst)]' : 'text-slate-500'}`}
          >
            of zonder klas spelen
          </button>
        </Section>
      )}

      {stap === 4 && spel && (set || zonderSet) && klasGekozen && (
        <>
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-4">
            <div className="min-w-0 flex-1 text-lg">
              <strong>
                {zonderSet
                  ? `${aantalGrafieken} grafieken`
                  : spel === 'cluedo' && cluedoThema.metVragen
                    ? `${nodigeVragen(cluedoThema)} opgaven`
                    : spel === 'cluedo' && metOpgaven(cluedoThema)
                      ? `${opgaveVragen(cluedoThema, trekOplossing(cluedoThema, () => 0), set!.vragen).length} opgaven`
                      : `${liveAantal || vragen.length} vragen`}
              </strong>
              {klas && <> · {klas.leerlingen.length - afwezig.length} aanwezig</>}
            </div>
            <div className="flex flex-col items-end gap-1">
              <Button variant="primary" className="px-8 py-3 text-base" disabled={!kanStarten} onClick={start}>
                {bezig ? 'Bezig…' : '▶ Start het spel'}
              </Button>
              {fout && <span className="text-sm text-red-600">{fout}</span>}
            </div>
          </div>

          <Section step={4} title={isLive || vierDuels ? 'Instellingen' : 'Instellingen en teams'}>
        <details className="mb-4 text-sm">
          <summary className="cursor-pointer text-slate-500 hover:text-slate-700">📖 Speluitleg</summary>
          <p className="mt-2 max-w-3xl text-slate-600">{SPELUITLEG[spel]}</p>
        </details>
        {spel === 'quizbord' && (
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Spelen op">
            {(
              [
                [false, '🖥️ Vooraan op het bord'],
                [true, '💻 Op de laptops'],
              ] as const
            ).map(([waarde, naam]) => (
              <button
                key={naam}
                type="button"
                aria-pressed={opLaptopsKeuze === waarde}
                onClick={() => setOpLaptops(waarde)}
                className={`rounded-xl border-2 px-4 py-2 font-semibold transition ${opLaptopsKeuze === waarde ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
              >
                {naam}
              </button>
            ))}
          </div>
        )}
        <div className="mb-4 flex flex-wrap items-end gap-4">
          {spel === 'vieropeenrij' && (
            <>
              <div className="w-64">
                <label className={labelClass} htmlFor="viergroep">
                  Teams
                </label>
                <select id="viergroep" className={inputClass} value={vierGroep} onChange={(e) => setVierGroep(Number(e.target.value))}>
                  <option value={0}>2 grote teams, 1 bord</option>
                  <option value={2}>groepjes van 2, borden tegelijk</option>
                  <option value={3}>groepjes van 3, borden tegelijk</option>
                </select>
              </div>
              {vierGroep > 0 && (
                <div className="w-44">
                  <label className={labelClass} htmlFor="vierronde">
                    Tijd per ronde
                  </label>
                  <select id="vierronde" className={inputClass} value={vierRondeSec} onChange={(e) => setVierRondeSec(Number(e.target.value))}>
                    {VIER_RONDE_TIJDEN.map((n) => (
                      <option key={n} value={n}>
                        {n / 60} minuten
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}
          {(spel === 'quizbord' || spel === 'bom') && (
            <div className="w-36">
              <label className={labelClass}>Aantal teams</label>
              <select
                className={inputClass}
                value={aantal}
                onChange={(e) => {
                  setAantal(Number(e.target.value));
                  verdeel(klas?.leerlingen, Number(e.target.value));
                }}
              >
                {AANTAL_TEAMS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}
          {eigenTempo ? (
            <>
              {kanInTeams && (
                <div className="w-40">
                  <label className={labelClass} htmlFor="teamgrootte">
                    Spelen
                  </label>
                  <select id="teamgrootte" className={inputClass} value={teamGrootte} onChange={(e) => setTeamGrootte(Number(e.target.value))}>
                    <option value={0}>alleen</option>
                    <option value={2}>👥 in teams van 2</option>
                    <option value={3}>👥 in teams van 3</option>
                  </select>
                </div>
              )}
              {spel === 'escape' && (
                <div className="w-40">
                  <label className={labelClass}>Aantal sloten</label>
                  <select className={inputClass} value={aantalSloten} onChange={(e) => setAantalSloten(Number(e.target.value))}>
                    <option value={0}>alle ({escapeVragen.length})</option>
                    {[3, 4, 5, 6, 8, 10, 12].filter((n) => n < escapeVragen.length).map((n) => (
                      <option key={n} value={n}>
                        {n} (willekeurig gekozen)
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="w-40">
                <label className={labelClass}>Totale tijd</label>
                <select className={inputClass} value={escapeMinuten ?? ''} onChange={(e) => setEscapeMinuten(e.target.value ? Number(e.target.value) : null)}>
                  {ESCAPE_MINUTEN.map((m) => (
                    <option key={m ?? 0} value={m ?? ''}>
                      {m ? `${m} minuten` : 'geen limiet'}
                    </option>
                  ))}
                </select>
              </div>
              {spel === 'puzzel' && (
                <div className="w-40">
                  <label className={labelClass} htmlFor="stukjes">
                    Aantal stukjes
                  </label>
                  <select id="stukjes" className={inputClass} value={stukjes} onChange={(e) => setStukjes(Number(e.target.value))}>
                    {STUKJES.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {spel === 'grafiekjacht' && (
                <div className="w-40">
                  <label className={labelClass} htmlFor="grafieken">
                    Aantal grafieken
                  </label>
                  <select id="grafieken" className={inputClass} value={aantalGrafieken} onChange={(e) => setAantalGrafieken(Number(e.target.value))}>
                    {AANTAL_GRAFIEKEN.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {spel === 'territorium' && (
                <div className="w-40">
                  <label className={labelClass} htmlFor="tekentijd">
                    Tekentijd per beurt
                  </label>
                  <select id="tekentijd" className={inputClass} value={tekenSeconden} onChange={(e) => setTekenSeconden(Number(e.target.value))}>
                    {TEKENTIJDEN.map((t) => (
                      <option key={t} value={t}>
                        {t} seconden
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {spel === 'escape' || spel === 'cluedo' ? (
                <div className="w-52">
                  <label className={labelClass} htmlFor="straftijd">
                    {spel === 'cluedo' ? 'Straftijd na foute beschuldiging' : 'Straftijd na foute code'}
                  </label>
                  <select id="straftijd" className={inputClass} value={strafTijd} onChange={(e) => setStrafTijd(Number(e.target.value))}>
                    {STRAFTIJDEN.map((w) => (
                      <option key={w} value={w}>
                        {w < 60 ? `${w} seconden` : `${w / 60} minu${w === 60 ? 'ut' : 'ten'}`}
                      </option>
                    ))}
                  </select>
                </div>
              ) : spel === 'grafiekjacht' || spel === 'kwadratentoren' ? null : (
                <div className="w-48">
                  <label className={labelClass}>{spel === 'whodunit' ? 'Straftijd na een fout' : 'Wachten na fout antwoord'}</label>
                  <select className={inputClass} value={wachttijd} onChange={(e) => setWachttijd(Number(e.target.value))}>
                    {WACHTTIJDEN.map((w) => (
                      <option key={w} value={w}>
                        {w ? `${w} seconden` : 'niet wachten'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          ) : spel === 'bom' ? (
            <>
              <div className="w-48">
                <label className={labelClass}>Tijd tot de bom ontploft</label>
                <select className={inputClass} value={bomTijdKeuze} onChange={(e) => setBomTijdKeuze(e.target.value as BomTijd)}>
                  {(Object.keys(BOM_TIJDEN) as BomTijd[]).map((t) => (
                    <option key={t} value={t}>
                      {BOM_TIJDEN[t].naam}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : spel === 'touwtrek' ? (
            <>
              <div className="w-36">
                <label className={labelClass} htmlFor="groep">
                  Groepjes van
                </label>
                <select id="groep" className={inputClass} value={groep} onChange={(e) => setGroep(Number(e.target.value))}>
                  {[2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n} leerlingen
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-44">
                <label className={labelClass} htmlFor="rondetijd">
                  Tijd per ronde
                </label>
                <select id="rondetijd" className={inputClass} value={rondeSec} onChange={(e) => setRondeSec(Number(e.target.value))}>
                  {RONDE_TIJDEN.map((n) => (
                    <option key={n} value={n}>
                      {n / 60} minuten
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : spel === 'challenger' ? (
            <>
              <div className="w-36">
                <label className={labelClass} htmlFor="harten">
                  Harten
                </label>
                <select id="harten" className={inputClass} value={harten} onChange={(e) => setHarten(Number(e.target.value))}>
                  {HARTEN.map((n) => (
                    <option key={n} value={n}>
                      {'❤️'.repeat(n)} {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-44">
                <label className={labelClass} htmlFor="perbeurt">
                  Vragen per beurt
                </label>
                <select id="perbeurt" className={inputClass} value={perBeurt} onChange={(e) => setPerBeurt(Number(e.target.value))}>
                  {PER_BEURT.map((n) => (
                    <option key={n} value={n}>
                      {n ? n : 'tot de harten op zijn'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-44">
                <label className={labelClass} htmlFor="klastijd">
                  Tijd voor de klas
                </label>
                <select id="klastijd" className={inputClass} value={klasTijd} onChange={(e) => setKlasTijd(Number(e.target.value))}>
                  {KLAS_TIJDEN.map((n) => (
                    <option key={n} value={n}>
                      {n} seconden
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : vierDuels ? null : (
            <>
            {spel === 'live' && (
              <div className="w-44">
                <label className={labelClass} htmlFor="aantallive">
                  Aantal vragen
                </label>
                <select id="aantallive" className={inputClass} value={aantalLive < vragen.length ? aantalLive : 0} onChange={(e) => setAantalLive(Number(e.target.value))}>
                  <option value={0}>alle ({vragen.length})</option>
                  {LIVE_AANTALLEN.filter((n) => n < vragen.length).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="w-44">
              <label className={labelClass}>Timer per vraag</label>
              <select className={inputClass} value={timer ?? ''} onChange={(e) => setTimer(e.target.value ? Number(e.target.value) : null)}>
                {TIMERS.map((t) => (
                  <option key={t ?? 0} value={t ?? ''}>
                    {t ? `${t} seconden` : 'geen timer'}
                  </option>
                ))}
              </select>
            </div>
            </>
          )}
          {klas && !isLive && !vierDuels && <Button onClick={() => verdeel()}>🔀 Opnieuw verdelen</Button>}
        </div>

        {isLive && (
          <div className="mb-4 space-y-2 text-sm">
            {spel === 'territorium' ? (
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
                      aria-pressed={territoriumModus === m}
                      onClick={() => setTerritoriumModus(m)}
                      className={`rounded-xl border-2 px-4 py-2 text-left transition ${territoriumModus === m ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
                    >
                      <div className="font-semibold">{naam}</div>
                    </button>
                  ))}
                </div>
                {territoriumModus === 'samen' && (
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Tekening">
                    {[{ id: '', naam: 'Willekeurig', icoon: '🎲' }, ...KLEURPLATEN].map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        aria-pressed={kleurplaatKeuze === k.id}
                        onClick={() => setKleurplaatKeuze(k.id)}
                        className={`rounded-full border px-3 py-1 text-sm font-medium transition ${kleurplaatKeuze === k.id ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
                      >
                        {k.icoon} {k.naam}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : spel === 'puzzel' ? (
              <div className="flex flex-wrap items-center gap-4">
                {puzzelFoto ? (
                  <img src={puzzelFoto} alt="Foto van de puzzel" className="h-28 rounded-lg object-cover shadow-sm" data-puzzelfoto />
                ) : (
                  <div className="flex h-28 w-40 items-center justify-center rounded-lg bg-slate-100 text-4xl" aria-hidden>
                    🧩
                  </div>
                )}
                <div className="space-y-2">
                  <label className="inline-block cursor-pointer rounded-lg border border-slate-300 bg-surface px-3 py-2 font-medium hover:bg-slate-50">
                    📷 {puzzelFoto ? 'Andere foto' : 'Foto kiezen'}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      aria-label="Foto voor de puzzel"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f || !set) return;
                        setFotoFout(null);
                        maakPuzzelFoto(f).then(
                          (foto) => store.setSets((all) => all.map((x) => (x.id === hoofdSet?.id ? { ...x, puzzelFoto: foto } : x))),
                          (err) => setFotoFout(err instanceof CoverFout ? err.message : 'Deze afbeelding kon niet gelezen worden.'),
                        );
                      }}
                    />
                  </label>
                  {fotoFout && <p className="text-red-600">{fotoFout}</p>}
                </div>
              </div>
            ) : spel === 'grafiekjacht' ? (
              <div className="space-y-3">
                <div>
                  <div className={labelClass}>Basisfuncties</div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Basisfuncties">
                    {BASIS_IDS.map((b) => (
                      <Chip key={b} aan={basissen.includes(b)} onClick={() => setBasissen((l) => (l.includes(b) ? l.filter((x) => x !== b) : [...l, b]))}>
                        {BASISFUNCTIES[b].naam}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <div className={labelClass}>Transformaties: y = a·f(b(x − c)) + d</div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Transformaties">
                    {TRANSFORMATIES.map((t) => (
                      <Chip key={t.id} aan={transformaties.includes(t.id)} onClick={() => setTransformaties((l) => (l.includes(t.id) ? l.filter((x) => x !== t.id) : [...l, t.id]))}>
                        {t.naam}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            ) : spel === 'cluedo' ? (
              <>
                <details className="rounded-xl border border-slate-200 p-3" open={themaOpen} onToggle={(e) => setThemaOpen(e.currentTarget.open)}>
                  <summary className="cursor-pointer font-semibold">
                    🔎 Verdachten, locaties en wapens voor dit spel: “{cluedoThema.titel}” ({cluedoThema.verdachten.length} + {cluedoThema.locaties.length} + {cluedoThema.wapens.length})
                  </summary>
                  <div className="mt-3">
                    <CluedoThemaEditor key={cluedoSleutel} thema={cluedoThema} vragen={set?.vragen ?? []} setTitel={set?.titel} onChange={setCluedoThema} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        disabled={!set || themaProblemen(cluedoThema).length > 0}
                        onClick={() => hoofdSet && store.setSets((all) => all.map((s) => (s.id === hoofdSet.id ? { ...s, cluedo: cluedoThema } : s)))}
                      >
                        💾 Bewaar als thema van deze vragenset
                      </Button>
                      {set?.cluedo && <Button onClick={() => laadCluedo(set.cluedo!)}>↺ Thema van de vragenset</Button>}
                      <Button onClick={() => laadCluedo(STANDAARD_THEMA)}>↺ Standaardthema</Button>
                    </div>
                      </div>
                </details>
              </>
            ) : spel === 'codekraker' ? (
              <>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={hacken} onChange={(e) => setHacken(e.target.checked)} />
                  Hacken toestaan
                </label>
              </>
            ) : spel === 'whodunit' ? (
              <>
                {raadselFouten.length > 0 && set && (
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
                )}
              </>
            ) : spel === 'kwadratentoren' ? (
              vragen.length < 30 ? (
                <Notice>
                  Maar {vragen.length} vragen: sterke leerlingen krijgen ze in een lange les een paar keer. Kies er gerust een tweede vragenset bij.
                </Notice>
              ) : null
            ) : spel === 'escape' || spel === 'challenger' || spel === 'touwtrek' ? null : (
              <>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={snelheidsbonus && timer !== null} disabled={timer === null} onChange={(e) => setSnelheidsbonus(e.target.checked)} />
                  Snelheidsbonus (enkel met timer)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={willekeurig} onChange={(e) => setWillekeurig(e.target.checked)} />
                  Vragen in willekeurige volgorde
                </label>
              </>
            )}
            {klas && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={vrijeNaam} onChange={(e) => setVrijeNaam(e.target.checked)} />
                Ook namen buiten de klaslijst toelaten
              </label>
            )}
            {supabaseIngesteld && !demo && !store.account.leerkracht && (
              <Notice tone="warn">
                Live spelen met echte laptops kan enkel als leerkracht.{' '}
                <a className="font-semibold underline" href={href({ pagina: 'aanmelden' })}>
                  Meld je aan
                </a>
                .
              </Notice>
            )}
          </div>
        )}


        {((kanOpLaptops && opLaptops) || spel === 'touwtrek' || inTeams) && (
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Teams">
            {(
              [
                [false, '🎲 Willekeurige teams'],
                [true, '🙋 Leerlingen kiezen zelf'],
              ] as const
            ).map(([waarde, naam]) => (
              <button
                key={naam}
                type="button"
                aria-pressed={zelfKiezen === waarde}
                onClick={() => setZelfKiezen(waarde)}
                className={`rounded-xl border-2 px-4 py-2 font-semibold transition ${zelfKiezen === waarde ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-slate-200 bg-surface hover:border-slate-300'}`}
              >
                {naam}
              </button>
            ))}
          </div>
        )}
        {kanOpLaptops && opLaptops && klas && (
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={vrijeNaam} onChange={(e) => setVrijeNaam(e.target.checked)} />
            Ook namen buiten de klaslijst toelaten
          </label>
        )}
        {kanOpLaptops && opLaptops && supabaseIngesteld && !demo && !store.account.leerkracht && (
          <div className="mb-3">
            <Notice tone="warn">
              Spelen op de laptops kan enkel als leerkracht.{' '}
              <a className="font-semibold underline" href={href({ pagina: 'aanmelden' })}>
                Meld je aan
              </a>
              .
            </Notice>
          </div>
        )}
        {spel === 'quizbord' && klas && !opLaptops && (
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={dubbel} onChange={(e) => setDubbel(e.target.checked)} />
            Dubbele punten als één leerling alleen antwoordt
          </label>
        )}
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(teams.length, 3)}, minmax(0, 1fr))` }} hidden={isLive && !klas}>
          {teams.map((t, ti) => (
            <div key={ti} className="rounded-xl border-2 p-3" style={{ borderColor: isLive ? 'var(--color-slate-200)' : t.kleur }}>
              {isLive ? (
                <div className="mb-2 px-1 font-semibold text-slate-600">Aanwezig ({t.leerlingen.length})</div>
              ) : (
                <input
                  className="mb-2 w-full rounded border-0 bg-transparent px-1 font-semibold outline-none focus:ring-2"
                  style={{ color: t.kleur }}
                  value={t.naam}
                  onChange={(e) => setTeams((ts) => ts.map((x, i) => (i === ti ? { ...x, naam: e.target.value } : x)))}
                  aria-label="Teamnaam"
                />
              )}
              <div className="flex flex-wrap gap-1">
                {t.leerlingen.map((l) => (
                  <span key={l.id} className="inline-flex items-center rounded-full bg-slate-100 text-sm">
                    <button
                      type="button"
                      onClick={() => verplaats(ti, l.id)}
                      title="Klik om naar het volgende team te verplaatsen"
                      className="rounded-l-full py-1 pr-1 pl-2.5 hover:bg-slate-200"
                    >
                      {kortNaam(l)}
                    </button>
                    <button
                      type="button"
                      onClick={() => markeerAfwezig(ti, l)}
                      title="Afwezig"
                      aria-label={`${l.naam} afwezig`}
                      className="rounded-r-full py-1 pr-2 pl-1 text-slate-400 hover:bg-red-100 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </span>
                ))}
                {t.leerlingen.length === 0 && <span className="text-sm text-slate-400">{klas ? 'leeg team' : 'geen namen'}</span>}
              </div>
            </div>
          ))}
        </div>
        {afwezig.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1 text-sm">
            <span className="mr-1 text-slate-500">Afwezig:</span>
            {afwezig.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => terugAanwezig(l)}
                title="Toch aanwezig"
                className="rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-slate-500 line-through hover:bg-slate-50"
              >
                {kortNaam(l)}
              </button>
            ))}
          </div>
        )}
          </Section>

          {set && !zonderSet && alleVragen.length > 1 && (
            <Section title="Vragen">
              <p className="mb-2 text-sm text-slate-500">
                {alleVragen.length < set.vragen.length && `${set.vragen.length - alleVragen.length} onvolledige vragen worden overgeslagen. `}
                {bronSets.length === 1 && (
                  <a className="text-[var(--accent-tekst)] underline" href={href({ pagina: 'set', id: set.id })}>
                    Vragenset bewerken
                  </a>
                )}
              </p>
              <VraagKeuze
                key={`${gekozenSet}:${klasId}`}
                vragen={alleVragen}
                uit={uit}
                onChange={(u) => {
                  setUit(u);
                  bewaarVraagKeuze(gekozenSet, klasId ?? '', u);
                }}
              />
            </Section>
          )}
        </>
      )}

    </div>
  );
}

function Chip({ aan, onClick, children }: { aan: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aan}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm font-medium transition ${aan ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'}`}
    >
      {children}
    </button>
  );
}
