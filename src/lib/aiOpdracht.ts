/** Opdracht voor een AI-chatbot die een Excel-bestand met vragen maakt (in het formaat van het sjabloon). */

export const AI_AANTALLEN = [10, 15, 20, 25, 30, 40, 50, 60];

export interface AiKeuze {
  /** Vak, bv. Wiskunde of Informaticawetenschappen. */
  vak: string;
  /** Richting of uren, bv. 6-uurs wiskunde (mag leeg). */
  richting: string;
  jaar: number;
  onderwerp: string;
  aantal: number;
  doel: string;
  /** Cursus, PowerPoint of nota's als bijlage. */
  bijlagen: boolean;
}

export function aiOpdracht({ vak, richting, jaar, onderwerp, aantal, doel, bijlagen }: AiKeuze): string {
  const klas = `${vak}, ${jaar}de jaar${richting ? ` ${richting}` : ''}`;
  const bronnen = bijlagen
    ? `**Bronnen:** baseer de vragen op de bijgevoegde bestanden (cursus, PowerPoint, nota's).
Verzin geen leerstof die er niet in staat.`
    : `**Bronnen:** blijf bij de leerstof van dit vak en jaar in het Vlaamse secundair onderwijs.
Verzin geen leerstof die er niet bij hoort.`;
  return `Je maakt een vragenset voor mijn spelletjessite: een quizspel voor mijn leerlingen.
Het is een SPEL als herhaling, geen toets. Gebruik exact het bijgevoegde sjabloon.

**Vak / niveau / klas:** ${klas}
**Onderwerp(en):** ${onderwerp}${bijlagen ? ' (baseer je op de bijgevoegde cursus/PowerPoint(s))' : ''}
**Aantal vragen:** ${aantal}
**Doel:** ${doel || 'herhalingsles'}

${bronnen} Als je code of berekeningen gebruikt:
reken ELKE uitkomst eerst na (voer de code echt uit / bereken het echt) voor je ze
als antwoord zet, inclusief randgevallen.

**Elke vraag staat volledig op zichzelf:**
- Verwijs NOOIT naar een andere vraag ("dezelfde functie als hierboven", "de vorige
  oefening", "zoals in vraag 3", ...). De volgorde ligt nooit vast en vragen worden
  los van elkaar getoond.
- Herhaal alles wat een vraag nodig heeft IN die vraag zelf (bv. de volledige functie
  of de lijst waarover de vraag gaat), ook al staat ze ook al in een andere vraag.

**Moeilijkheid — belangrijk:**
- Maximaal 8 opwarmers (instapvragen, 100 punten).
- De meeste vragen op een goed niveau voor een leerling die mee is in de les.
- Maximaal 8 moeilijkere vragen zijn toegestaan, MAAR elke vraag moet voor een goede
  student (iemand die gewoon de lessen volgt) in hoogstens ~35 seconden op te lossen
  zijn. Geen grote oefeningen die minuten duren — het blijft een spel, geen toets.
- Geen opdrachten waarbij ze zelf een volledige functie of algoritme moeten schrijven.
  Trace- en voorspel-vragen (korte code tonen, uitkomst voorspellen) mogen wel.
- Toon de moeilijkheid via de kolom Punten: 100 (instap), 200 (goed niveau),
  300 (uitdagender maar nog steeds < 35 s).

**Inhoud en variatie:**
- Groepeer per thema via de kolom Categorie (één herkenbaar thema per vraag).
- Theorievragen mogen (bv. "Wat is een built-in?", "Geef een voor- en nadeel van ...",
  een definitie herkennen).
- Wissel de vraagtypes af (zie sjabloon): vooral meerkeuze, met daarnaast waar/onwaar,
  getal, invullen, ordenen en koppelen. Vermijd 'open' vragen tenzij ik erom vraag.
- Bij meerkeuze: maak de foute antwoorden sterke, plausibele denkfouten (een echte
  rekenfout, een verwarde regel), niet zomaar willekeurige getallen.
- Houd vraagteksten kort en ondubbelzinnig. Geen strikvragen, wel slimme instinkers
  die een typische misvatting testen.

**Taal en notatie:**
- Nederlands (Vlaanderen), correcte vaktermen.
- Wiskunde in LaTeX tussen $...$ ; code tussen \`backticks\` (meerregelige code mag met
  echte regeleinden in de cel).
- Getal-antwoorden met een komma als decimaalteken (bv. 6,5) en een Tolerantie
  (bv. 0 of 0,01).

**Sjabloon (kolommen, één rij per vraag):**
Type · Categorie · Punten · Vraag · Antwoord · Ook juist · Fout antwoord 1 ·
Fout antwoord 2 · Fout antwoord 3 · Tolerantie · Uitleg
- meerkeuze: juist antwoord in Antwoord, afleiders in Fout antwoord 1/2/3.
- waar/onwaar: Antwoord = waar of onwaar.
- getal: Antwoord = getal (komma-decimaal), Tolerantie = toegelaten afwijking.
- invullen: zet het weg te laten stuk tussen dubbele haken IN de vraag, bv.
  \`for i in [[range]](3):\` (het woord tussen [[ ]] is het antwoord).
- ordenen: Antwoord = de regels in de juiste volgorde, gescheiden door |.
- koppelen: Antwoord = paren links -> rechts, gescheiden door |.
- open: vrij antwoord; meerdere juiste antwoorden met " | " in Antwoord.

**Output:** vul het bijgevoegde sjabloon in (één rij per vraag) en lever het als .xlsx
terug, klaar om te importeren. Geef daarna kort mee: aantal vragen, verdeling over de
types en over de punten, en meld als je ergens een fout of onduidelijkheid in de
${bijlagen ? 'brondia\'s' : 'leerstof'} vond.`;
}
