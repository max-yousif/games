import { describe, expect, it } from 'vitest';
import { isEcht, maakSleutelpaar, onderteken } from '../src/live/handtekening';

describe('handtekeningen van het bord', () => {
  it('een bericht van het bord is echt; gewijzigd, zonder handtekening of met een andere sleutel niet', async () => {
    const bord = await maakSleutelpaar();
    const bericht = await onderteken(bord.geheim, JSON.stringify([{ vraagNr: 1, juist: true }]));
    expect(await isEcht(bord.publiek, bericht)).toBe(true);
    // Een leerling die de tekst aanpast (bv. alles opgelost), of zelf iets stuurt.
    expect(await isEcht(bord.publiek, { ...bericht, t: JSON.stringify([{ vraagNr: 1, juist: true }, { vraagNr: 2, juist: true }]) })).toBe(false);
    expect(await isEcht(bord.publiek, [{ vraagNr: 1, juist: true }])).toBe(false);
    expect(await isEcht(bord.publiek, { t: 'x', s: 'onzin' })).toBe(false);
    // Met een eigen sleutelpaar ondertekenen helpt niet.
    const vals = await maakSleutelpaar();
    expect(await isEcht(bord.publiek, await onderteken(vals.geheim, bericht.t))).toBe(false);
  });
});

describe('reacties', () => {
  it('een "verliet het spel" kan niet meer als emoji-reactie gestuurd worden (enkel via de server)', async () => {
    const { isGeldigeReactie } = await import('../src/live/types');
    expect(isGeldigeReactie({ emoji: '🙈', naam: 'Bert' })).toBe(false);
    expect(isGeldigeReactie({ emoji: '🐐', naam: 'Bert' })).toBe(true);
  });
});
