import { expect, test, type Page } from '@playwright/test';
import { bevestig, geenFouten, kiesSpel, leerling, openVragenset, startLive } from './helpers';

async function klasVan4(page: Page, set?: string) {
  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('5T');
  await page.getByPlaceholder(/Peeters Anna/).fill('Peeters Anna\nClaes Bert\nWouters Cas\nJanssens Chloé');
  await page.getByRole('radio', { name: 'Achternaam Voornaam' }).check();
  await page.getByRole('button', { name: '✓ 4 leerlingen toevoegen' }).click();
  await expect(page.getByRole('heading', { name: 'Leerlingen (4)' })).toBeVisible();
  if (set) await openVragenset(page, set);
}

/** Alle leerlingen aanmelden. */
async function iedereen(page: Page, code: string) {
  const namen = ['Anna', 'Bert', 'Cas', 'Chloé'];
  const paginas = [];
  for (const n of namen) paginas.push(await leerling(page, code, n));
  return paginas;
}

/** De teamgenoot van de eerste leerling (willekeurige teams). */
async function teamgenoot(paginas: Page[]) {
  const teams = await Promise.all(paginas.map(async (p) => (await p.locator('[data-mijn-team]').textContent())!.trim()));
  const i = teams.findIndex((t, j) => j > 0 && t === teams[0]);
  expect(i).toBeGreaterThan(0);
  return paginas[i];
}

async function kies(p: Page, slot: number, antwoorden: Record<string, string>) {
  await p.locator('main button', { hasText: `Slot ${slot}` }).click();
  const vraag = (await p.locator('main .rounded-2xl.bg-surface').first().textContent()) ?? '';
  const antwoord = Object.entries(antwoorden).find(([deel]) => vraag.includes(deel))![1];
  if (await p.getByLabel('Je antwoord').count()) {
    await p.getByLabel('Je antwoord').fill(antwoord);
    await p.getByRole('button', { name: 'Versturen' }).click();
  } else await p.getByRole('button', { name: antwoord, exact: true }).click();
  await expect(p.getByRole('button', { name: '← Terug naar de sloten' })).toBeHidden({ timeout: 6000 });
  await expect(p.locator('main button', { hasText: `Slot ${slot}` })).toContainText(/\d/);
}

const JUIST = { '2^5': '32', sqrt: 'Waar', '3+4': '7' };

test('escape room in teams: de cijfers van een teamlid tellen voor het hele team', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await klasVan4(page, 'escape-set.json');
  await kiesSpel(page, 'Ontsnap uit het wiskundelokaal (test)', 'Escape room');
  await page.locator('#teamgrootte').selectOption('2');
  const code = await startLive(page);
  const [anna, ...rest] = await iedereen(page, code);
  await page.getByRole('button', { name: /Start de escape room/ }).click();
  await expect(page.getByText('Team Rood')).toBeVisible();
  const maat = await teamgenoot([anna, ...rest]);

  // Anna opent twee sloten, haar teamgenoot ziet die cijfers en doet de rest.
  await kies(anna, 1, JUIST);
  await kies(anna, 2, JUIST);
  await expect(maat.locator('main button', { hasText: 'Slot 1' })).toContainText(/\d/);
  await expect(maat.locator('main button', { hasText: 'Slot 2' })).toContainText(/\d/);
  await kies(maat, 3, JUIST);
  await maat.getByRole('button', { name: '🔓 Test de code' }).click();
  await expect(maat.getByText('Je bent ontsnapt!')).toBeVisible();
  await expect(anna.getByText('Je bent ontsnapt!')).toBeVisible();
  await expect(page.getByText('1 / 2 ontsnapt')).toBeVisible();
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });

  await page.getByRole('button', { name: /Beëindigen/ }).click();
  await bevestig(page);
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  controleer();
});

