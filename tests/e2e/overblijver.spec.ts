import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive } from './helpers';

async function antwoord(p: Page, tekst: string) {
  await p.getByLabel('Je antwoord').fill(tekst);
  await p.getByRole('button', { name: 'Versturen' }).click();
  await expect(p.getByText('Antwoord verstuurd!')).toBeVisible();
}

test('laatste overblijver: fout of niets kost een leven, uitgeschakeld mag oefenen, de laatste wint', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '5O', ['Peeters Anna', 'Claes Bert', 'Wouters Cas']);
  await page.goto('#/sets');
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Laatste overblijver');
  await page.getByLabel('Levens').selectOption('2');
  const code = await startLive(page);
  const [anna, bert, cas] = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas')];
  await page.getByRole('button', { name: /Start Laatste overblijver/ }).click();

  // Vraag 1: Anna juist, Bert fout, Cas antwoordt niet.
  await expect(anna.locator('[data-levens="2"]')).toBeVisible();
  await antwoord(anna, '4');
  await antwoord(bert, '5');
  await page.getByRole('button', { name: 'Toon antwoord' }).click();
  await expect(page.locator('[data-levensuitslag]')).toContainText('Een leven minder: Bert, Cas');
  await expect(bert.locator('[data-levens="1"]')).toBeVisible();
  if (process.env.SCHERMAFDRUK) {
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });
    await bert.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-laptop.png') });
  }

  // Vraag 2: Bert en Cas fout: uitgeschakeld, Anna is de laatste overblijver.
  await page.getByRole('button', { name: 'Volgende vraag ▶' }).click();
  await antwoord(anna, '4');
  await antwoord(bert, '3');
  await antwoord(cas, '3');
  await expect(page.locator('[data-levensuitslag]')).toContainText('Anna is de laatste overblijver!');
  await expect(page.locator('[data-levensuitslag]')).toContainText('Uitgeschakeld: Bert, Cas');
  await expect(cas.locator('[data-uitgeschakeld]')).toBeVisible();
  await page.getByRole('button', { name: '📊 Tussenstand' }).click();
  await expect(page.locator('[data-overblijver="Cas"]')).toContainText('💀');
  await expect(page.locator('[data-overblijver="Anna"] [data-levens="2"]')).toBeVisible();
  if (process.env.SCHERMAFDRUK) {
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-uit.png') });
    await cas.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-cas.png') });
  }

  // Eindstand: Anna bovenaan met haar levens.
  await page.getByRole('button', { name: 'Eindstand 🏆' }).click();
  await expect(page.getByText('❤️❤️', { exact: true })).toBeVisible();
  await expect(anna.getByText('Je eindigde op plaats 1!')).toBeVisible();
  await expect(cas.getByText('Je eindigde op plaats 3!')).toBeVisible();
  controleer();
});
