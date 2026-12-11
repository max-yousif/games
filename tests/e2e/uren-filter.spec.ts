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

test('een klas met uren per week: bij Spelen staat de urenfilter meteen goed', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/sets');
  await page.locator('[data-set]').filter({ hasText: 'Statistiek, kansen en groei' }).getByRole('link', { name: 'Bewerken' }).click();
  await page.getByText('Gegevens', { exact: true }).click();
  await page.getByRole('group', { name: 'Uren per week' }).getByRole('button', { name: '3 u' }).click();

  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('6HW');
  await page.getByLabel('Uren per week').selectOption('3');
  await page.getByPlaceholder(/Peeters Anna/).fill('Leerling Een\nLeerling Twee');
  await page.getByRole('button', { name: '✓ 2 leerlingen toevoegen' }).click();
  await page.getByRole('button', { name: '← Alle klassen' }).click();
  await expect(page.getByRole('button', { name: /^6HW/ })).toContainText('3 u');

  await page.goto('#/spelen');
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.locator('[data-klas]').first().click();
  await expect(page.getByRole('group', { name: 'Uren' }).getByRole('button', { name: '3 u' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /^Statistiek, kansen en groei/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Algebra: merkwaardige producten/ })).toHaveCount(0);
  controleer();
});
