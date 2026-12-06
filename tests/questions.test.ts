import { describe, expect, it } from 'vitest';
import { VOORBEELDSETS } from '../src/content/voorbeelden';
import { rowsToQuestions, parseCsv, QuestionImportError } from '../src/lib/importFile';
import { bordIndeling, bordNiveaus, dupliceerSet, gebalanceerd, trekVak, juistAntwoord, nieuweSet, samenSpelen, speelbareVragen, vraagProblemen, voegSamen } from '../src/lib/questions';
import { setIds, telGespeeld } from '../src/lib/session';
import type { Vraag, Vragenset } from '../src/lib/types';
import { sessie, vraag } from './helpers';

describe('bordIndeling', () => {
  it('groepeert per categorie in volgorde van voorkomen en sorteert op punten', () => {
    const k = bordIndeling([vraag('1', 'B', 200), vraag('2', 'A', 100), vraag('3', 'B', 100), vraag('4', '', 100)]);
    expect(k.map((x) => x.categorie)).toEqual(['B', 'A', 'Varia']);
    expect(k[0].vragen.map((v) => v.id)).toEqual(['3', '1']);
  });
});

describe('speelbareVragen', () => {
  it('laat onvolledige vragen en lege opties weg', () => {
    const mk = { ...vraag('2'), type: 'meerkeuze' as const, opties: ['ja', '', 'nee', ''], juisteOptie: 2 };
    const set = { ...VOORBEELDSETS[0], vragen: [vraag('1'), { ...vraag('x'), tekst: '' }, mk] };
    const v = speelbareVragen(set);
    expect(v.map((x) => x.id)).toEqual(['1', '2']);
    expect(v[1].opties).toEqual(['ja', 'nee']);
    expect(juistAntwoord(v[1])).toBe('nee');
  });
});

describe('voorbeeldsets', () => {
  it('bevatten enkel volledige vragen met unieke id\'s en 4 categorieën van 4 vragen (whodunit: 3 reeksen)', () => {
    for (const set of VOORBEELDSETS) {
      expect(set.vragen.every((v) => vraagProblemen(v).length === 0)).toBe(true);
      expect(new Set(set.vragen.map((v) => v.id)).size).toBe(set.vragen.length);
      const kolommen = bordIndeling(set.vragen);
      expect(kolommen).toHaveLength(set.raadsel ? 3 : 4);
      expect(kolommen.every((k) => k.vragen.length === 4)).toBe(true);
    }
  });

  it('dupliceren geeft nieuwe id\'s', () => {
    const kopie = dupliceerSet(VOORBEELDSETS[0]);
    expect(kopie.id).not.toBe(VOORBEELDSETS[0].id);
    expect(kopie.voorbeeld).toBeUndefined();
    expect(kopie.vragen[0].id).not.toBe(VOORBEELDSETS[0].vragen[0].id);
  });
});

describe('vragen importeren', () => {
  it('leest open en meerkeuzevragen uit een CSV met titelrij', () => {
    const rows = parseCsv('Categorie;Punten;Vraag;Antwoord;Fout antwoord 1;Fout antwoord 2;Uitleg\nMachten;200;$2^3$?;8;6;9;drie keer 2\nOntbinden;;$x^2-1$;$(x-1)(x+1)$;;;\n');
    const v = rowsToQuestions(rows);
    expect(v).toHaveLength(2);
    expect(v[0]).toMatchObject({ categorie: 'Machten', punten: 200, type: 'meerkeuze', uitleg: 'drie keer 2' });
    expect([...v[0].opties].sort()).toEqual(['6', '8', '9']);
    expect(juistAntwoord(v[0])).toBe('8');
    expect(v[1]).toMatchObject({ type: 'open', punten: 100, antwoord: '$(x-1)(x+1)$' });
  });

  it('geeft een duidelijke fout zonder kolommen Vraag en Antwoord', () => {
    expect(() => rowsToQuestions([['Naam', 'Klas']])).toThrow(QuestionImportError);
  });
});

