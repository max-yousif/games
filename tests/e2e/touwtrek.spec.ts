import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, openVragenset, startLive } from './helpers';

async function antwoord(p: Page, tekst: string) {
  const veld = p.getByLabel('Je antwoord');
  await veld.fill(tekst);
  await veld.press('Enter');
}

test('touwtrekken: teams van 2, juist trekt, fout trekt terug, winnen met voorsprong', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('5D');
  await page.getByPlaceholder(/Peeters Anna/).fill('Peeters Anna\nClaes Bert\nWouters Cas\nJanssens Chloé');
  await page.getByRole('radio', { name: 'Achternaam Voornaam' }).check();
  await page.getByRole('button', { name: '✓ 4 leerlingen toevoegen' }).click();
  await expect(page.getByRole('heading', { name: 'Leerlingen (4)' })).toBeVisible();
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Touwtrekken');
  await page.getByLabel('Groepjes van').selectOption('2');
  const code = await startLive(page);
  const laptops = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé')];
  await page.getByRole('button', { name: /Start Touwtrekken \(4 spelers\)/ }).click();

  // Twee teams van 2, één duel.
  await expect(page.getByText('Ronde 1 / 1')).toBeVisible();
  await expect(page.locator('[data-duel]')).toHaveCount(1);
  for (const p of laptops) await expect(p.locator('[data-mijn-team]')).toBeVisible();
  const teams: Record<string, Page[]> = {};
  for (const p of laptops) (teams[(await p.locator('[data-mijn-team]').textContent())!.trim()] ??= []).push(p);
  const [eerste, tweede] = Object.values(teams);
  expect(eerste).toHaveLength(2);
  expect(tweede).toHaveLength(2);

  // Fout: het touw schuift naar de tegenstander, en het juiste antwoord verschijnt.
  await antwoord(tweede[0], '5');
  await expect(tweede[0].locator('[data-feedback]')).toContainText('Juist was: 4');
  await expect(tweede[0].locator('[data-touw]')).toHaveAttribute('data-touw', '-3');
  if (process.env.SCHERMAFDRUK) await tweede[0].screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-leerling.png') });

  // Het eerste team antwoordt telkens juist: na genoeg voorsprong wint het meteen.
  for (let i = 0; i < 20; i++) {
    const p = eerste[i % 2];
    const uitslag = p.locator('[data-duel-uitslag]');
    await expect(p.getByLabel('Je antwoord').or(uitslag)).toBeVisible();
    if (await uitslag.isVisible()) break;
    const touw = await p.locator('[data-touw]').getAttribute('data-touw');
    await antwoord(p, '4');
    await expect(p.locator('[data-feedback]', { hasText: 'Juist!' }).or(uitslag)).toBeVisible();
    // Pas verder als het bord het touw verschoof (of het duel besliste): anders kan het duel
    // net gewonnen zijn terwijl de test al een volgend antwoord typt.
    await expect(p.locator(`[data-touw]:not([data-touw="${touw}"])`).or(uitslag).first()).toBeVisible();
  }
  await expect(eerste[0].locator('[data-duel-uitslag]')).toContainText('Gewonnen!');
  await expect(tweede[1].locator('[data-duel-uitslag]')).toContainText('Verloren');
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });

  // Alle duels beslist: de stand, dan de eindstand.
  await expect(page.locator('[data-stand]')).toBeVisible();
  await page.getByRole('button', { name: '🏁 Eindstand' }).click();
  await expect(page.locator('[data-eindstand] li').first()).toContainText('2 ptn');
  await expect(eerste[1].getByText('Jouw team: plaats 1')).toBeVisible();
  await page.getByRole('button', { name: /Afsluiten \(niet bewaren\)/ }).click();
  controleer();
});
