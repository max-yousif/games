import { describe, expect, it } from 'vitest';
import { csvTekst } from '../src/lib/importFile';
import { winnaarVan } from '../src/lib/winnaar';
import type { Sessie } from '../src/lib/types';
import { sessie, vraag } from './helpers';

const beurt = (team: number, juist: boolean) => ({ vraagId: 'v', team, leerlingId: null, juist, punten: juist ? 1 : 0, tijd: '' });

describe('winnaar bij de resultaten', () => {
  it('meeste punten; niemand bij gelijkspel', () => {
    const s = sessie([vraag('v')]);
    expect(winnaarVan(s)).toBeNull();
    s.beurten = [beurt(1, true)];
    expect(winnaarVan(s)).toBe('Team Rood');
  });

  it('bom: minste ontploffingen', () => {
    const s = sessie([vraag('v')], 'bom');
    s.beurten = [beurt(0, true), beurt(0, true)];
    s.bom = { ...s.bom!, ontploffingen: [2, 0] };
    expect(winnaarVan(s)).toBe('Team Rood');
  });

  it('vier op een rij: wie vier op een rij heeft, niet wie meer juist had', () => {
    const s = sessie([vraag('v')], 'vieropeenrij');
    s.beurten = [beurt(0, true)];
    s.zetten = [0, 1, 2, 3].map((kolom) => ({ team: 1, kolom })) as Sessie['zetten'];
    expect(winnaarVan(s)).toBe('Team Rood');
  });

  it('live spellen: de eigen rangschikking', () => {
    const s = sessie([vraag('v')]);
    s.live = { eindstand: [{ naam: 'Anna', punten: 5, juist: 1 }, { naam: 'Bert', punten: 3, juist: 9 }] } as unknown as Sessie['live'];
    expect(winnaarVan(s)).toBe('Anna');
    s.live!.eindstand![1] = { naam: 'Bert', punten: 5, juist: 1 };
    expect(winnaarVan(s)).toBeNull();
  });
});

it('CSV uit Excel (Windows-1252) en UTF-8 geven allebei leesbare namen', () => {
  expect(csvTekst(new Uint8Array([0x5a, 0x6f, 0xeb]).buffer)).toBe('Zoë');
  expect(csvTekst(new TextEncoder().encode('Zoë').buffer as ArrayBuffer)).toBe('Zoë');
});
