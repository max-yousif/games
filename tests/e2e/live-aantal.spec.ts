import { expect, test } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, startLive } from './helpers';

test('live quiz: een aantal vragen kiezen; de spellen staan in twee groepen', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '3A', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/spelen');
  // Raadsels en mysteries onderaan, apart van de spellen om te oefenen.
  const raadsels = page.locator('div', { has: page.getByRole('heading', { name: 'Raadsels en mysteries' }) }).last();
  for (const naam of ['Escape room', 'Murder Mystery', 'Whodunit']) await expect(raadsels.getByRole('button', { name: naam, exact: true })).toBeVisible();
  await expect(raadsels.getByRole('button', { name: 'Live quiz', exact: true })).toHaveCount(0);

  await kiesSpel(page, 'Algebra: merkwaardige producten en ontbinden (3e jaar (5 u))', 'Live quiz');
  await page.getByLabel('Aantal vragen').selectOption('5');
  await expect(page.getByText('5 vragen', { exact: true })).toBeVisible();
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  await page.getByRole('button', { name: /Start de quiz \(1 speler/ }).click();
  await expect(anna.getByText('Vraag 1 / 5')).toBeVisible();
  controleer();
});
