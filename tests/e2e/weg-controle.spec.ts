import { expect, test } from '@playwright/test';
import { geenFouten, kiesSpel, klokVooruit, leerling, maakKlas, openVragenset, startLive, verlaat } from './helpers';

test('spellen in eigen tempo: wie het spel verlaat, moet 30 s wachten (ook na herladen) en staat op het bord', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '4B', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'escape-set.json');
  await kiesSpel(page, 'Ontsnap uit het wiskundelokaal (test)', 'Escape room');
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  const bert = await leerling(page, code, 'Bert');
  await page.getByRole('button', { name: /Start de escape room/ }).click();
  const slot = (p: typeof anna) => p.locator('main button', { hasText: 'Slot 1' });
  await expect(slot(anna)).toBeVisible();

  // Even weg: niets. Langer dan 5 s: het rode scherm met de wachttijd, en een melding op het bord.
  await verlaat(anna, 2000);
  await expect(anna.locator('[data-weg]')).toHaveCount(0);
  await verlaat(anna, 6000);
  await expect(anna.locator('[data-weg]')).toContainText('EY, TIS HIER TE DOEN!');
  await expect(anna.locator('[data-weg]')).toContainText(/\d+ s/);
  await expect(page.locator('[data-weg-bord]')).toContainText('Anna verliet het spel');
  // Bert speelt gewoon verder.
  await expect(bert.locator('[data-weg]')).toHaveCount(0);
  await slot(bert).click();
  await expect(bert.getByRole('button', { name: '← Terug naar de sloten' })).toBeVisible();

  // Herladen helpt niet; na 30 s mag ze verder.
  await anna.reload();
  await expect(anna.locator('[data-weg]')).toBeVisible();
  await klokVooruit(anna, 40_000);
  await expect(anna.locator('[data-weg]')).toHaveCount(0);
  await slot(anna).click();
  await expect(anna.getByRole('button', { name: '← Terug naar de sloten' })).toBeVisible();
  controleer();
});
