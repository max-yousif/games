import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { zonderEigen, type GedeeldeSet } from '../src/lib/gedeeld';
import { nieuweSet } from '../src/lib/questions';
import type { Store } from '../src/lib/store';
import type { Vragenset } from '../src/lib/types';
import { SetsPage } from '../src/pages/SetsPage';

const set = (id: string, titel: string, extra: Partial<Vragenset> = {}): Vragenset => ({ ...nieuweSet(), id, titel, ...extra });

describe('gedeelde vragensets', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('zonder dubbels: geen voorbeeldsets en niet wat je zelf al hebt', () => {
    const g: GedeeldeSet[] = [
      { set: set('a', 'Gedeeld'), van: 'maxyousif' },
      { set: set('b', 'Eigen kopie'), van: 'maxyousif' },
      { set: set('v', 'Voorbeeld', { voorbeeld: 'v1' }), van: 'maxyousif' },
    ];
    expect(zonderEigen(g, [set('b', 'Eigen kopie')]).map((x) => x.set.id)).toEqual(['a']);
  });

  it('op Vragensets: spelen kan, bewerken niet; filter op eigen of gedeeld', async () => {
    const store = { sets: [set('e', 'Eigen set')], gedeeld: [{ set: set('g', 'Set van collega'), van: 'maxyousif' }], klassen: [], sessies: [] } as unknown as Store;
    render(<SetsPage store={store} />);
    const rij = (titel: string) => screen.getByText(titel).closest('[data-set]') as HTMLElement;
    const gedeeld = rij('Set van collega');
    expect(within(gedeeld).getByText('👤 van maxyousif')).toBeTruthy();
    expect(within(gedeeld).getByRole('link', { name: 'Spelen' }).getAttribute('href')).toContain('spelen');
    expect(within(gedeeld).queryByRole('link', { name: 'Bewerken' })).toBeNull();
    expect(within(gedeeld).queryByRole('button', { name: /Meer voor/ })).toBeNull();
    expect(within(rij('Eigen set')).getByRole('link', { name: 'Bewerken' })).toBeTruthy();

    within(screen.getByRole('group', { name: 'Van' })).getByRole('button', { name: /maxyousif/ }).click();
    await screen.findByText('1 vragenset');
    expect(screen.queryByText('Eigen set')).toBeNull();
    expect(screen.getByText('Set van collega')).toBeTruthy();
  });
});

describe('gedeelde vragensets ophalen', () => {
  // Een kleine nagemaakte databank: welke kolommen werden opgevraagd, en voor welke ids.
  function databank(rijen: { eigenaar: string; id: string; bijgewerkt: string; data: Vragenset }[]) {
    const vragen: { kolommen: string; ids?: string[] }[] = [];
    const sb = {
      from: (tabel: string) => {
        const f = { kolommen: '', ids: undefined as string[] | undefined };
        const q = {
          select: (k: string) => ((f.kolommen = k), q),
          eq: () => q,
          order: () => q,
          range: () => q,
          in: (k: string, w: string[]) => (k === 'id' && (f.ids = w), q),
          then: (ok: (x: unknown) => unknown) => {
            if (tabel === 'leerkracht_delen') return Promise.resolve({ data: [{ eigenaar: 'm' }], error: null }).then(ok);
            if (tabel === 'leerkrachten') return Promise.resolve({ data: [{ uid: 'm', naam: 'maxyousif' }], error: null }).then(ok);
            vragen.push({ kolommen: f.kolommen, ids: f.ids });
            const data = rijen.filter((r) => !f.ids || f.ids.includes(r.id)).map((r) => (f.kolommen.includes('data') ? r : { eigenaar: r.eigenaar, id: r.id, bijgewerkt: r.bijgewerkt }));
            return Promise.resolve({ data, error: null }).then(ok);
          },
        };
        return q;
      },
    };
    return { sb: sb as never, vragen };
  }

  it('de tweede keer enkel de inhoud van wat nieuw of gewijzigd is', async () => {
    const { haalGedeeld } = await import('../src/lib/gedeeld');
    const rijen = [
      { eigenaar: 'm', id: 'a', bijgewerkt: 't1', data: set('a', 'Algebra') },
      { eigenaar: 'm', id: 'b', bijgewerkt: 't1', data: set('b', 'Breuken') },
    ];
    const db = databank(rijen);
    const eerst = await haalGedeeld(db.sb, 'gast', new Map());
    expect(eerst.sets.map((g) => [g.set.titel, g.van])).toEqual([
      ['Algebra', 'maxyousif'],
      ['Breuken', 'maxyousif'],
    ]);
    // b gewijzigd, c nieuw, a ongewijzigd.
    rijen[1] = { ...rijen[1], bijgewerkt: 't2', data: set('b', 'Breuken (nieuw)') };
    rijen.push({ eigenaar: 'm', id: 'c', bijgewerkt: 't2', data: set('c', 'Cirkels') });
    db.vragen.length = 0;
    const daarna = await haalGedeeld(db.sb, 'gast', eerst.versies);
    expect(daarna.sets.map((g) => g.set.titel)).toEqual(['Algebra', 'Breuken (nieuw)', 'Cirkels']);
    expect(db.vragen.filter((v) => v.kolommen.includes('data')).flatMap((v) => v.ids)).toEqual(['b', 'c']);
    // Een verwijderde set verdwijnt.
    rijen.splice(0, 1);
    expect((await haalGedeeld(db.sb, 'gast', daarna.versies)).sets.map((g) => g.set.titel)).toEqual(['Breuken (nieuw)', 'Cirkels']);
  });
});
