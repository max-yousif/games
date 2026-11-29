import { describe, expect, it } from 'vitest';
import { aiOpdracht } from '../src/lib/aiOpdracht';
import { herkenKolommen, rijenNaarVragen } from '../src/lib/importFile';
import { automatischJuist } from '../src/live/logic';

/** Rijen zoals een AI-chatbot het sjabloon invult (elk vraagtype uit de opdracht). */
const KOP = ['Type', 'Categorie', 'Punten', 'Vraag', 'Antwoord', 'Ook juist', 'Fout antwoord 1', 'Fout antwoord 2', 'Fout antwoord 3', 'Tolerantie', 'Uitleg'];
const RIJEN = [
  KOP,
  ['meerkeuze', 'Lussen', '200', 'Wat print deze code?\n`for i in range(3):\n    print(i, end="")`', '012', '', '123', '0123', '01', '', 'range(3) loopt van 0 tot en met 2.'],
  ['waar/onwaar', 'Built-ins', '100', '`len` is een built-in functie.', 'waar', '', '', '', '', '', ''],
  ['getal', 'Ruimtemeetkunde', '300', 'Inhoud van een kubus met ribbe $2{,}5$ cm (in cm³)?', '15,625', '', '', '', '', '0,01', ''],
  ['invullen', 'Lussen', '100', 'Vul aan: `for i in [[range]](3):`', '', '', '', '', '', '', ''],
  ['ordenen', 'Algoritmen', '200', 'Zet de stappen van lineair zoeken in de juiste volgorde.', 'begin bij het eerste element|vergelijk met de gezochte waarde|ga naar het volgende element', '', '', '', '', '', ''],
  ['koppelen', 'Built-ins', '200', 'Koppel elke functie aan wat ze teruggeeft.', 'len([1,2]) -> 2|max([1,5]) -> 5|min([3,4]) -> 3', '', '', '', '', '', ''],
];

describe('AI-opdracht en sjabloon', () => {
  it('vult vak, richting, jaar, onderwerp, aantal en doel in', () => {
    const o = aiOpdracht({ vak: 'Wiskunde', richting: '6-uurs', jaar: 6, onderwerp: 'Ruimtemeetkunde', aantal: 40, doel: '', bijlagen: false });
    expect(o).toContain('**Vak / niveau / klas:** Wiskunde, 6de jaar 6-uurs');
    expect(o).toContain('**Onderwerp(en):** Ruimtemeetkunde\n');
    expect(o).toContain('**Aantal vragen:** 40');
    expect(o).toContain('**Doel:** herhalingsles');
    expect(o).not.toContain('bijgevoegde bestanden');
    // Het sjabloon staat in de opdracht zelf: geen bijlage nodig.
    expect(o).not.toContain('bijgevoegde sjabloon');
    expect(o).toContain('Type | Categorie | Punten | Vraag | Antwoord | Ook juist | Fout antwoord 1 | Fout antwoord 2 | Fout antwoord 3 | Tolerantie | Uitleg');
    expect(o).toContain('$\\frac{1}{9}$');
    expect(o).toContain('`for i in [[range]](3):`');
    expect(aiOpdracht({ vak: 'Wiskunde', richting: '', jaar: 3, onderwerp: 'Machten', aantal: 20, doel: 'x', bijlagen: true })).toContain('baseer de vragen op de bijgevoegde bestanden');
  });

  it('een ingevuld sjabloon wordt volledig ingelezen, elk type juist nagekeken', () => {
    const k = herkenKolommen(RIJEN);
    expect(k.metTitels).toBe(true);
    const items = rijenNaarVragen(RIJEN, k.kolommen, k.metTitels);
    expect(items.every((i) => i.vraag && !i.fout)).toBe(true);
    const v = items.map((i) => i.vraag!);
    expect(v.map((x) => x.type)).toEqual(['meerkeuze', 'waaronwaar', 'getal', 'invullen', 'ordenen', 'koppelen']);
    expect(v.map((x) => x.punten)).toEqual([200, 100, 300, 100, 200, 200]);
    // Meerregelige code blijft behouden.
    expect(v[0].tekst).toContain('\n    print(i, end="")');
    expect(automatischJuist(v[0], String(v[0].juisteOptie))).toBe(true);
    expect(v[1].juisteOptie).toBe(0); // waar
    expect(automatischJuist(v[2], '15,62')).toBe(true);
    expect(automatischJuist(v[2], '15,5')).toBe(false);
    expect(automatischJuist(v[3], JSON.stringify(['range']))).toBe(true);
  });
});
