import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('vragen importeren: Excel-bestand, AI-opdracht, dark mode', async ({ page, context }) => {
  const controleer = geenFouten(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('#/sets');
  await page.getByRole('link', { name: /Vragen importeren/ }).first().click();

  // Vraag het aan AI: de opdracht met vak, jaar, onderwerp, aantal, doel en bijlagen gaat naar het klembord.
  await page.getByRole('button', { name: '🤖 Vraag het aan AI' }).click();
  await expect(page.getByRole('button', { name: '📋 Opdracht kopiëren' })).toBeDisabled();
  await page.getByLabel('Onderwerp(en)').fill('H3 Simpele algoritmen');
  await page.getByLabel('Aantal vragen').selectOption('50');
  await page.getByLabel('Jaar', { exact: true }).selectOption('6');
  await page.getByLabel('Vak', { exact: true }).fill('Informaticawetenschappen');
  await page.getByLabel('Richting').fill('6-uurs wiskunde');
  await page.getByLabel('Doel').fill('herhaling voor het examen');
  await page.getByRole('button', { name: '📋 Opdracht kopiëren' }).click();
  await expect(page.getByRole('button', { name: '✅ Gekopieerd' })).toBeVisible();
  const opdracht = await page.evaluate(() => navigator.clipboard.readText());
  expect(opdracht).toContain('**Vak / niveau / klas:** Informaticawetenschappen, 6de jaar 6-uurs wiskunde');
  expect(opdracht).toContain('**Onderwerp(en):** H3 Simpele algoritmen (baseer je op de bijgevoegde cursus/PowerPoint(s))');
  expect(opdracht).toContain('**Aantal vragen:** 50');
  expect(opdracht).toContain('**Doel:** herhaling voor het examen');
  expect(opdracht).toContain('`for i in [[range]](3):`');
  // Het sjabloon om mee te geven.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '⬇ Sjabloon' }).click();
  expect((await download).suggestedFilename()).toBe('vragen-sjabloon.xlsx');

  // Excel (hier als CSV): kolommen herkend, één vraag uitvinken, importeren in een nieuwe set.
  await page.locator('[data-sleepzone] input[type=file]').setInputFiles('tests/e2e/fixtures/vragen.csv');
  await expect(page.getByText('Welke kolom is wat?')).toBeVisible();
  await expect(page.getByText('3 geselecteerd')).toBeVisible();
  await page.getByLabel('Vraag 2 importeren').uncheck();
  await page.getByLabel('Titel', { exact: true }).fill('Mijn import');
  await page.getByRole('button', { name: '✓ 2 vragen importeren' }).click();
  await expect(page.getByRole('heading', { name: 'Mijn import' })).toBeVisible();
  await page.goto('#/sets');
  await expect(page.locator('li', { hasText: 'Mijn import' })).toContainText('2 vragen');

  // Dark mode: één klik op de themaknop (systeem → donker).
  await page.getByRole('button', { name: /Thema:/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  controleer();
});