test('Murder Mystery in teams: zelf kiezen, één gedeeld detectiveblad, samen beschuldigen', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await klasVan4(page, 'codekraker-set.json');
  await kiesSpel(page, 'Codekraker test (test)', 'Murder Mystery');
  await page.locator('#teamgrootte').selectOption('2');
  await page.getByRole('button', { name: '🙋 Leerlingen kiezen zelf' }).click();
  const code = await startLive(page);
  const [anna, bert, cas, chloe] = await iedereen(page, code);
  await page.getByRole('button', { name: /Teams kiezen/ }).click();
  await expect(page.getByText('Kies je team op je laptop')).toBeVisible();

  await anna.locator('[data-team-knop="0"]').click();
  await expect(anna.locator('[data-gekozen]')).toContainText('Team Rood');
  await bert.locator('[data-team-knop="0"]').click();
  await expect(bert.locator('[data-gekozen]')).toContainText('Anna');
  await expect(cas.locator('[data-team-knop="0"]')).toBeDisabled();
  await cas.locator('[data-team-knop="1"]').click();
  await expect(page.locator('[data-zonder-team]')).toContainText('Chloé');
  await page.getByRole('button', { name: '▶ Start' }).click();
  await expect(chloe.locator('[data-mijn-team]')).toContainText('Team Blauw');
  await expect(bert.locator('[data-mijn-team]')).toContainText('Team Rood');

  // Anna streept een kaart weg: ook op het blad van Bert.
  await expect(anna.getByText(/Hoeveel is \d\+\d\?/)).toBeVisible();
  await anna.getByLabel('Je antwoord').fill('7');
  await anna.getByRole('button', { name: 'Versturen' }).click();
  await expect(anna.getByText(/is niet (de dader|de plaats|het wapen)!/)).toBeVisible();
  await expect(anna.locator('[data-weg]')).toHaveCount(1);
  await expect(bert.locator('[data-weg]')).toHaveCount(1);
  await expect(cas.locator('[data-weg]')).toHaveCount(0);
  await expect(page.locator('li', { hasText: 'Team Rood' }).getByText(/1 \/ \d+ weg/)).toBeVisible();

  await page.getByRole('button', { name: /Beëindigen/ }).click();
  await bevestig(page);
  await expect(bert.getByText('Het spel is gedaan!')).toBeVisible();
  controleer();
});

test('whodunit in teams: hints van een teamlid voor iedereen, het team lost samen op', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await klasVan4(page);
  await kiesSpel(page, 'Whodunit: de nacht van de 50 dagen (5e–6e jaar)', 'Whodunit');
  await page.locator('#teamgrootte').selectOption('2');
  await page.locator('div', { has: page.locator('label', { hasText: 'Straftijd na een fout' }) }).locator('select').last().selectOption('0');
  const code = await startLive(page);
  const [anna, ...rest] = await iedereen(page, code);
  await page.getByRole('button', { name: /Start de whodunit/ }).click();
  const maat = await teamgenoot([anna, ...rest]);

  await anna.getByRole('button', { name: /^✏️ Oefening \d+ .*evenwichtsstand/ }).click();
  await anna.getByLabel('Je antwoord').fill('y = π/2');
  await anna.getByRole('button', { name: 'Versturen' }).click();
  await expect(anna.getByText('1 / 12')).toBeVisible();
  await expect(maat.getByText('1 / 12')).toBeVisible();

  const oplossing = [
    ['Naam', ['Fien', 'Lars', 'Mats', 'Noor']],
    ['Drankje', ['Cava', 'Bier', 'Cocktails', 'Wijn']],
    ['Outfit', ['Dierenonesie', 'Overall', 'Bontjas', 'Geruit hemd']],
    ['Stunt', ['Gevochten met de turnleraar', 'Gepaaldanst met de leraar Frans', 'Midnightsnack met de directeur', 'In slaap gevallen in de lerarenkamer']],
  ] as const;
  const kolommen = ['1e', '2e', '3e', '4e'];
  for (const [rij, waarden] of oplossing) for (const [k, w] of waarden.entries()) await maat.getByLabel(`${rij} ${kolommen[k]}`).selectOption(w);
  await maat.getByRole('button', { name: 'Controleer mijn oplossing' }).click();
  await expect(maat.getByText('Raadsel opgelost!')).toBeVisible();
  await expect(anna.getByText('Raadsel opgelost!')).toBeVisible();
  await expect(page.getByText(/1 \/ 2 opgelost/)).toBeVisible();
  controleer();
});
