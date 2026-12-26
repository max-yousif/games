import { expect, test } from '@playwright/test';
import { bevestig, geenFouten, kiesSpel, klokVooruit, leerling, maakKlas, openVragenset, startLive } from './helpers';

test('pauze: vier op een rij in duels speelt niet verder; beëindigen op de startpagina geeft het eindscherm', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '4P', ['Anna', 'Bert', 'Cas', 'Chloé']);
  await openVragenset(page, 'teambord-set.json');
  await kiesSpel(page, 'Teams op de laptops (test)', 'Vier op een rij');
  await page.locator('#viergroep').selectOption('2');
  const code = await startLive(page);
  const spelers = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé')];
  await page.getByRole('button', { name: /Start Vier op een rij/ }).click();
  await expect(spelers[0].locator('[data-mijn-team]')).toBeVisible();
  const bord = () => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('games.v1.sessies')!).at(-1).live.vierduel.borden[0];
    return `${s.stap} ${s.beurt} ${s.fase}`;
  });
  await page.waitForTimeout(1500);
  const voor = await bord();

  await page.getByRole('button', { name: '⏸ Pauze' }).click();
  await expect(spelers[0].locator('[data-pauze]')).toBeVisible();
  await klokVooruit(page, 10 * 60_000);
  await page.waitForTimeout(2500);
  expect(await bord()).toBe(voor);
  await page.locator('[data-pauze-bord]').getByRole('button', { name: '▶ Verder' }).click();
  await expect(spelers[0].locator('[data-pauze]')).toHaveCount(0);
  await page.waitForTimeout(2500);
  expect(await bord()).toBe(voor);

  // Naar de startpagina en daar beëindigen: daarna kan je de resultaten nog bewaren.
  await page.getByRole('button', { name: '🏠 Startpagina' }).click();
  await bevestig(page);
  await page.getByRole('button', { name: 'Beëindigen' }).click();
  await bevestig(page, /Daarna kan je de resultaten bewaren/);
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  await page.goto('#/resultaten');
  await expect(page.getByText('Teams op de laptops').first()).toBeVisible();
  controleer();
});
