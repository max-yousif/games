import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, openVragenset, startLive } from './helpers';

const VOOR = ['Anna', 'Bert', 'Cas', 'Daan', 'Emma', 'Fien'];

async function antwoord(p: Page, tekst: string) {
  const veld = p.getByLabel('Je antwoord');
  await expect(veld).toBeVisible();
  await veld.fill(tekst);
  await veld.press('Enter');
}

/** Per team de laptops, en welke teams nu een duel spelen (de rest rust). */
async function overzicht(laptops: Page[]) {
  const teams: Record<string, Page[]> = {};
  for (const p of laptops) (teams[(await p.locator('[data-mijn-team]').textContent())!.trim()] ??= []).push(p);
  const spelen: string[] = [];
  const rusten: string[] = [];
  for (const [naam, ps] of Object.entries(teams)) {
    await expect(ps[0].locator('[data-touw]').or(ps[0].getByText('rust deze ronde'))).toBeVisible();
    ((await ps[0].getByText('rust deze ronde').isVisible()) ? rusten : spelen).push(naam);
  }
  return { teams, spelen, rusten };
}

test('touwtrekken: drie teams, drie rondes met telkens een ander duel en een rustend team, winst, tijd om, gelijkspel, herladen', async ({ page }) => {
  test.setTimeout(240_000);
  const controleer = geenFouten(page);
  // De klok van het bord kunnen we vooruitzetten (een ronde duurt minstens 2 minuten).
  await page.clock.install();
  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('6C');
  await page.getByPlaceholder(/Peeters Anna/).fill(VOOR.map((v) => `Janssens ${v}`).join('\n'));
  await page.getByRole('radio', { name: 'Achternaam Voornaam' }).check();
  await page.getByRole('button', { name: '✓ 6 leerlingen toevoegen' }).click();
  await expect(page.getByRole('heading', { name: 'Leerlingen (6)' })).toBeVisible();
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Touwtrekken');
  await page.getByLabel('Groepjes van').selectOption('2');
  await page.getByLabel('Tijd per ronde').selectOption('120');
  const code = await startLive(page);
  const laptops: Page[] = [];
  for (const v of VOOR) laptops.push(await leerling(page, code, v));
  await page.getByRole('button', { name: /Start Touwtrekken \(6 spelers\)/ }).click();

  // 3 teams van 2: 3 rondes, telkens één duel en één team dat rust.
  await expect(page.getByText('Ronde 1 / 3')).toBeVisible();
  for (const p of laptops) await expect(p.locator('[data-mijn-team]')).toBeVisible();
  const r1 = await overzicht(laptops);
  expect(Object.keys(r1.teams)).toHaveLength(3);
  expect(r1.spelen).toHaveLength(2);
  expect(r1.rusten).toHaveLength(1);
  await expect(page.getByText(`Rust: ${r1.rusten[0]}`)).toBeVisible();
  const paren = new Set([r1.spelen.sort().join('-')]);

  // Ronde 1: het eerste team antwoordt telkens juist en wint met voorsprong.
  const [w1, v1] = r1.spelen;
  for (let i = 0; i < 20; i++) {
    const p = r1.teams[w1][i % 2];
    const uitslag = p.locator('[data-duel-uitslag]');
    await expect(p.getByLabel('Je antwoord').or(uitslag)).toBeVisible();
    if (await uitslag.isVisible()) break;
    // Het duel kan net beslist zijn (de uitslag komt iets later dan het laatste juiste antwoord).
    const veld = p.getByLabel('Je antwoord');
    const gelukt = await veld.fill('4', { timeout: 2000 }).then(() => veld.press('Enter', { timeout: 2000 })).then(() => true, () => false);
    if (!gelukt) continue;
    await expect(p.locator('[data-feedback]', { hasText: 'Juist!' }).or(uitslag)).toBeVisible();
  }
  await expect(r1.teams[v1][0].locator('[data-duel-uitslag]')).toContainText('Verloren');
  await expect(page.locator('[data-stand]')).toBeVisible();
  await expect(page.locator('[data-stand] tr', { hasText: w1 })).toContainText('2');

  // Ronde 2 (na herladen van het bord): een ander duel; 2 juist tegen 1 fout, dan is de tijd om.
  await page.getByRole('button', { name: 'Volgende ronde ▶' }).click();
  await expect(page.getByText('Ronde 2 / 3')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Ronde 2 / 3')).toBeVisible();
  const r2 = await overzicht(laptops);
  expect(r2.rusten).toHaveLength(1);
  expect(r2.rusten[0]).not.toBe(r1.rusten[0]);
  expect(paren.has(r2.spelen.sort().join('-'))).toBe(false);
  paren.add(r2.spelen.sort().join('-'));
  const [a2, b2] = r2.spelen;
  await antwoord(r2.teams[a2][0], '4');
  await expect(r2.teams[a2][0].locator('[data-feedback]')).toContainText('Juist!');
  await antwoord(r2.teams[a2][1], '4');
  await expect(r2.teams[a2][1].locator('[data-feedback]')).toContainText('Juist!');
  await antwoord(r2.teams[b2][0], '7');
  await expect(r2.teams[b2][0].locator('[data-feedback]')).toContainText('Juist was: 4');
  await page.clock.fastForward(125_000);
  await expect(page.locator('[data-stand]')).toBeVisible();
  await expect(r2.teams[a2][0].locator('[data-duel-uitslag]')).toContainText('Gewonnen!');
  await expect(r2.teams[b2][1].locator('[data-duel-uitslag]')).toContainText('Verloren');

  // Ronde 3: het laatste paar; niemand trekt: gelijkspel bij tijd om.
  await page.getByRole('button', { name: 'Volgende ronde ▶' }).click();
  await expect(page.getByText('Ronde 3 / 3')).toBeVisible();
  const r3 = await overzicht(laptops);
  expect(paren.has(r3.spelen.sort().join('-'))).toBe(false);
  // Elk team rustte één keer.
  expect(new Set([r1.rusten[0], r2.rusten[0], r3.rusten[0]]).size).toBe(3);
  await page.clock.fastForward(125_000);
  await expect(r3.teams[r3.spelen[0]][0].locator('[data-duel-uitslag]')).toContainText('Gelijkspel');
  await expect(page.getByText('Gelijkspel', { exact: true })).toBeVisible();

  // Eindstand: punten 2 per winst, 1 per gelijk.
  await page.getByRole('button', { name: '🏁 Eindstand' }).click();
  const rijen = page.locator('[data-eindstand] li');
  await expect(rijen).toHaveCount(3);
  const punten = await rijen.locator('span.font-mono').allTextContents();
  expect(punten.map((p) => parseInt(p, 10)).reduce((x, y) => x + y, 0)).toBe(2 + 2 + 2);
  for (const ps of Object.values(r1.teams)) await expect(ps[0].getByText(/Jouw team: plaats \d/)).toBeVisible();
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  // Na het bewaren gaat de site zelf naar de startpagina; pas daarna naar de resultaten.
  await expect(page.getByRole('heading', { name: 'Klasspelen' })).toBeVisible();
  await page.goto('#/resultaten');
  await expect(page.getByText('Teams op de laptops').first()).toBeVisible();
  controleer();
});
