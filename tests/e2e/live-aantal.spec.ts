import { expect, test } from '@playwright/test';
import { geenFouten, kiesSpel, maakKlas } from './helpers';

test('live quiz: een aantal vragen kiezen; de spellen staan in twee groepen', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '3A', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/spelen');
  // Breinbrekers onderaan, apart van de spellen om te oefenen.
  const raadsels = page.locator('div', { has: page.getByRole('heading', { name: 'Breinbrekers' }) }).last();
  for (const naam of ['Escape room', 'Murder Mystery', 'Whodunit']) await expect(raadsels.getByRole('button', { name: naam, exact: true })).toBeVisible();
  await expect(raadsels.getByRole('button', { name: 'Live quiz', exact: true })).toHaveCount(0);

  await kiesSpel(page, 'Algebra: merkwaardige producten en ontbinden (3e jaar (5 u))', 'Live quiz');
  // Nooit minder dan 25 vragen: met 16 vragen enkel "alle".
  await expect(page.getByLabel('Aantal vragen').locator('option')).toHaveText(['alle (16)']);
  await expect(page.getByLabel('Vragen in willekeurige volgorde')).toBeChecked();
  controleer();
});
