import { describe, expect, it } from 'vitest';
import type { SpelType } from '../src/lib/types';
import { BORD_SPELLEN, RAADSEL_SPELLEN, SPELLEN, spelDef } from '../src/pages/spelen';
import { BEGIN_KEUZES, LIVE_SPELLEN, metOnthouden, teamsVoor } from '../src/pages/spelen/keuzes';

const ALLE: SpelType[] = ['quizbord', 'vieropeenrij', 'bom', 'live', 'overblijver', 'escape', 'whodunit', 'codekraker', 'cluedo', 'territorium', 'grafiekjacht', 'puzzel', 'challenger', 'touwtrek', 'kwadratentoren', 'codewedstrijd'];

describe('spellen op de Spelen-pagina', () => {
  it('elk spel staat er precies één keer, met naam, tekst en uitleg', () => {
    expect(SPELLEN.map((s) => s.type).sort()).toEqual([...ALLE].sort());
    for (const s of SPELLEN) {
      expect(s.naam && s.tekst && s.uitleg && s.icoon).toBeTruthy();
      expect(spelDef(s.type)).toBe(s);
    }
  });

  it('elk spel zit in een groep van stap 1', () => {
    const getoond = new Set([...BORD_SPELLEN, ...LIVE_SPELLEN, ...RAADSEL_SPELLEN]);
    for (const t of ALLE) expect(getoond.has(t)).toBe(true);
  });
});

describe('onthouden instellingen', () => {
  it('neemt enkel geldige waarden over', () => {
    const k = metOnthouden(BEGIN_KEUZES, 'escape', { escapeMinuten: 45, strafTijd: 999, wachttijd: 30, aantalSloten: 5 });
    expect(k.escapeMinuten).toBe(45);
    expect(k.strafTijd).toBe(BEGIN_KEUZES.strafTijd);
    expect(k.wachttijd).toBe(30);
    expect(k.aantalSloten).toBe(5);
    expect(BEGIN_KEUZES.escapeMinuten).toBe(20); // het origineel blijft ongewijzigd
  });

  it('geen limiet (null) en willekeurige volgorde', () => {
    const k = metOnthouden({ ...BEGIN_KEUZES, willekeurig: true }, 'live', { timer: null, willekeurig: false });
    expect(k.timer).toBeNull();
    // Willekeurige volgorde wordt niet onthouden.
    expect(k.willekeurig).toBe(true);
  });

  it('op de laptops enkel onthouden bij het quizbord', () => {
    expect(metOnthouden(BEGIN_KEUZES, 'quizbord', { opLaptops: true }).opLaptops).toBe(true);
    expect(metOnthouden(BEGIN_KEUZES, 'bom', { opLaptops: true }).opLaptops).toBe(false);
  });

  it('Graph Sniper: onbekende basisfuncties en transformaties vallen weg', () => {
    const k = metOnthouden(BEGIN_KEUZES, 'grafiekjacht', { basissen: ['sin', 'onzin'], transformaties: ['spiegelen', 'onzin'] });
    expect(k.basissen).toEqual(['sin']);
    expect(k.transformaties).toEqual(['spiegelen']);
    expect(metOnthouden(BEGIN_KEUZES, 'grafiekjacht', { basissen: ['onzin'] }).basissen).toEqual(BEGIN_KEUZES.basissen);
  });

  it('aantal teams per spel', () => {
    expect(teamsVoor('vieropeenrij', 5)).toBe(2);
    expect(teamsVoor('live', 5)).toBe(1);
    expect(teamsVoor('touwtrek', 5)).toBe(1);
    expect(teamsVoor('quizbord', 4)).toBe(4);
    expect(teamsVoor('bom', 3)).toBe(3);
  });
});
