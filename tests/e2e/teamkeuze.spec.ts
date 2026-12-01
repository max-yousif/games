import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, openVragenset, startLive } from './helpers';

async function klasVan4(page: Page) {
  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('4K');
  await page.getByPlaceholder(/Peeters Anna/).fill('Peeters Anna\nClaes Bert\nWouters Cas\nJanssens Chloé');
  await page.getByRole('radio', { name: 'Achternaam Voornaam' }).check();
  await page.getByRole('button', { name: '✓ 4 leerlingen toevoegen' }).click();
  await expect(page.getByRole('heading', { name: 'Leerlingen (4)' })).toBeVisible();
  await openVragenset(page, 'teambord-set.json');
}

test('quizbord op de laptops: leerlingen kiezen zelf een team tot het volzet is, de rest willekeurig', async ({ page }) => {
  test.setTimeout(90_000);
  const controleer = geenFouten(page);
  await klasVan4(page);
  await kiesSpel(page, 'Teams op de laptops (test)', 'Quizbord');
  await page.getByRole('button', { name: '💻 Op de laptops' }).click();
  await page.getByRole('button', { name: '🙋 Leerlingen kiezen zelf' }).click();
  const code = await startLive(page);
  const [anna, bert, cas, chloe] = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé')];
  await page.getByRole('button', { name: /Teams kiezen \(4 spelers\)/ }).click();
  await expect(page.getByText('Kies je team op je laptop')).toBeVisible();

  // Anna en Bert kiezen Team Blauw: dan is het volzet (2 per team).
  await anna.locator('[data-team-knop="0"]').click();
  await expect(anna.locator('[data-gekozen]')).toContainText('Team Blauw');
  await bert.locator('[data-team-knop="0"]').click();
  await expect(bert.locator('[data-gekozen]')).toContainText('Anna');
  await expect(cas.locator('[data-team-knop="0"]')).toBeDisabled();
  await expect(cas.locator('[data-team-knop="0"]')).toContainText('volzet');
  await cas.locator('[data-team-knop="1"]').click();
  await expect(cas.locator('[data-gekozen]')).toContainText('Team Rood');
  if (process.env.SCHERMAFDRUK) await chloe.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-leerling.png') });
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });

  // Chloé twijfelt: de leerkracht vult de rest aan.
  await expect(page.locator('[data-zonder-team]')).toContainText('Chloé');
  await page.getByRole('button', { name: '🎲 Vul de rest random aan' }).click();
  await expect(chloe.locator('[data-gekozen]')).toContainText('Team Rood');
  await page.getByRole('button', { name: '▶ Start' }).click();

  // Het spel loopt met die teams: een lid van Team Blauw kiest het eerste vak.
  for (const p of [anna, bert]) await expect(p.locator('[data-mijn-team]')).toContainText('Team Blauw');
  for (const p of [cas, chloe]) await expect(p.locator('[data-mijn-team]')).toContainText('Team Rood');
  await expect(page.locator('[data-kiezer]')).toContainText(/Anna|Bert/);
  controleer();
});

test('touwtrekken: leerlingen kiezen zelf een team, de rest willekeurig, dan de eerste ronde', async ({ page }) => {
  test.setTimeout(90_000);
  const controleer = geenFouten(page);
  await klasVan4(page);
  await kiesSpel(page, 'Teams op de laptops (test)', 'Touwtrekken');
  await page.getByLabel('Groepjes van').selectOption('2');
  await page.getByRole('button', { name: '🙋 Leerlingen kiezen zelf' }).click();
  const code = await startLive(page);
  const [anna, bert, cas, chloe] = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé')];
  await page.getByRole('button', { name: /Teams kiezen \(4 spelers\)/ }).click();
  await expect(page.getByText('Kies je team op je laptop')).toBeVisible();

  await anna.locator('[data-team-knop="1"]').click();
  await expect(anna.locator('[data-gekozen]')).toContainText('Team Blauw');
  await cas.locator('[data-team-knop="1"]').click();
  await expect(cas.locator('[data-gekozen]')).toContainText('Anna');
  await expect(bert.locator('[data-team-knop="1"]')).toBeDisabled();
  await bert.locator('[data-team-knop="0"]').click();
  await expect(bert.locator('[data-gekozen]')).toContainText('Team Rood');
  await expect(page.locator('[data-keuze-team="1"]')).toContainText('2/2');

  // Starten vult de rest aan: Chloé komt bij Bert.
  await page.getByRole('button', { name: '▶ Start de eerste ronde' }).click();
  await expect(page.getByText('Ronde 1 / 1')).toBeVisible();
  await expect(chloe.locator('[data-mijn-team]')).toContainText('Team Rood');
  await expect(anna.locator('[data-mijn-team]')).toContainText('Team Blauw');
  // En meteen een vraag.
  await expect(chloe.getByLabel('Je antwoord')).toBeVisible();
  controleer();
});

test('bom op de laptops: zelf gekozen teams, dan de lont aansteken', async ({ page }) => {
  test.setTimeout(90_000);
  const controleer = geenFouten(page);
  await klasVan4(page);
  await kiesSpel(page, 'Teams op de laptops (test)', 'Bom doorgeven');
  await page.getByRole('button', { name: '💻 Op de laptops' }).click();
  await page.getByRole('button', { name: '🙋 Leerlingen kiezen zelf' }).click();
  const code = await startLive(page);
  const [anna, bert, cas, chloe] = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé')];
  await page.getByRole('button', { name: /Teams kiezen \(4 spelers\)/ }).click();
  await chloe.locator('[data-team-knop="0"]').click();
  await expect(chloe.locator('[data-gekozen]')).toContainText('Team Blauw');
  await page.getByRole('button', { name: '▶ Start' }).click();
  // Na de start: terug naar het wachtscherm tot de lont brandt, dan krijgt Team Blauw (met Chloé) de vraag.
  await expect(chloe.locator('[data-gekozen]')).toBeHidden();
  await page.getByRole('button', { name: /Steek de lont aan/ }).click();
  await expect(chloe.locator('[data-beurt]')).toContainText('het eerste antwoord van je team telt');
  const teams = await Promise.all([anna, bert, cas].map(async (p) => (await p.locator('[data-mijn-team]').textContent())!.trim()));
  expect(teams.filter((t) => t === 'Team Blauw')).toHaveLength(1);
  controleer();
});
