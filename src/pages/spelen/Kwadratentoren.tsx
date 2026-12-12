import { Notice } from '../../components/ui';
import { TotaleTijd, type InstellingenProps, type SpelDef } from './gedeeld';

export const KWADRATENTOREN: SpelDef = {
  type: 'kwadratentoren',
  icoon: '🟧',
  naam: 'Kwadratentoren',
  tekst: 'Klim met je blokpoppetje, koop kleren.',
  uitleg:
    'Elke leerling klimt met een eigen blokpoppetje in een toren, in eigen tempo. Juist = één platform hoger en een wortel. Fout = twee platformen terug (je ziet het juiste antwoord), maar nooit onder je laatste checkpoint; elke 2de fout kost ook een wortel. De eerste 10 vragen zijn de gemakkelijkste (de laagste punten). Het spel draait in volledig scherm; wie langer dan 5 seconden naar een ander tabblad of programma gaat, hoort een alarm en zakt 5 platformen als jij dat op het bord bevestigt. De checkpoints liggen op de kwadraten 1, 4, 9, 16 …; wie er voor het eerst komt, krijgt k wortels bij k². Vanaf 5 juist op rij: een wortel extra per juist antwoord. Na 15 en 30 minuten, in de laatste minuut (met een totale tijd) of met de knop op het bord een gouden minuut met dubbele wortels. Met de wortels kopen leerlingen kleren, kapsels, dansjes en checkpoint-geluiden; bij elk checkpoint komt er meer in de winkel. Wie het hoogst staat, wint; bij gelijkstand wie minder fouten maakte. In de score bij de resultaten kost elke 2 foute antwoorden 1 punt (tegen gokken).',
  Keuzes: TotaleTijd,
  Extra: ({ ctx }: InstellingenProps) =>
    ctx.vragen.length < 30 ? <Notice>Maar {ctx.vragen.length} vragen: sterke leerlingen krijgen ze in een lange les een paar keer. Kies er gerust een tweede vragenset bij.</Notice> : null,
};
