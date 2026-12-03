import { expect, test, type Page } from '@playwright/test';
import { bevestig, geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive } from './helpers';

async function antwoord(p: Page, tekst: string, platform: number) {
  await p.getByLabel('Je antwoord').fill(tekst);
  await p.getByRole('button', { name: 'Versturen' }).click();
  await expect(p.locator('[data-platform-nu]')).toHaveText(`Platform ${platform}`);
}

test('kwadratentoren: klimmen, checkpoints op de kwadraten, vallen, kleren kopen', async ({ page }) => {
  test.setTimeout(90_000);
  const controleer = geenFouten(page);
  await maakKlas(page, '5K', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Kwadratentoren');
  await expect(page.locator('label:text-is("Wachten na fout antwoord")')).toHaveCount(0);
  await expect(page.getByText(/Maar 4 vragen/)).toBeVisible();
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  const bert = await leerling(page, code, 'Bert');
  await page.getByRole('button', { name: /Start de Kwadratentoren/ }).click();

  // Vier keer juist: platform 4 = 2², een checkpoint. Munten: 4 + 1 (checkpoint 1) + 2 (checkpoint 4).
  for (const h of [1, 2, 3, 4]) await antwoord(anna, '4', h);
  await expect(anna.locator('[data-feedback]')).toContainText('Checkpoint 4 = 2²');
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 7');

  // Fout op een checkpoint: niet lager dan het checkpoint; het juiste antwoord staat erbij.
  await antwoord(anna, '5', 4);
  await expect(anna.locator('[data-feedback]')).toContainText('Juist was');
  // Twee hoger, dan fout: twee terug.
  await antwoord(anna, '4', 5);
  await antwoord(anna, '4', 6);
  await antwoord(anna, '5', 4);

  // Een π-hoed kopen (3 wortels) en meteen dragen; sommige dingen pas vanaf een checkpoint.
  await expect(anna.locator('[data-item="hoed-laurier"]')).toBeDisabled();
  await expect(anna.locator('[data-item="hoed-laurier"]')).toContainText('🔒 vanaf 25');
  await anna.locator('[data-item="hoed-pi"]').click();
  await expect(anna.locator('[data-item="hoed-pi"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 6');

  // Een titel onder de naam, ook op het bord.
  await anna.locator('[data-item="titel-strijdig"]').click();
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 4');

  // Het bord herladen midden in het spel: alles staat er nog, het spel gaat verder.
  await page.reload();
  await expect(page.locator('[data-platform="4"] svg[aria-label="Anna"]')).toBeVisible();

  // Bert één keer fout op de grond: blijft op de grond.
  await antwoord(bert, '5', 0);

  // Het bord: Anna op platform 4, Bert aan de start; Anna bovenaan.
  await expect(page.locator('[data-platform="4"] svg[aria-label="Anna"]')).toBeVisible();
  await expect(page.locator('[data-platform="0"] svg[aria-label="Bert"]')).toBeVisible();
  await expect(page.locator('[data-top] li').first()).toContainText('Anna');
  await expect(page.locator('[data-top] li').first()).toContainText('↯');
  if (process.env.SCHERMAFDRUK) {
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });
    await anna.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-leerling.png') });
  }

  // Een dansje kopen: bij het volgende checkpoint (9 = 3²) danst het poppetje, ook op het bord.
  await anna.locator('[data-item="dans-sinus"]').click();
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 1');
  for (const h of [5, 6, 7, 8, 9]) await antwoord(anna, '4', h);
  await expect(page.locator('[data-platform="9"] svg.dans-sinus')).toBeVisible();
  await expect(anna.locator('[data-klimmer] svg.dans-sinus')).toBeVisible();

  await page.getByRole('button', { name: /Beëindigen/ }).click();
  await bevestig(page);
  await expect(page.locator('[data-eindstand] tr').nth(1)).toContainText('Anna');
  await expect(anna.getByText(/Je staat bovenaan/)).toBeVisible();
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  controleer();
});
