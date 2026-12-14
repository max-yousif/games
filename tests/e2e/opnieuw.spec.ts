import { expect, test } from '@playwright/test';
import { geenFouten, maakKlas } from './helpers';

const SET = 'Algebra: merkwaardige producten en ontbinden (3e jaar (5 u))';
const teams = (page: import('@playwright/test').Page) => page.locator('label:text-is("Aantal teams") + select');

test('opnieuw spelen vanaf de startpagina en laatst gespeeld in stap 1', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '4A', ['Peeters Anna', 'Claes Bert', 'Janssens Chloé', 'Mertens Dries']);

  await page.goto('#/');
  await expect(page.locator('[data-opnieuw]')).toHaveCount(0);

  await page.goto('#/spelen');
  await expect(page.locator('[data-groep="Laatst gespeeld"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.locator('[data-klas]', { hasText: '4A' }).click();
  await page.getByRole('button', { name: 'Alle jaren' }).click();
  await page.getByRole('button', { name: SET, exact: true }).click();
  await teams(page).selectOption('3');
  await page.getByRole('button', { name: /Start het spel/ }).click();
  await expect(page.getByRole('button', { name: /Stoppen/ })).toBeVisible();

  // Startpagina: één klik brengt je bij de instellingen, alles al gekozen.
  await page.goto('#/');
  const rij = page.locator('[data-opnieuw] a');
  await expect(rij).toHaveCount(1);
  await expect(rij).toContainText('Quizbord');
  await expect(rij).toContainText('4A');
  if (process.env.SCHERMAFDRUK) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: process.env.SCHERMAFDRUK });
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  await rij.click();
  await expect(page.getByRole('button', { name: /Start het spel/ })).toBeEnabled();
  await expect(teams(page)).toHaveValue('3');
  await expect(page.getByRole('textbox', { name: 'Teamnaam' })).toHaveCount(3);
  await expect(page.getByRole('list', { name: 'Stappen' })).toContainText('Algebra: merkwaardige producten');

  // Stap 1: het laatst gespeelde spel bovenaan (en nog altijd in zijn eigen groep).
  await page.getByRole('button', { name: /Spel/ }).first().click();
  const recent = page.locator('[data-groep="Laatst gespeeld"]');
  await expect(recent.getByRole('button')).toHaveCount(1);
  await expect(recent).toContainText('Quizbord');
  await expect(page.getByRole('button', { name: 'Quizbord', exact: true })).toBeVisible();
  await recent.getByRole('button').click();
  await expect(page.getByRole('button', { name: /Start het spel/ })).toBeVisible();

  // Een gewiste klas: dan geen "Opnieuw" meer.
  await page.evaluate(() => localStorage.setItem('games.v1.klassen', '[]'));
  await page.goto('#/');
  await page.reload();
  await expect(page.locator('[data-opnieuw]')).toHaveCount(0);
  controleer();
});

test('app-manifest', async ({ page, request }) => {
  await page.goto('#/');
  const link = await page.locator('link[rel="manifest"]').getAttribute('href');
  const res = await request.get(new URL(link!, page.url()).href);
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.name).toBe('Klasspelen');
  for (const i of m.icons) expect((await request.get(new URL(i.src, new URL(link!, page.url())).href)).ok()).toBe(true);
});
