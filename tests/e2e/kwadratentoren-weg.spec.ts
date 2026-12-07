import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive, verlaat } from './helpers';

async function antwoord(p: Page, tekst: string, platform: number) {
  await p.getByLabel('Je antwoord').fill(tekst);
  await p.getByRole('button', { name: 'Versturen' }).click();
  await expect(p.locator('[data-platform-nu]')).toHaveText(`Platform ${platform}`);
}

test('kwadratentoren: wie het spel langer dan 5 s verlaat, gaat 5 platformen terug', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '5K', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Kwadratentoren');
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  await page.getByRole('button', { name: /Start de Kwadratentoren/ }).click();
  for (const h of [1, 2, 3, 4, 5, 6]) await antwoord(anna, '4', h);

  // Even weg (2 s): niets aan de hand.
  await verlaat(anna, 2000);
  await expect(anna.locator('[data-weg]')).toHaveCount(0);

  // Langer dan 5 s weg: de melding, en op het bord de vraag aan de leerkracht. Geen straf: niets.
  await verlaat(anna, 6000);
  await expect(anna.locator('[data-weg]')).toContainText('De leerkracht beslist over je straf');
  const beslis = page.locator('[data-weg-beslis]');
  await expect(beslis).toContainText('Anna verliet het spel');
  await beslis.getByRole('button', { name: 'Geen straf' }).click();
  await expect(beslis).toHaveCount(0);
  await anna.locator('[data-weg]').click();
  await expect(anna.locator('[data-platform-nu]')).toHaveText('Platform 6');

  // Opnieuw weg, nu met straf: 5 platformen terug (ook onder checkpoint 4).
  await verlaat(anna, 6000);
  await beslis.getByRole('button', { name: 'Straf geven' }).click();
  await expect(anna.locator('[data-weg]')).toContainText('−5');
  await expect(anna.locator('[data-platform-nu]')).toHaveText('Platform 1');
  await expect(page.locator('[data-nieuws]')).toContainText('Anna verliet het spel');
  await expect(page.locator('[data-platform="1"]')).toContainText('🙈1');
  // Wegklikken en verder spelen.
  await anna.locator('[data-weg]').click();
  await antwoord(anna, '4', 2);
  controleer();
});
