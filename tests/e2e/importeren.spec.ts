import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('vragen importeren: Excel-bestand, AI-opdracht, dark mode', async ({ page, context }) => {
  const controleer = geenFouten(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('#/sets');
  await page.getByRole('link', { name: /Vragen importeren/ }).first().click();

  // Vraag het aan AI: de opdracht met thema, aantal, vak, jaar en bijlagen gaat naar het klembord.
  await page.getByRole('button', { name: '🤖 Vraag het aan AI' }).click();
  await expect(page.getByRole('button', { name: '📋 Opdracht kopiëren' })).toBeDisabled();
  await page.getByLabel('Thema', { exact: true }).fill('machten met negatieve exponenten');
  await page.getByLabel('Aantal vragen').selectOption('15');
  await page.getByLabel('Jaar', { exact: true }).selectOption('3');
  await page.getByLabel(/bijlagen/).check();
  await page.getByRole('button', { name: '📋 Opdracht kopiëren' }).click();
  await expect(page.getByRole('button', { name: /Gekopieerd/ })).toBeVisible();
  const opdracht = await page.evaluate(() => navigator.clipboard.readText());
  expect(opdracht).toContain('machten met negatieve exponenten');
  expect(opdracht).toContain('15');
  expect(opdracht).toContain('3e jaar');
  expect(opdracht).toContain('bijlagen');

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
