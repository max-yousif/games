# Wensen

Zet hier ideeën voor nieuwe spellen of verbeteringen. De wekelijkse agent neemt de bovenste open
wens eerst; staat er niets, dan kiest hij zelf een verbetering of een nieuw spel.

## Open

## Gedaan

- Grondige controle: pauze en klok, nakijken (korte breuken, eenheden, haakjes, lijsten), twee
  tabbladen tegelijk, afmelden zonder verbinding, winnaar bij de resultaten, CSV uit Excel.
- Herhalingsset: bij Resultaten → Statistieken met één klik een nieuwe vragenset van de moeilijkste
  vragen (minder dan 70 % juist, hoogstens 20, enkel uit de eigen sets).
- Pauze: de klok staat stil in alle live spellen (ook de bom, touwtrekken en vier op een rij);
  na de pauze gaat de tijd verder waar ze stond.
- Afstandsbediening op de gsm (zelfde account): starten, volgende vraag, antwoorden goedkeuren,
  gouden minuut, straffen; pauze voor alle live spellen (schema 7).
- Opnieuw spelen vanaf de startpagina (spel, klas en sets al gekozen), laatst gespeelde spellen
  bovenaan stap 1, app-manifest (als app op het beginscherm van de gsm).
- Nieuw vraagtype 🐍 Python-opdracht (functie met zichtbare en verborgen tests) en nieuw spel
  Codewedstrijd: de laptop van de leerkracht test elke inzending met Python in de browser (Pyodide).
- Nieuw spel Last man standing (live quiz met levens; uitgeschakeld mag nog oefenen).
- Opruimen: linter (oxlint) in de controles, spellenregister (`src/lib/spellen.ts`), gedeelde
  nakijklus voor de bordschermen (`src/live/useNakijken.ts`).
- Variabele vragen: {{a}}, {{2a+1}} … met eigen getallen per leerling (in eigen tempo) of per klas.
- Afbeelding of grafiek bij een vraag (in alle spellen).
- Betrouwbaar publiceren, beveiliging (teamkanaal, meldingen, limieten) en minder dataverkeer.
- Onderhoud: Spelen-pagina per spel opgesplitst (`src/pages/spelen/`), wachtruimte en live quiz
  apart van `LiveHost.tsx`; zelfde gedrag.
- Kleurenblind: vier op een rij met teamsymbolen in de schijven en bij de teamnamen; Territorium met
  subtiele patronen per kleur. (Geen schermlezers: die worden in de klas niet gebruikt.)
- Nieuw spel Touwtrekken (duels in teams van 2 of 3, iedereen tegen iedereen).
- Challenger: bonusvraag tijdens het wachten, meer geluid en de bus; Bom op de laptops: eerste antwoord telt, overslaan met straftijd.
- Vragensets samen spelen: bij Spelen meerdere vragensets kiezen voor één spel.
- Quizbord, vier op een rij en bom ook op de laptops (teams, meerderheid beslist).
- Eigen bevestigingsvenster i.p.v. `confirm()`.
- Overzichtelijker: overbodige uitleg weg, speluitleg uitklapbaar in stap 4, lettertype Nunito.
- Nieuw spel Challenger (één tegen de klas, GET OUT, Comeback Zone, hulplijnen, inzet).
- Belastingstest voor alle live spellen met "onnozele" leerlingen (spammen, onzin typen, herladen,
  offline, tweede tabblad, verlaten): `npm run test:belasting` (lokaal) en de workflow
  *Belastingstest* (echte database, leerkracht als Gast). Alle spellen geslaagd, ook
  Codekraker 60 min, escape room en detectivezaak 50 min met 20 leerlingen. Dataverkeer per drukke
  les (25 leerlingen, 50 min): Codekraker ~290 MB, Territorium ~470 MB, de rest 90–125 MB.
- Nieuw spel Puzzel (foto bij de vragenset, stukjes verdienen en leggen). Het bord toont per
  leerling de verdiende stukjes en wie klaar is (niet hoeveel er al gelegd zijn).
- Nieuw spel Grafiekjacht (transformaties van functies). Mogelijke uitbreiding: per leerling
  andere grafieken.
- Voorstellen uitproberen vóór goedkeuring: tests op `agent/voorstel` en een testversie op
  `/games/voorstel/`.
- Laptop van de leerkracht wakker houden tijdens live spellen, waarschuwen bij sluiten of
  pauzeren; leerlingen zien een melding als het nakijken stilvalt.
- Supabase wakker houden (workflow *Supabase wakker houden*, elke 3 dagen).
- Geen merknamen: Codekraker en Detectivezaak.
- README bijgewerkt, PLAN.md geschrapt.
- Mintekens (−, –, ⁻) gelden als gewone min bij het nakijken.
- Instellingen onthouden per spel en klas op de Spelen-pagina (anders de laatste van dat spel).
- Grafiekjacht: bij de sinus telkens één transformatie meer.
