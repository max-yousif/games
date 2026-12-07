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
  // De tweede fout kost een wortel (tegen gokken): 7 + 2 − 1 = 8.
  await expect(anna.locator('[data-feedback]')).toContainText('−1 wortel');
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 8');

  // De winkel groeit mee: na checkpoint 4 de kapsels erbij (nieuw), de laurierkrans nog niet.
  await expect(anna.locator('[data-item="haar-krullen"]')).toBeVisible();
  await expect(anna.locator('[data-item="hoed-laurier"]')).toHaveCount(0);
  await expect(anna.locator('[data-item="dans-sinus"]')).toHaveCount(0);
  await expect(anna.locator('[data-volgend-niveau]')).toContainText('checkpoint 9');
  // Een π-hoed kopen (3 wortels) en meteen dragen.
  await anna.locator('[data-item="hoed-pi"]').click();
  await expect(anna.locator('[data-item="hoed-pi"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 5');

  // Een titel onder de naam, ook op het bord.
  await anna.locator('[data-item="titel-strijdig"]').click();
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 3');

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

  // Bert ziet wie er net boven hem staat.
  await expect(bert.locator('[data-boven]')).toContainText('Nog 4 tot Anna');

  // Naar checkpoint 9: het 5e juiste antwoord op rij geeft een wortel extra (3 + 4 + 1 + 1 + 3 = 12).
  for (const h of [5, 6, 7, 8, 9]) await antwoord(anna, '4', h);
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 12');
  await expect(anna.locator('[data-reeks]')).toContainText('5 op rij');
  // Nieuw niveau in de winkel: dansjes en (dure) checkpoint-geluiden.
  await expect(anna.locator('[data-nieuw-niveau]')).toBeVisible();
  await anna.locator('[data-item="dans-sinus"]').click();
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 9');

  // Naar checkpoint 16: dansen (ook op het bord), de reeks (🔥) en het nieuws.
  for (const h of [10, 11, 12, 13, 14, 15, 16]) await antwoord(anna, '4', h);
  await expect(page.locator('[data-platform="16"] svg.dans-sinus')).toBeVisible();
  await expect(anna.locator('[data-klimmer] svg.dans-sinus')).toBeVisible();
  await expect(page.locator('[data-nieuws]')).toContainText('Anna haalde checkpoint 16 = 4²!');
  await expect(page.locator('[data-platform="16"]')).toContainText('🔥');
  // 9 + 6 × 2 (met reeks) + 1 + 1 + 4 (checkpoint 16) = 27; een checkpoint-geluid kopen (10).
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 27');
  await anna.locator('[data-item="geluid-kwak"]').click();
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 17');
  await expect(page.locator('[data-nieuws]')).toContainText('Anna kocht 🦆 Kwak');

  // Een gouden minuut (met de knop): alle wortels dubbel, ook op de laptop te zien.
  await page.locator('[data-goud-knop]').click();
  await expect(page.locator('[data-goud]')).toBeVisible();
  await expect(anna.locator('[data-goud]')).toBeVisible();
  await antwoord(anna, '4', 17);
  await expect(anna.locator('[data-munten]')).toHaveText('🥕 21');
  await expect(anna.locator('[data-feedback]')).toContainText('+4 wortels ⭐');
  if (process.env.SCHERMAFDRUK) {
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-goud-bord.png') });
    await anna.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-goud-leerling.png') });
  }

  await page.getByRole('button', { name: /Beëindigen/ }).click();
  await bevestig(page);
  await expect(page.locator('[data-eindstand] tr').nth(1)).toContainText('Anna');
  // Score = juist min 1 per 2 foute antwoorden.
  await expect(page.locator('[data-eindstand] th').last()).toHaveText('Score');
  const cellen = await page.locator('[data-eindstand] tr').nth(1).locator('td').allTextContents();
  const [juist, fout, score] = cellen.slice(-3).map(Number);
  expect(score).toBe(juist - Math.floor(fout / 2));
  await expect(anna.getByText(/Je staat bovenaan/)).toBeVisible();
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  controleer();
});
