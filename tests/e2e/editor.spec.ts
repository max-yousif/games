import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('vragenset bewerken: korte lijst, één vraag open, voorbeeld apart', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/sets');
  await page.locator('[data-set]').filter({ hasText: 'Algebra: merkwaardige producten' }).getByRole('link', { name: 'Bewerken' }).click();
  const rijen = page.locator('[data-vraag-rij]');
  await expect(rijen).toHaveCount(16);
  await expect(page.locator('[data-vraag-open]')).toHaveCount(0);

  // Een vraag openen: bewerken, zonder voorbeeld eronder.
  await rijen.first().click();
  const open = page.locator('[data-vraag-open]');
  await expect(open.getByLabel('Categorie')).toHaveValue('Merkwaardige producten');
  await expect(open.locator('[data-voorbeeld]')).toHaveCount(0);
  await open.getByLabel('Categorie').fill('Producten');
  // Het voorbeeld apart, daarna terug naar bewerken.
  await open.getByRole('button', { name: '👁 Voorbeeld' }).click();
  await expect(open.locator('[data-voorbeeld] .katex').first()).toBeVisible();
  await expect(open.getByLabel('Categorie')).toHaveCount(0);
  await open.getByRole('button', { name: '✏️ Bewerken' }).click();
  await expect(open.getByLabel('Categorie')).toHaveValue('Producten');

  // Een andere vraag openen sluit de eerste; de wijziging staat in de lijst.
  await rijen.nth(1).click();
  await expect(page.locator('[data-vraag-open]')).toHaveCount(1);
  await expect(rijen.first()).toContainText('Producten · 100 punten');
  await page.getByRole('button', { name: 'Klaar' }).click();
  await expect(page.locator('[data-vraag-open]')).toHaveCount(0);

  // Een nieuwe vraag gaat meteen open.
  await page.getByRole('button', { name: '+ Vraag toevoegen' }).click();
  await expect(page.locator('[data-vraag-open]')).toBeVisible();
  await expect(rijen).toHaveCount(16);
  await expect(page.getByRole('heading', { name: 'Vragen (17)' })).toBeVisible();
  controleer();
});

test('gsm: menu onderaan, geen zijwaarts scrollen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const pagina of ['#/', '#/sets', '#/spelen', '#/klassen', '#/resultaten']) {
    await page.goto(pagina);
    await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: /Vragensets/ }).click();
  await expect(page.getByRole('heading', { name: 'Vragensets' })).toBeVisible();
});

test.describe('gsm in desktopweergave (breed, maar aanraakscherm)', () => {
  test.use({ viewport: { width: 980, height: 1800 }, isMobile: true, hasTouch: true });
  test('ook dan het menu onderaan', async ({ page }) => {
    await page.goto('#/sets');
    await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
  });
});

test('pc: het menu bovenaan, niet onderaan', async ({ page }) => {
  await page.goto('#/sets');
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeHidden();
  await expect(page.locator('header').getByRole('link', { name: 'Klassen' })).toBeVisible();
});
