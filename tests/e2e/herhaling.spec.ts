import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

const vraag = (id: string, tekst: string) => ({ id, categorie: 'Machten', punten: 100, type: 'open', tekst, antwoord: '8', opties: [], juisteOptie: 0, uitleg: '' });
const vragen = [vraag('v1', 'Bereken $2^3$'), vraag('v2', 'Bereken $3^2$'), vraag('v3', 'Bereken $10^0$')];
const set = { id: 'set1', titel: 'Machten', beschrijving: '', vak: 'wiskunde', jaren: [3], leerjaar: '', vragen, aangemaakt: '2026-10-01T08:00:00Z', gewijzigd: '2026-10-01T08:00:00Z' };
// v1 en v2: telkens fout; v3: telkens juist.
const leerlingen = ['a', 'b', 'c', 'd'].map((id) => ({ id, naam: `Leerling ${id.toUpperCase()}` }));
const beurten = leerlingen.flatMap((l) => vragen.map((v) => ({ vraagId: v.id, team: 0, leerlingId: l.id, juist: v.id === 'v3', punten: 0, tijd: '2026-10-01T09:00:00Z' })));
const sessie = {
  id: 'sessie1', spelType: 'live', setId: 'set1', setTitel: 'Machten', klasNaam: '3A', vragen, teams: [{ naam: 'Klas', kleur: '#00f', leerlingen }],
  timer: null, vraagVolgorde: [], beurten, zetten: [], gestart: '2026-10-01T09:00:00Z', beeindigd: '2026-10-01T09:30:00Z', bewaard: true, geteld: true,
};

test('herhalingsset uit de moeilijkste vragen', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.addInitScript(
    ([s, x]) => {
      if (localStorage.getItem('games.v1.sessies')) return;
      localStorage.setItem('games.v1.sets', JSON.stringify([s]));
      localStorage.setItem('games.v1.sessies', JSON.stringify([x]));
    },
    [set, sessie],
  );
  await page.goto('#/resultaten');
  await page.getByRole('tab', { name: 'Statistieken' }).click();
  await page.getByRole('button', { name: '📝 Herhalingsset' }).click();

  // De nieuwe set opent in de editor met de twee vragen (enkel wat niet iedereen juist had).
  await expect(page.getByRole('heading', { name: /^Herhaling / })).toBeVisible();
  await page.goto('#/sets');
  await expect(page.locator('[data-set]', { hasText: /Herhaling \d/ })).toContainText('2 vragen');
  await expect(page.locator('[data-set]', { hasText: 'Machten' }).first()).toBeVisible();
  controleer();
});

test('vragensets combineren tot één set', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/sets');
  await page.getByRole('button', { name: '🔗 Combineren' }).click();
  const knop = page.getByRole('button', { name: 'Combineren tot één set' });
  await expect(knop).toBeDisabled();
  // Twee voorbeeldsets aanvinken.
  const vinkjes = page.getByRole('checkbox');
  await vinkjes.nth(0).check();
  await vinkjes.nth(1).check();
  await expect(page.getByText(/^2 sets · \d+ vragen$/)).toBeVisible();
  const aantal = Number((await page.getByText(/^2 sets · \d+ vragen$/).textContent())!.match(/(\d+) vragen/)![1]);
  await knop.click();

  // De nieuwe set opent in de editor; op het overzicht staan de vragen van beide sets samen.
  await expect(page.getByRole('heading', { name: / \+ / })).toBeVisible();
  await page.goto('#/sets');
  await expect(page.locator('[data-set]', { hasText: ' + ' })).toContainText(`${aantal} vragen`);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  controleer();
});
