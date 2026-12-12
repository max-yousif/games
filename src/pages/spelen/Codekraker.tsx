import { TotaleTijd, Wachttijd, type InstellingenProps, type SpelDef } from './gedeeld';

export const CODEKRAKER: SpelDef = {
  type: 'codekraker',
  icoon: '🔐',
  naam: 'Codekraker',
  tekst: 'Munten verdienen en elkaars wachtwoord hacken.',
  uitleg:
    'Elke leerling kiest een geheim wachtwoord en beantwoordt vragen in eigen tempo (de vragen komen steeds opnieuw). Na een juist antwoord kiest de leerling een kistje: munten (1.000 tot 25.000), een vermenigvuldiger, een firewall, pech of een kans om te hacken (iemand uit de top 3). Wie het wachtwoord raadt, steelt een deel van diens munten. De meeste munten op het einde wint. Volledig scherm; wie langer dan 5 s het spel verlaat, hoort een alarm en verliest munten (10 %, daarna telkens meer) aan de 3 laatsten, als jij dat op het bord bevestigt.',
  Keuzes: (p: InstellingenProps) => (
    <>
      <TotaleTijd {...p} />
      <Wachttijd {...p} />
    </>
  ),
  Extra: ({ k, zet }: InstellingenProps) => (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={k.hacken} onChange={(e) => zet('hacken', e.target.checked)} />
      Hacken toestaan
    </label>
  ),
};
