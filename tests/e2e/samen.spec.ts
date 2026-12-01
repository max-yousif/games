import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('twee vragensets samen in één quizbord, zonder ze samen te voegen', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/spelen');
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.getByRole('button', { name: 'Zonder klas', exact: true }).click();
  await page.getByRole('button', { name: 'Alle jaren' }).click();

  await page.getByRole('checkbox', { name: /^Algebra: merkwaardige producten.* samen spelen$/ }).check();
  await page.getByRole('checkbox', { name: 'Python basis samen spelen' }).check();
  await expect(page.getByText(/^Algebra: merkwaardige producten en ontbinden \+ Python basis · 32 vragen$/)).toBeVisible();
  // Nog een set erbij en weer weg (klik op de kaart).
  await page.getByRole('button', { name: /^Statistiek, kansen en groei/ }).click();
  await expect(page.getByText(/ \+ Statistiek, kansen en groei · 48 vragen$/)).toBeVisible();
  await page.getByRole('button', { name: /^Statistiek, kansen en groei/ }).click();
  await page.getByRole('button', { name: 'Verder →' }).click();

  // Het bord heeft de kolommen van beide sets.
  await page.getByRole('button', { name: /Start het spel/ }).click();
  await expect(page).toHaveURL(/#\/sessie\//);
  await expect(page.getByText('Ontbinden', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Lussen', { exact: true }).first()).toBeVisible();

  // Er is geen nieuwe vragenset bijgekomen.
  await page.goto('#/sets');
  await expect(page.locator('[data-set]')).toHaveCount(4);
  controleer();
});
