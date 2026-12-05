import { expect, test, type Page } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, openVragenset, startLive } from './helpers';

async function klasVan4(page: Page) {
  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('4V');
  await page.getByPlaceholder(/Peeters Anna/).fill('Peeters Anna\nClaes Bert\nWouters Cas\nJanssens Chloé');
  await page.getByRole('radio', { name: 'Achternaam Voornaam' }).check();
  await page.getByRole('button', { name: '✓ 4 leerlingen toevoegen' }).click();
  await expect(page.getByRole('heading', { name: 'Leerlingen (4)' })).toBeVisible();
  await openVragenset(page, 'teambord-set.json');
}

async function antwoord(p: Page, tekst: string) {
  await p.getByLabel('Je antwoord').fill(tekst);
  await p.getByRole('button', { name: 'Versturen' }).click();
}

test('vier op een rij in groepjes: de meerderheid beslist, een teamlid kiest de kolom, vier op een rij wint', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await klasVan4(page);
  await kiesSpel(page, 'Teams op de laptops (test)', 'Vier op een rij');
  await page.locator('#viergroep').selectOption('2');
  const code = await startLive(page);
  const spelers = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé')];
  await page.getByRole('button', { name: /Start Vier op een rij/ }).click();
  await expect(page.locator('[data-bord]')).toHaveCount(1);

  // Wie begint: het team dat de vraag krijgt.
  const teams = await Promise.all(spelers.map(async (p) => (await p.locator('[data-mijn-team]').textContent())!.replace(/^[^A-Za-z]+/, '').trim()));
  const status = (await page.locator('[data-bord-status]').textContent())!;
  const beginTeam = teams.find((t) => status.includes(t))!;
  const a = spelers.filter((_, i) => teams[i] === beginTeam);
  const b = spelers.filter((_, i) => teams[i] !== beginTeam);
  expect(a).toHaveLength(2);
  await expect(b[0].getByText('is aan de beurt')).toBeVisible();

  for (let zet = 0; zet < 4; zet++) {
    // Team a: allebei juist, één kiest kolom 4.
    for (const p of a) await antwoord(p, '4');
    await expect(a[1].locator('[data-kies-kolom]')).toBeVisible();
    // Ook voor schermlezers.
    await expect(a[1].locator('[data-aankondiging]')).toContainText('Kies een kolom');
    await a[zet % 2].locator('[data-kolom="3"]').click();
    if (zet === 3) break;
    // Het bord van de leerkracht herladen: het spel gaat gewoon verder.
    if (zet === 1) {
      await page.reload();
      await expect(page.locator('[data-bord]')).toHaveCount(1);
    }
    // Team b: één fout → de meerderheid (van 2) is niet juist; de foute leerling ziet het juiste antwoord.
    await antwoord(b[0], '4');
    await antwoord(b[1], '5');
    await expect(b[1].locator('[data-feedback]')).toContainText('Juist was');
    await expect(b[1].locator('[data-aankondiging]')).toContainText('Je antwoord was fout. Juist was 4.');
    await expect(b[0].locator('[data-team-uitslag]')).toContainText('1 van 2 juist ✗');
  }

  await expect(page.locator('[data-bord-status]')).toContainText(`🏆 ${beginTeam} wint!`);
  await expect(a[0].locator('[data-duel-uitslag]')).toContainText('Gewonnen');
  // Schijven: kleur én symbool van het team.
  await expect(page.locator('[data-schijf]')).toHaveCount(4);
  await expect(page.locator('[data-schijf]').first()).toHaveText(/^[●▲■◆★♥✚⬢▼♣♠☀✿☾⚑]$/);
  await expect(b[0].locator('[data-duel-uitslag]')).toContainText('Verloren');
  if (process.env.SCHERMAFDRUK) {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });
    await a[0].screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-leerling.png') });
  }
  // Eén ronde (2 teams): dan de eindstand.
  await page.getByRole('button', { name: '🏁 Eindstand' }).click();
  await expect(page.getByRole('heading', { name: `${beginTeam} wint!` })).toBeVisible();
  await expect(a[0].getByText('Jouw team: plaats 1')).toBeVisible();
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  controleer();
});
