import { TotaleTijd, type SpelBron } from './gedeeld';

export const CODEWEDSTRIJD: SpelBron = {
  type: 'codewedstrijd',
  tekst: 'Schrijf Python-functies; wie lost het meeste op?',
  uitleg:
    'Elke leerling schrijft op de eigen laptop Python-functies voor de opdrachten (vraagtype 🐍 Python-opdracht), in eigen tempo en volgorde. Bij elke inzending test jouw laptop de functie met de tests van de opdracht; de leerling ziet welke zichtbare tests slaagden en hoeveel verborgen tests. Een opdracht is opgelost als alle tests slagen; opnieuw proberen mag altijd. Wie de meeste opdrachten oplost, wint; bij gelijkstand wie het eerst zo ver was. Het spel draait in volledig scherm; wie langer dan 5 seconden naar een ander tabblad of programma gaat, moet 30 seconden wachten en verschijnt op het bord.',
  Keuzes: TotaleTijd,
};
