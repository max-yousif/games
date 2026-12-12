import { expect, test } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, startLive } from './helpers';

test('figuur bij een vraag: afbeelding en grafiek in de editor, op het bord en op de laptop', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '3B', ['Peeters Anna', 'Claes Bert']);

  // De eerste vraag krijgt een afbeelding en een grafiek met twee functies.
  await page.goto('#/sets');
  await page.locator('[data-set]').filter({ hasText: 'Algebra: merkwaardige producten' }).getByRole('link', { name: 'Bewerken' }).click();
  const rij = page.locator('[data-vraag-rij]').first();
  await rij.click();
  const open = page.locator('[data-vraag-open]');
  await open.locator('[data-figuur-editor] input[type=file]').setInputFiles('tests/e2e/fixtures/puzzel.png');
  await expect(open.locator('[data-figuur-editor] img')).toHaveAttribute('src', /^data:image\/(webp|jpeg)/);
  await open.getByRole('button', { name: '📈 Grafiek' }).click();
  await open.getByLabel('f(x)').fill('x^2 - 2x');
  await open.getByRole('button', { name: '+ functie' }).click();
  await open.getByLabel('g(x)').fill('x^^');
  await expect(open.getByText('Dit voorschrift kan ik niet lezen.')).toBeVisible();
  await open.getByLabel('g(x)').fill('-x + 1');
  await expect(open.getByText('Dit voorschrift kan ik niet lezen.')).toHaveCount(0);
  await expect(open.locator('[data-grafiek-editor] [data-figuur-grafiek] path[stroke-width="5"]')).toHaveCount(2);
  await open.getByRole('button', { name: '👁 Voorbeeld' }).click();
  await expect(open.locator('[data-voorbeeld] [data-figuur-afbeelding]')).toBeVisible();
  await expect(open.locator('[data-voorbeeld] [data-figuur-grafiek]')).toBeVisible();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await expect(rij).toContainText('🖼️ · 📈');

  // Live quiz: het bord en de laptop tonen de figuur (de afbeelding komt apart, één keer).
  await kiesSpel(page, 'Algebra: merkwaardige producten en ontbinden (3e jaar (5 u))', 'Live quiz');
  await page.getByLabel('Vragen in willekeurige volgorde').uncheck();
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  await page.getByRole('button', { name: /Start de quiz \(1 speler\)/ }).click();
  await expect(page.locator('[data-figuur-afbeelding]')).toBeVisible();
  await expect(page.locator('[data-figuur-grafiek]')).toBeVisible();
  await expect(anna.locator('[data-figuur-afbeelding]')).toHaveAttribute('src', /^data:image\/(webp|jpeg)/);
  await expect(anna.locator('[data-figuur-grafiek]')).toBeVisible();
  if (process.env.SCHERMAFDRUK) {
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });
    await anna.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-laptop.png') });
  }
  await anna.getByRole('button', { name: '$x^2+6x+9$', exact: true }).click();
  await expect(anna.getByText(/Juist! \+\d+/)).toBeVisible();
  controleer();
});
