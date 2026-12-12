import { describe, expect, it } from 'vitest';
import { getallenVoor, metGetallen, onbekendeLetters, reken, sjabloonTekst, vulIn, waardenVan, zaadVan } from '../src/lib/variabelen';
import { nieuweVraag } from '../src/lib/questions';
import type { Vraag } from '../src/lib/types';
import { automatischJuist, publiekeVraag } from '../src/live/logic';

describe('variabele vragen', () => {
  it('rekent uitdrukkingen uit: maalteken mag weg, machten, haakjes, functies', () => {
    const g = { a: 3, b: -2 };
    expect(reken('2*a', g)).toBe(6);
    expect(reken('2a', g)).toBe(6);
    expect(reken('a^2+1', g)).toBe(10);
    expect(reken('-b^2', g)).toBe(-4);
    expect(reken('3(a+b)', g)).toBe(3);
    expect(reken('ab', g)).toBe(-6);
    expect(reken('sqrt(a+6)', g)).toBe(3);
    expect(reken('a/2', g)).toBe(1.5);
    expect(reken('2,5*2', g)).toBe(5);
    expect(reken('a+z', g)).toBeNull();
    expect(reken('a+', g)).toBeNull();
    expect(reken('1/0', g)).toBeNull();
  });

  it('vult getallen in: met teken, decimale komma in tekst en formules, punt in code', () => {
    const g = { a: -3, b: 2.5 };
    expect(vulIn('Werk uit: $(x{{+a}})^2$', g)).toBe('Werk uit: $(x-3)^2$');
    expect(vulIn('$x{{+b}}$ en {{b}} en `print({{b}})`', g)).toBe('$x+2{,}5$ en 2,5 en `print(2.5)`');
    expect(vulIn('```\nx = {{a}}\n```', g)).toBe('```\nx = -3\n```');
    expect(vulIn('{{a+q}}', g)).toBe('?');
    expect(vulIn('zonder sjabloon', g)).toBe('zonder sjabloon');
  });

  it('dezelfde getallen voor hetzelfde zaad, binnen het bereik, en 0 overslaan als dat moet', () => {
    const vars = [
      { naam: 'a', van: -5, tot: 5, nietNul: true },
      { naam: 'b', van: 0, tot: 1, stap: 0.25 },
    ];
    expect(waardenVan(vars[0])).not.toContain(0);
    expect(waardenVan(vars[1])).toEqual([0, 0.25, 0.5, 0.75, 1]);
    const een = getallenVoor(vars, zaadVan('speler-1', 3));
    expect(getallenVoor(vars, zaadVan('speler-1', 3))).toEqual(een);
    // Veel leerlingen: niet allemaal dezelfde getallen.
    const verschillend = new Set(Array.from({ length: 30 }, (_, i) => getallenVoor(vars, zaadVan(`s${i}`, 0)).a));
    expect(verschillend.size).toBeGreaterThan(4);
    for (let i = 0; i < 50; i++) {
      const g = getallenVoor(vars, `z${i}`);
      expect(g.a).toBeGreaterThanOrEqual(-5);
      expect(g.a).toBeLessThanOrEqual(5);
      expect(g.a).not.toBe(0);
    }
  });

  it('een sjabloon leesbaar zonder getallen, en letters die geen variabele zijn', () => {
    expect(sjabloonTekst('Werk uit: $(x{{+a}})^2$ = $x^2 {{+2*a}}x$')).toBe('Werk uit: $(x+a)^2$ = $x^2 +2ax$');
    expect(sjabloonTekst('{{a*b}} stuks')).toBe('a·b stuks');
    expect(onbekendeLetters('{{2a}} + {{b}} + {{sqrt(a)}}', ['a'])).toEqual(['b']);
  });

  it('de vraag met getallen: tekst, antwoord, opties en grafiek; zelfde getallen bij het nakijken', () => {
    const v: Vraag = {
      ...nieuweVraag(),
      type: 'open',
      tekst: 'Werk uit: $(x{{+a}})^2$',
      antwoord: 'x^2{{+2a}}x{{+a^2}}',
      variabelen: [{ naam: 'a', van: 2, tot: 9 }],
      figuur: { grafiek: { functies: ['(x{{+a}})^2'] } },
    };
    const zaad = zaadVan('speler-7', 0);
    const c = metGetallen(v, zaad);
    const a = getallenVoor(v.variabelen!, zaad).a;
    expect(c.tekst).toBe(`Werk uit: $(x+${a})^2$`);
    expect(c.antwoord).toBe(`x^2+${2 * a}x+${a * a}`);
    expect(c.figuur?.grafiek?.functies).toEqual([`(x+${a})^2`]);
    expect(c.variabelen).toBeUndefined();
    // De laptop krijgt het sjabloon met de variabelen (zonder antwoord) en vult zelf in: dezelfde vraag.
    const pv = publiekeVraag(v);
    expect(pv.variabelen).toEqual(v.variabelen);
    expect(metGetallen(pv, zaad).tekst).toBe(c.tekst);
    expect(automatischJuist(c, `x^2+${2 * a}x+${a * a}`)).toBe(true);
    // Zonder variabelen verandert er niets.
    const gewoon = { ...v, variabelen: undefined };
    expect(metGetallen(gewoon, zaad)).toBe(gewoon);
  });
});

describe('variabele vragen: gewoon dollarteken', () => {
  it('\\$ begint geen formule', () => {
    expect(vulIn('Kost \\$ {{a/2}} en $x={{a/2}}$', { a: 5 })).toBe('Kost \\$ 2,5 en $x=2{,}5$');
  });
});
