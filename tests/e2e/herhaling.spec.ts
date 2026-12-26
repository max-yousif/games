import { expect, test } from '@playwright/test';
import { geenFouten } from './helpers';

test('van de moeilijkste vragen een herhalingsset maken en die spelen', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/sets');
  await expect(page.locator('[data-set]').first()).toBeVisible();
  // Een bewaard spel met de algebraset: de eerste drie vragen fout, de vierde juist (telkens 4 antwoorden).
  const sessie = await page.evaluate(() => {
    const sets = JSON.parse(localStorage.getItem('games.v1.sets')!);
    const set = sets.find((s: { titel: string }) => s.titel.startsWith('Algebra'));
    const leerlingen = ['Anna', 'Bert', 'Chloé', 'Dries'].map((naam) => ({ id: naam, naam }));
    const vragen = set.vragen.slice(0, 4);
    return {
      id: 'test-sessie', spelType: 'quizbord', setId: set.id, setTitel: set.titel, klasNaam: '4A', vragen,
      teams: [{ naam: 'Team Blauw', kleur: '#2563eb', leerlingen }], timer: null, vraagVolgorde: [], zetten: [],
      beurten: vragen.flatMap((v: { id: string }, i: number) =>
        leerlingen.map((l, j) => ({ vraagId: v.id, team: 0, leerlingId: l.id, juist: i === 3 || j < i, punten: 0, tijd: '2026-10-01T09:00:00Z' })),
      ),
      gestart: '2026-10-01T09:00:00Z', beeindigd: '2026-10-01T09:30:00Z', bewaard: true, geteld: true,
    };
  });
  // Pas bij het laden van de volgende pagina: bij het verlaten bewaart de site haar eigen (lege) lijst.
  await page.addInitScript((s) => location.protocol.startsWith('http') && localStorage.setItem('games.v1.sessies', JSON.stringify([s])), sessie);
  await page.goto('about:blank');
  await page.goto('#/resultaten');
  await page.getByRole('tab', { name: 'Statistieken' }).click();
  const knop = page.getByRole('button', { name: 'Herhalingsset maken (3 vragen)' });
  await expect(knop).toBeVisible();
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: `${process.env.SCHERMAFDRUK}/statistieken.png`, fullPage: true });
  // Ook op een gsm: niet zijwaarts scrollen.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1366, height: 768 });
  await knop.click();

  // Meteen in de nieuwe set, klaar om te spelen of nog aan te passen.
  await expect(page.getByRole('heading', { name: /^Herhaling 4A/ })).toBeVisible();
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: `${process.env.SCHERMAFDRUK}/herhalingsset.png` });
  const vragen = await page.evaluate(() => JSON.parse(localStorage.getItem('games.v1.sets')!).find((s: { titel: string }) => s.titel.startsWith('Herhaling 4A')).vragen.length);
  expect(vragen).toBe(3);
  await page.getByRole('link', { name: 'Spelen', exact: true }).last().click();
  await page.getByRole('button', { name: 'Quizbord', exact: true }).click();
  await page.getByRole('button', { name: 'Zonder klas', exact: true }).click();
  await page.getByRole('button', { name: /Start het spel/ }).click();
  await expect(page.getByRole('button', { name: /Stoppen/ })).toBeVisible();
  controleer();
});
