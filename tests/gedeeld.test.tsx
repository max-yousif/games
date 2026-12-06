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
