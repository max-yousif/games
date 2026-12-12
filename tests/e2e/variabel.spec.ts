import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive } from './helpers';

/** De twee getallen uit "hoeveel is 37 + 48?" op het scherm. */
async function som(p: Page): Promise<number> {
  await expect(p.locator('body')).toContainText(/hoeveel is \d+ \+ \d+\?/);
  const tekst = (await p.locator('body').textContent()) ?? '';
  const m = /hoeveel is (\d+) \+ (\d+)\?/.exec(tekst);
  expect(m, `geen som in: ${tekst.slice(0, 200)}`).not.toBeNull();
  expect(tekst).not.toContain('{{');
  return Number(m![1]) + Number(m![2]);
}

test('variabele vragen in eigen tempo: elke leerling eigen getallen, juist nagekeken', async ({ page }) => {
  test.setTimeout(90_000);
  const controleer = geenFouten(page);
  await maakKlas(page, '4V', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'variabel-set.json');
  await kiesSpel(page, 'Variabele getallen (test)', 'Kwadratentoren');
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  const bert = await leerling(page, code, 'Bert');
  await page.getByRole('button', { name: /Start de Kwadratentoren/ }).click();

  for (const p of [anna, bert]) {
    // Juist met de eigen getallen: een platform hoger.
    await expect(p.getByLabel('Je antwoord')).toBeVisible();
    await p.getByLabel('Je antwoord').fill(String(await som(p)));
    await p.getByRole('button', { name: 'Versturen' }).click();
    await expect(p.locator('[data-platform-nu]')).toHaveText('Platform 1');
    // Fout: het juiste antwoord is de som van de eigen getallen (van de nieuwe vraag).
    await expect(p.getByLabel('Je antwoord')).toHaveValue('');
    const juist = await som(p);
    await p.getByLabel('Je antwoord').fill(String(juist + 1));
    await p.getByRole('button', { name: 'Versturen' }).click();
    await expect(p.locator('[data-feedback]')).toContainText(`Juist was`);
    await expect(p.locator('[data-feedback]')).toContainText(String(juist));
  }
  controleer();
});

test('variabele vragen in een quiz: één versie voor de hele klas, op het bord en op de laptop', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '4W', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'variabel-set.json');
  await kiesSpel(page, 'Variabele getallen (test)', 'Live quiz');
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  await page.getByRole('button', { name: /Start de quiz \(1 speler\)/ }).click();
  const opBord = await som(page);
  expect(await som(anna)).toBe(opBord);
  await anna.getByLabel('Je antwoord').fill(String(opBord));
  await anna.getByRole('button', { name: 'Versturen' }).click();
  await expect(anna.getByText(/Juist! \+\d+/)).toBeVisible();
  controleer();
});
