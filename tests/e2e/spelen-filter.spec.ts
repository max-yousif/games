import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('vragenset kiezen: filteren op jaar én vak; het vak wordt onthouden', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/spelen');
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.getByRole('button', { name: 'Zonder klas', exact: true }).click();
  const algebra = page.getByRole('button', { name: /^Algebra: merkwaardige producten/ });
  const python = page.getByRole('button', { name: /^Python basis/ });
  await expect(algebra).toBeVisible();
  await expect(python).toBeVisible();

  // Enkel Python.
  const vak = page.getByRole('group', { name: 'Vak' });
  await vak.getByRole('button', { name: /Python/ }).click();
  await expect(python).toBeVisible();
  await expect(algebra).toHaveCount(0);
  // Samen met een jaar: Python is voor het 4e jaar, niet voor het 3e.
  await page.getByRole('group', { name: 'Leerjaar' }).getByRole('button', { name: '3e jaar' }).click();
  await expect(python).toHaveCount(0);
  await expect(page.getByText('Geen vragenset voor dit jaar en vak.')).toBeVisible();
  await page.getByRole('group', { name: 'Leerjaar' }).getByRole('button', { name: '4e jaar' }).click();
  await expect(python).toBeVisible();

  // Het vak blijft gekozen bij een volgend spel.
  await page.reload();
  await page.goto('#/spelen');
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.getByRole('button', { name: 'Zonder klas', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Vak' }).getByRole('button', { name: /Python/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(algebra).toHaveCount(0);
  await page.getByRole('group', { name: 'Vak' }).getByRole('button', { name: 'Alle vakken' }).click();
  await expect(algebra).toBeVisible();
  controleer();
});
