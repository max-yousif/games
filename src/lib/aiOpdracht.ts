/** Opdracht voor een AI-chatbot die een Excel-bestand met vragen maakt (in het formaat van het sjabloon). */

export const AI_AANTALLEN = [10, 15, 20, 25, 30, 40];

export interface AiKeuze {
  thema: string;
  aantal: number;
  vak: string;
  jaar: number;
  bijlagen: boolean;
}

export function aiOpdracht({ thema, aantal, vak, jaar, bijlagen }: AiKeuze): string {
  return `Maak ${aantal} vragen over "${thema}" voor ${vak}, ${jaar}e jaar secundair onderwijs (Vlaanderen).${bijlagen ? '\nBaseer je op de bijlagen.' : ''}

Geef het resultaat als Excel-bestand (.xlsx) met deze kolommen, in deze volgorde:
Type | Categorie | Punten | Vraag | Antwoord | Ook juist | Fout antwoord 1 | Fout antwoord 2 | Fout antwoord 3 | Tolerantie | Uitleg

- Type: meerkeuze, open, waar/onwaar of getal.
- Wiskunde in LaTeX tussen $...$, code tussen \`...\`.
- Meerkeuze: het juiste antwoord in Antwoord, drie foute in Fout antwoord 1–3.
- Punten: 100, 200, 300 of 400 volgens moeilijkheid.`;
}
