import { expect, test } from '@playwright/test';
import { geenFouten, kiesSpel, maakKlas, startLive } from './helpers';

test('wachtzaal: de foto van de vragenset staat groot op het bord', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '3A', ['Peeters Anna', 'Claes Bert', 'Janssens Chloé']);
  await page.goto('#/sets');
  await page.locator('li', { hasText: 'Algebra: merkwaardige producten' }).getByRole('link', { name: 'Bewerken' }).or(page.locator('li', { hasText: 'Algebra: merkwaardige producten' }).getByRole('button', { name: 'Bewerken' })).first().click();
  // De cover staat bij de gegevens van de set (ingeklapt als er al vragen zijn).
  await page.getByText('Gegevens', { exact: true }).click();
  await page.locator('label:has-text("Afbeelding kiezen") input').setInputFiles('tests/e2e/fixtures/puzzel.png');
  await expect(page.getByAltText('Cover')).toBeVisible();
  await kiesSpel(page, 'Algebra: merkwaardige producten en ontbinden (3e jaar (5 u))', 'Live quiz');
  await startLive(page);
  await expect(page.locator('[data-covers] img')).toBeVisible();
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: process.env.SCHERMAFDRUK });
  controleer();
});
