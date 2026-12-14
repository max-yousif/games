import { expect, test, type Page } from '@playwright/test';
import { bevestig, geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive, verlaat } from './helpers';

/** De gsm van de leerkracht: een ander tabblad met de afstandsbediening (demo-server). */
async function gsm(page: Page): Promise<Page> {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('#/afstand?demo=1');
  await expect(p.locator('[data-afstand]')).toBeVisible();
  return p;
}

test('afstandsbediening: quiz starten, pauzeren, antwoord tonen, goedkeuren en verder', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '5K', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Live quiz');
  await page.getByLabel('Vragen in willekeurige volgorde').uncheck();
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');

  const tel = await gsm(page);
  const controleerTel = geenFouten(tel);
  await expect(tel.locator('[data-afstand]')).toContainText('Wachtzaal');
  await expect(tel.locator('[data-afstand]')).toContainText('1 leerling verbonden');
  // In de wachtzaal kan je nog niet pauzeren.
  await expect(tel.getByRole('button', { name: '⏸ Pauze' })).toHaveCount(0);
  await tel.getByRole('button', { name: 'Start de quiz' }).click();
  await expect(page.getByText('Vraag 1 / ')).toBeVisible();
  await expect(tel.locator('[data-afstand]')).toContainText('hoeveel is 2+2');

  // Pauze: alle laptops en het bord staan stil, tot "Verder".
  await tel.getByRole('button', { name: '⏸ Pauze' }).click();
  await expect(anna.locator('[data-pauze]')).toBeVisible();
  await expect(page.locator('[data-pauze-bord]')).toBeVisible();
  if (process.env.SCHERMAFDRUK) await anna.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-laptop.png') });
  await tel.getByRole('button', { name: '▶ Verder' }).click();
  await expect(anna.locator('[data-pauze]')).toHaveCount(0);
  await expect(page.locator('[data-pauze-bord]')).toHaveCount(0);

  // Ook op het bord zelf: pauze en verder.
  await page.getByRole('button', { name: '⏸ Pauze' }).click();
  await expect(anna.locator('[data-pauze]')).toBeVisible();
  await page.locator('[data-pauze-bord]').getByRole('button', { name: '▶ Verder' }).click();
  await expect(anna.locator('[data-pauze]')).toHaveCount(0);

  await anna.getByLabel('Je antwoord').fill('5');
  await anna.getByRole('button', { name: 'Versturen' }).click();
  // Iedereen antwoordde: het bord toont het antwoord vanzelf. Het afwijkende antwoord toch goedkeuren.
  const rij = tel.locator('[data-afstand-rij]', { hasText: '1× 5' });
  await expect(rij).toContainText('❌');
  if (process.env.SCHERMAFDRUK) await tel.screenshot({ path: process.env.SCHERMAFDRUK });
  await rij.getByRole('button', { name: '✓' }).click();
  await expect(rij).toContainText('✅');
  await expect(page.getByText('1 van 1 juist')).toBeVisible();

  // Tussenstand en volgende vraag.
  await tel.getByRole('button', { name: '📊 Tussenstand' }).click();
  await expect(tel.getByRole('button', { name: '← Terug naar het antwoord' })).toBeVisible();
  await tel.getByRole('button', { name: 'Volgende vraag ▶' }).click();
  await expect(page.getByText('Vraag 2 / ')).toBeVisible();

  // Beëindigen vraagt eerst een bevestiging op de gsm.
  await tel.getByRole('button', { name: 'Toon antwoord' }).click();
  await tel.getByRole('button', { name: '⏹ Nu stoppen' }).click();
  await bevestig(tel);
  await expect(page.getByRole('button', { name: '💾 Resultaten bewaren' })).toBeVisible();
  await expect(tel.getByRole('button', { name: '⏸ Pauze' })).toHaveCount(0);
  controleer();
  controleerTel();
});

test('afstandsbediening: kwadratentoren met gouden minuut en straffen', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '5K', ['Peeters Anna', 'Claes Bert']);
  await page.goto('#/sets');
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Kwadratentoren');
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  const tel = await gsm(page);
  await tel.getByRole('button', { name: 'Start de Kwadratentoren' }).click();
  await expect(tel.locator('[data-afstand]')).toContainText('⏱');

  await tel.getByRole('button', { name: '⭐ Gouden minuut' }).click();
  await expect(page.locator('[data-goud]')).toBeVisible();
  await expect(tel.locator('[data-afstand]')).toContainText('⭐ Gouden minuut');

  // Anna verlaat het spel: op de gsm beslissen.
  await verlaat(anna, 6000);
  const rij = tel.locator('[data-afstand-rij]', { hasText: 'Anna' });
  await expect(rij).toContainText('platformen?');
  await rij.getByRole('button', { name: 'Geen straf' }).click();
  await expect(rij).toHaveCount(0);
  await expect(page.locator('[data-weg-beslis]')).toHaveCount(0);

  // Pauze in een spel in eigen tempo.
  await tel.getByRole('button', { name: '⏸ Pauze' }).click();
  await expect(anna.locator('[data-pauze]')).toBeVisible();
  await expect(anna.getByLabel('Je antwoord')).not.toBeFocused();
  await tel.getByRole('button', { name: '▶ Verder' }).click();
  await expect(anna.locator('[data-pauze]')).toHaveCount(0);
  controleer();
});
