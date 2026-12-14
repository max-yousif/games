import { beforeEach, describe, expect, it } from 'vitest';
import { bewaarRecent, kanOpnieuw, leesRecent, RECENT, recenteSpellen } from '../src/lib/recent';
import { href, parseHash } from '../src/lib/route';
import { vergeetKeuzes } from '../src/lib/storage';

describe('laatst gespeeld', () => {
  beforeEach(() => localStorage.clear());

  it('nieuwste eerst, zonder dubbels', () => {
    bewaarRecent({ spel: 'live', sets: ['a'], klas: 'k1' });
    bewaarRecent({ spel: 'bom', sets: ['b'], klas: '' });
    bewaarRecent({ spel: 'live', sets: ['a'], klas: 'k1' });
    expect(leesRecent()).toEqual([
      { spel: 'live', sets: ['a'], klas: 'k1' },
      { spel: 'bom', sets: ['b'], klas: '' },
    ]);
  });

  it('hoogstens 8, en elk spel één keer bij de recente spellen', () => {
    for (let i = 0; i < 12; i++) bewaarRecent({ spel: i % 2 ? 'live' : 'escape', sets: [`s${i}`], klas: '' });
    expect(leesRecent()).toHaveLength(8);
    expect(recenteSpellen(leesRecent())).toEqual(['live', 'escape']);
  });

  it('beschadigde opslag: leeg of enkel de geldige', () => {
    localStorage.setItem(RECENT, '{kapot');
    expect(leesRecent()).toEqual([]);
    localStorage.setItem(RECENT, JSON.stringify([{ spel: 'live' }, { spel: 'bom', sets: ['x'], klas: '' }, 5]));
    expect(leesRecent()).toEqual([{ spel: 'bom', sets: ['x'], klas: '' }]);
  });

  it('opnieuw enkel als spel, klas en sets nog bestaan', () => {
    const sets = [{ id: 'a' }, { id: 'b' }];
    const klassen = [{ id: 'k1' }];
    expect(kanOpnieuw({ spel: 'live', sets: ['a', 'b'], klas: 'k1' }, sets, klassen)).toBe(true);
    expect(kanOpnieuw({ spel: 'live', sets: ['a'], klas: '' }, sets, klassen)).toBe(true);
    expect(kanOpnieuw({ spel: 'live', sets: ['a', 'weg'], klas: 'k1' }, sets, klassen)).toBe(false);
    expect(kanOpnieuw({ spel: 'live', sets: ['a'], klas: 'weg' }, sets, klassen)).toBe(false);
    expect(kanOpnieuw({ spel: 'live', sets: [], klas: '' }, sets, klassen)).toBe(false);
    expect(kanOpnieuw({ spel: 'grafiekjacht', sets: [], klas: '' }, sets, klassen)).toBe(true);
    expect(kanOpnieuw({ spel: 'bestaatniet' as never, sets: ['a'], klas: '' }, sets, klassen)).toBe(false);
    expect(kanOpnieuw({ spel: 'toString' as never, sets: ['a'], klas: '' }, sets, klassen)).toBe(false);
  });

  it('hoort bij het account: weg bij het wisselen van account', () => {
    bewaarRecent({ spel: 'live', sets: ['a'], klas: '' });
    vergeetKeuzes();
    expect(leesRecent()).toEqual([]);
  });

  it('link naar de Spelen-pagina en terug', () => {
    const o = { spel: 'live' as const, sets: ['a', 'b'], klas: '' };
    expect(parseHash(href({ pagina: 'spelen', opnieuw: o }))).toEqual({ pagina: 'spelen', opnieuw: o });
    expect(parseHash('#/spelen?set=x')).toEqual({ pagina: 'spelen', setId: 'x' });
  });
});
