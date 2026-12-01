import { describe, expect, it } from 'vitest';
import { isKeuzeNr, naarTeam, samenvatting, samenvoegen, teamSpelers, voorLeden, volgendeKeuzeNr } from '../src/live/teamspel';
import { KEUZE_NR } from '../src/live/touwtrek';
import type { LiveAntwoord, LiveSpeler } from '../src/live/types';

const sp = (id: string, verbonden = true): LiveSpeler => ({ id, naam: id.toUpperCase(), bijnaam: null, verbonden });
let teller = 0;
const a = (spelerId: string, vraagNr: number, antwoord: string, juist: boolean | null, tijdMs = ++teller): LiveAntwoord =>
  ({ id: `a${++teller}`, spelerId, vraagNr, antwoord, tijdMs, juist, punten: 0, poging: 1, beloning: null }) as LiveAntwoord;
const slot = (s: number) => JSON.stringify({ soort: 'slot', slot: s, antwoord: 'x' });

describe('teams met gedeelde voortgang', () => {
  it('de teams als spelers: naam met de leden, verbonden als één lid verbonden is', () => {
    const t = teamSpelers(2, [sp('an'), sp('bo', false), sp('cas', false)], { an: 0, bo: 1, cas: 1 });
    expect(t.map((x) => x.id)).toEqual(['team-0', 'team-1']);
    expect(t[0].naam).toBe('Team Rood (AN)');
    expect(t[0].verbonden).toBe(true);
    expect(t[1].verbonden).toBe(false);
  });

  it('antwoorden tellen voor het team; de teamkeuze en wie geen team heeft niet', () => {
    const r = naarTeam([a('an', 0, slot(0), true), a('bo', KEUZE_NR, '1', true), a('dirk', 1, slot(1), null), a('bo', 1, slot(1), null)], { an: 0, bo: 1 });
    expect(r.map((x) => [x.spelerId, x.vraagNr])).toEqual([
      ['team-0', 0],
      ['team-1', 1],
    ]);
  });

  it('elke keuzepoging een eigen nummer', () => {
    expect(volgendeKeuzeNr([])).toBe(KEUZE_NR);
    expect(volgendeKeuzeNr([a('an', KEUZE_NR, '0', false)])).toBe(KEUZE_NR - 1);
    expect(isKeuzeNr(KEUZE_NR - 1)).toBe(true);
    expect(isKeuzeNr(10_000)).toBe(false);
  });

  it('samenvatting: per slot de laatste juiste, en enkel de laatste fout; niet nagekeken telt niet', () => {
    const r = samenvatting([a('team-0', 0, slot(0), false), a('team-0', 0, slot(0), true), a('team-0', 1, slot(1), false), a('team-0', 2, slot(2), null)]);
    expect(r.map((x) => [x.vraagNr, x.juist])).toEqual([
      [0, true],
      [1, false],
    ]);
  });

  it('op de laptop: gedeelde en eigen antwoorden samen als het team, zonder dubbels of keuzes', () => {
    const gedeeld = a('team-0', 0, slot(0), true);
    const eigen = [{ ...gedeeld, spelerId: 'an' }, a('an', 1, slot(1), null), a('an', KEUZE_NR, '0', true)];
    const r = samenvoegen([gedeeld], eigen, 'team-0');
    expect(r).toHaveLength(2);
    expect(r.every((x) => x.spelerId === 'team-0')).toBe(true);
  });

  it('resultaten: de antwoorden van het team voor elk lid', () => {
    const r = voorLeden([a('team-0', 0, slot(0), true), a('team-1', 0, slot(0), false)], { an: 0, bo: 0, cas: 1 });
    expect(r.map((x) => [x.spelerId, x.juist])).toEqual([
      ['an', true],
      ['bo', true],
      ['cas', false],
    ]);
    expect(new Set(r.map((x) => x.id)).size).toBe(3);
  });
});
