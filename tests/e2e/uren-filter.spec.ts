import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('vragensets filteren op uren per week (vragensets en spelen)', async ({ page }) => {
  const controleer = geenFouten(page);
  // De statistiekset krijgt 3 u; de algebraset heeft 5 u (uit "3e jaar (5 u)").
  await page.goto('#/sets');
  await page.locator('[data-set]').filter({ hasText: 'Statistiek, kansen en groei' }).getByRole('link', { name: 'Bewerken' }).click();
  await page.getByText('Gegevens', { exact: true }).click();
  await page.getByRole('group', { name: 'Uren per week' }).getByRole('button', { name: '3 u' }).click();
  await expect(page.getByText(/6e jaar \(3 u\)/)).toBeVisible();

  await page.goto('#/sets');
  const uren = page.getByRole('group', { name: 'Uren' });
  await uren.getByRole('button', { name: '3 u (1)' }).click();
  await expect(page.locator('[data-set]')).toHaveCount(1);
  await expect(page.locator('[data-set]')).toContainText('Statistiek, kansen en groei');
  await uren.getByRole('button', { name: 'Alle uren' }).click();
  await expect(page.locator('[data-set]')).toHaveCount(4);

  // Bij Spelen: 5 u toont de algebraset en de sets zonder uren, niet de statistiekset.
  await page.goto('#/spelen');
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.getByRole('button', { name: 'Zonder klas', exact: true }).click();
  await page.getByRole('group', { name: 'Uren' }).getByRole('button', { name: '5 u' }).click();
  await expect(page.getByRole('button', { name: /^Algebra: merkwaardige producten/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Python basis/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Statistiek, kansen en groei/ })).toHaveCount(0);
  controleer();
});
