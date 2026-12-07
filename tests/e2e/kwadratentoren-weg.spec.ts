import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive } from './helpers';

async function antwoord(p: Page, tekst: string, platform: number) {
  await p.getByLabel('Je antwoord').fill(tekst);
  await p.getByRole('button', { name: 'Versturen' }).click();
  await expect(p.locator('[data-platform-nu]')).toHaveText(`Platform ${platform}`);
}

/** Het tabblad verlaten en na zoveel ms terugkeren (de klok van de pagina springt vooruit). */
async function weg(p: Page, ms: number) {
  await p.evaluate((ms) => {
    const zet = (v: 'hidden' | 'visible') => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    zet('hidden');
    const echt = Date.now.bind(Date);
    const sprong = echt() + ms;
    Date.now = () => Math.max(echt(), sprong);
    zet('visible');
  }, ms);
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
  await weg(anna, 2000);
  await expect(anna.locator('[data-weg]')).toHaveCount(0);

  // Langer dan 5 s weg: de melding en 5 platformen terug (ook onder checkpoint 4).
  await weg(anna, 6000);
  await expect(anna.locator('[data-weg]')).toContainText('EY, TIS HIER TE DOEN!');
  await expect(anna.locator('[data-weg]')).toContainText('−5');
  await expect(anna.locator('[data-platform-nu]')).toHaveText('Platform 1');
  await expect(page.locator('[data-nieuws]')).toContainText('Anna verliet het spel');
  await expect(page.locator('[data-platform="1"]')).toContainText('🙈1');
  // Wegklikken en verder spelen.
  await anna.locator('[data-weg]').click();
  await antwoord(anna, '4', 2);
  controleer();
});
