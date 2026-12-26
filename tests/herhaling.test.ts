import { describe, expect, it } from 'vitest';
import { herhalingsset, teHerhalen } from '../src/lib/herhaling';
import type { Sessie, Vraag, Vragenset } from '../src/lib/types';
import { sessie, vraag } from './helpers';

const set = (id: string, vragen: Vraag[], extra: Partial<Vragenset> = {}): Vragenset => ({ id, titel: id, beschrijving: '', vak: 'wiskunde', leerjaar: '', vragen, aangemaakt: '', gewijzigd: '', ...extra });

/** Een spel waarin elke vraag zo vaak juist en fout beantwoord werd. */
function spel(vragen: Vraag[], telling: Record<string, [juist: number, fout: number]>): Sessie {
  const s = sessie(vragen);
  s.beurten = Object.entries(telling).flatMap(([vraagId, [juist, fout]]) =>
    Array.from({ length: juist + fout }, (_, i) => ({ vraagId, team: 0, leerlingId: 'a', juist: i < juist, punten: 0, tijd: '' })),
  );
  return s;
}

const ids = (v: readonly Vraag[]) => v.map((x) => x.id);

describe('teHerhalen', () => {
  const vragen = ['v1', 'v2', 'v3', 'v4'].map((id) => vraag(id));

  it('moeilijkste eerst; gekende vragen en vragen met te weinig antwoorden niet', () => {
    const s = spel(vragen, { v1: [2, 2], v2: [0, 4], v3: [7, 3], v4: [0, 2] });
    expect(ids(teHerhalen([s], [set('s', vragen)]))).toEqual(['v2', 'v1']);
  });

  it('telt over alle spellen samen', () => {
    const s = spel(vragen, { v4: [0, 2] });
    expect(ids(teHerhalen([s, s], [set('s', vragen)]))).toEqual(['v4']);
  });

  it('enkel uit eigen sets, in de huidige versie en enkel als ze speelbaar is', () => {
    const s = spel(vragen, { v1: [0, 4], v2: [0, 4], v3: [0, 4] });
    const eigen = set('s', [{ ...vragen[0], tekst: 'Verbeterd' }, { ...vragen[1], tekst: '' }]);
    expect(teHerhalen([s], [eigen]).map((v) => v.tekst)).toEqual(['Verbeterd']);
  });

  it('een kopie uit een vorige herhalingsset telt samen met het origineel', () => {
    const eigen = set('s', vragen);
    const herhaling = herhalingsset('Herhaling', [vragen[0]], [eigen]);
    const eerst = spel(vragen, { v1: [0, 4] });
    const later = (juist: number) => spel(herhaling.vragen, { [herhaling.vragen[0].id]: [juist, 0] });
    expect(teHerhalen([eerst, later(2)], [eigen, herhaling])).toHaveLength(1);
    expect(teHerhalen([eerst, later(16)], [eigen, herhaling])).toHaveLength(0);
  });

  it('hoogstens 20 vragen', () => {
    const veel = Array.from({ length: 25 }, (_, i) => vraag(`w${i}`));
    const s = spel(veel, Object.fromEntries(veel.map((v) => [v.id, [0, 3]])));
    expect(teHerhalen([s], [set('s', veel)])).toHaveLength(20);
  });
});

describe('herhalingsset', () => {
  it('kopieert de vragen met een nieuw id en neemt vakken en jaren over van de gebruikte sets', () => {
    const a = set('a', [vraag('v1', 'Machten')], { vak: 'wiskunde', jaren: [4], uren: [5] });
    const b = set('b', [vraag('v2', 'Lussen')], { vak: 'python', jaren: [3], leerjaar: '3e jaar' });
    const c = set('c', [vraag('v3')], { vak: 'ict', jaren: [6] });
    const h = herhalingsset('Herhaling 4A', [...a.vragen, ...b.vragen], [a, b, c]);
    expect(h).toMatchObject({ titel: 'Herhaling 4A', vakken: ['wiskunde', 'python'], jaren: [3, 4], leerjaar: '3e jaar' });
    // Niet elke set heeft uren aangeduid.
    expect(h.uren).toBeUndefined();
    expect(h.vragen.map((v) => v.categorie)).toEqual(['Machten', 'Lussen']);
    expect(ids(h.vragen)).not.toContain('v1');
  });
});