describe('samenSpelen', () => {
  const set = (id: string, titel: string, vragen: Vraag[], extra: Partial<Vragenset> = {}): Vragenset => ({ id, titel, beschrijving: '', vak: 'wiskunde', leerjaar: '', vragen, aangemaakt: '', gewijzigd: '', ...extra });
  const a = set('a', 'Machten', [vraag('1', 'Rekenregels'), vraag('2', '')], { jaren: [3] });
  const b = set('b', 'Wortels', [vraag('3', ''), vraag('1', 'Rekenregels')], { jaren: [4], vak: 'python', puzzelFoto: 'data:foto' });

  it('één set: gewoon die set', () => {
    expect(samenSpelen([a])).toBe(a);
  });

  it('meerdere sets: alle vragen samen, zonder de sets te wijzigen', () => {
    const s = samenSpelen([a, b]);
    expect(s).toMatchObject({ id: 'a+b', titel: 'Machten + Wortels', vakken: ['wiskunde', 'python'], jaren: [3, 4], puzzelFoto: 'data:foto' });
    // Dezelfde vraag maar één keer; zonder categorie: de titel van de set.
    expect(s.vragen.map((v) => [v.id, v.categorie])).toEqual([['1', 'Rekenregels'], ['2', 'Machten'], ['3', 'Wortels']]);
    expect(a.vragen[1].categorie).toBe('');
    expect(setIds(s.id)).toEqual(['a', 'b']);
  });

  it('het spel telt bij elke set', () => {
    const sp = sessie(samenSpelen([a, b]).vragen);
    sp.setId = 'a+b';
    const [na, nb] = telGespeeld([a, b], [sp]);
    expect(na.statistiek?.gespeeld).toBe(1);
    expect(nb.statistiek?.gespeeld).toBe(1);
  });
});

describe('voegSamen', () => {
  it('voegt de vragen achteraan toe, met een nieuw id bij een botsing, en de vakken samen', () => {
    const naar = { ...nieuweSet(), vak: 'wiskunde' as const, titel: 'B', vragen: [{ id: 'x', type: 'open', tekst: 'B1', opties: [], antwoord: '1', categorie: '' } as never] };
    const van = { ...nieuweSet(), vak: 'python' as const, titel: 'A', vragen: [{ id: 'x', type: 'open', tekst: 'A1', opties: [], antwoord: '2', categorie: '' } as never, { id: 'y', type: 'open', tekst: 'A2', opties: [], antwoord: '3', categorie: '' } as never] };
    const s = voegSamen(van, naar);
    expect(s.titel).toBe('B');
    expect(s.id).toBe(naar.id);
    expect(s.vragen.map((v) => v.tekst)).toEqual(['B1', 'A1', 'A2']);
    expect(new Set(s.vragen.map((v) => v.id)).size).toBe(3);
    expect(s.vragen[2].id).toBe('y');
    expect(s.vakken).toEqual(['wiskunde', 'python']);
  });
});

describe('gebalanceerd', () => {
  const v = (id: string, set: string, categorie: string) => ({ id, categorie, set }) as unknown as import('../src/lib/types').Vraag;
  const vragen = [
    ...Array.from({ length: 12 }, (_, i) => v(`a${i}`, 'A', i < 10 ? 'merkwaardig' : 'ontbinden')),
    ...Array.from({ length: 4 }, (_, i) => v(`b${i}`, 'B', 'python')),
  ];
  const setVan = (x: import('../src/lib/types').Vraag) => (x as unknown as { set: string }).set;

  it('evenveel uit elke set en elke categorie, in de oorspronkelijke volgorde', () => {
    for (let k = 0; k < 20; k++) {
      const g = gebalanceerd(vragen, 8, setVan);
      expect(g).toHaveLength(8);
      expect(g.filter((x) => setVan(x) === 'B')).toHaveLength(4);
      expect(g.filter((x) => x.categorie === 'ontbinden')).toHaveLength(2);
      expect(g.map((x) => vragen.indexOf(x))).toEqual([...g.map((x) => vragen.indexOf(x))].sort((a, b) => a - b));
    }
  });

  it('een kleine set raakt op: de rest komt uit de andere', () => {
    const g = gebalanceerd(vragen, 12, setVan);
    expect(g.filter((x) => setVan(x) === 'B')).toHaveLength(4);
    expect(g.filter((x) => setVan(x) === 'A')).toHaveLength(8);
  });

  it('0 of meer dan er zijn = alle vragen', () => {
    expect(gebalanceerd(vragen, 0, setVan)).toHaveLength(16);
    expect(gebalanceerd(vragen, 50, setVan)).toHaveLength(16);
  });
});

describe('quizbord: levels per categorie', () => {
  const vakken = [
    { id: 'a', punten: 200, vrij: true },
    { id: 'b', punten: 100, vrij: false },
    { id: 'c', punten: 100, vrij: true },
    { id: 'd', punten: 200, vrij: true },
  ];
  it('levels oplopend, met het aantal vrije vragen', () => {
    expect(bordNiveaus(vakken)).toEqual([
      { punten: 100, vrij: 1 },
      { punten: 200, vrij: 2 },
    ]);
  });
  it('trekt een vrije vraag van dat level', () => {
    expect(trekVak(vakken, 100)?.id).toBe('c');
    expect(['a', 'd']).toContain(trekVak(vakken, 200)?.id);
    expect(trekVak(vakken, 300)).toBeNull();
  });
});
