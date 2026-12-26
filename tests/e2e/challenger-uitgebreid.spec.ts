import { expect, test, type Page } from '@playwright/test';
import { bevestig, geenFouten, leerling, openVragenset, startLive } from './helpers';

const JUIST: Record<string, [string, string]> = { '2^5': ['32', '16'], sqrt: ['Waar', 'Onwaar'], '3+4': ['7', '999'] };

/** Beantwoordt de vraag op het scherm, juist of fout. */
async function antwoord(p: Page, juist: boolean) {
  // Pas lezen als er iets te beantwoorden is: de laptop kan nog even de vorige vraag tonen.
  const keuzes = p.getByRole('button', { name: /^(32|16|Waar|Onwaar)$/ });
  await expect(p.getByLabel('Je antwoord').or(keuzes).first()).toBeEnabled();
  await expect(p.locator('main .katex').first()).toBeVisible();
  const vraag = (await p.locator('main').textContent()) ?? '';
  const [goed, fout] = Object.entries(JUIST).find(([deel]) => vraag.includes(deel))![1];
  const tekst = juist ? goed : fout;
  if (await p.getByLabel('Je antwoord').count()) {
    await p.getByLabel('Je antwoord').fill(tekst);
    await p.getByRole('button', { name: 'Versturen' }).click();
  } else await p.getByRole('button', { name: tekst, exact: true }).click();
  await expect(p.getByText('Je antwoord:').or(p.getByText('Laatste antwoord')).or(p.getByText('Jouw antwoord is binnen.')).or(p.locator('[data-resultaat]')).first()).toBeVisible();
}

/** Beantwoordt de bonusvraag (wie al geantwoord heeft), juist of fout. */
async function bonus(p: Page, juist: boolean) {
  const kaart = p.locator('[data-bonus]');
  await expect(kaart.locator('.katex').first()).toBeVisible();
  const vraag = (await kaart.textContent()) ?? '';
  const [goed, fout] = Object.entries(JUIST).find(([deel]) => vraag.includes(deel))![1];
  const tekst = juist ? goed : fout;
  if (await kaart.getByLabel('Je antwoord').count()) {
    await kaart.getByLabel('Je antwoord').fill(tekst);
    await kaart.getByRole('button', { name: 'Versturen' }).click();
  } else await kaart.getByRole('button', { name: tekst, exact: true }).click();
  await expect(kaart).toContainText('Bonus verstuurd');
}

/** De formule in de vraag, op het bord of op een laptop. */
const formule = (p: Page) => p.locator('.katex').first();
const uitslag = (page: Page) => page.locator('[data-uitslag]');
const challengerAanZet = (page: Page, naam: string) => expect(page.getByText(new RegExp(`${naam}, (je tweede kans: )?antwoord op je laptop`))).toBeVisible({ timeout: 20_000 });

test('challenger uitgebreid: tijd om, copycat, inzet, herladen, comeback, hele klas eruit, tweede beurt, verlaten en bewaren', async ({ page }) => {
  test.setTimeout(240_000);
  const controleer = geenFouten(page);

  // Klas van vijf (naamvolgorde zelf aanduiden).
  await page.goto('#/klassen');
  await page.getByRole('button', { name: '+ Nieuwe klas' }).click();
  await page.getByLabel('Naam van de klas').fill('6A');
  await page.getByPlaceholder(/Peeters Anna/).fill('Peeters Anna\nClaes Bert\nWouters Cas\nJanssens Chloé\nMaes Dirk');
  await page.getByRole('radio', { name: 'Achternaam Voornaam' }).check();
  await page.getByRole('button', { name: '✓ 5 leerlingen toevoegen' }).click();
  await expect(page.getByRole('heading', { name: 'Leerlingen (5)' })).toBeVisible();

  await page.goto('#/sets');
  await openVragenset(page, 'escape-set.json');
  await page.goto('#/spelen');
  await page.getByRole('button', { name: 'Challenger', exact: true }).click();
  await page.locator('[data-klas]').first().click();
  await page.getByRole('button', { name: 'Alle jaren' }).click();
  await page.getByRole('button', { name: 'Ontsnap uit het wiskundelokaal (test)', exact: true }).click();
  await page.getByLabel('Harten').selectOption('3');
  await page.getByLabel('Vragen per beurt').selectOption('5');
  await page.getByLabel('Tijd voor de klas').selectOption('15');
  const code = await startLive(page);
  const [anna, bert, cas, chloe, dirk] = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert'), await leerling(page, code, 'Cas'), await leerling(page, code, 'Chloé'), await leerling(page, code, 'Dirk')];
  await page.getByRole('button', { name: /Start Challenger \(5 spelers\)/ }).click();
  await page.locator('[data-kandidaat]', { hasText: 'Bert' }).click();
  await page.getByRole('button', { name: '▶ Eerste vraag' }).click();
  await expect(bert.locator('[data-rol]')).toContainText('Challenger');

  // Vraag 1: Dirk antwoordt niet; na 15 s gaat het vanzelf naar de challenger.
  await antwoord(anna, true);
  await antwoord(cas, true);
  await antwoord(chloe, false);
  await expect(dirk.getByText(/^1[0-5]s$/)).toBeVisible();
  await challengerAanZet(page, 'Bert');
  await expect(dirk.getByText('Bert antwoordt…')).toBeVisible();
  // Copycat en inzet ×2: het antwoord van een klasgenoot verschijnt op de laptop van Bert.
  await page.getByRole('button', { name: /Copycat/ }).click();
  await expect(bert.getByText(/Copycat:.*koos/)).toBeVisible();
  await page.getByRole('button', { name: /Inzet ×2/ }).click();
  await expect(bert.getByText('💰 Inzet ×2')).toBeVisible();
  await antwoord(bert, true);
  // GET OUT over het hele scherm, ook voor wie niet antwoordde.
  await expect(dirk.locator('[data-uitroep]')).toContainText('Dirk', { timeout: 10_000 });
  await expect(uitslag(page)).toContainText('GET OUT, Chloé en Dirk!');
  await expect(dirk.getByText(/Je vliegt eruit!/)).toBeVisible();
  await expect(chloe.getByText('Juiste antwoord')).toBeVisible();
  // Twee eruit, met inzet dubbel: 4 punten.
  await expect(bert.getByText('⭐ 4')).toBeVisible();
  await expect(page.getByRole('button', { name: /Copycat/ })).toBeDisabled();

  // Vraag 2, met de laptop van de leerkracht herladen midden in de vraag.
  await page.getByRole('button', { name: 'Volgende vraag ▶' }).click();
  await expect(page.getByText('Beurt 1 · Vraag 2 van 5')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Beurt 1 · Vraag 2 van 5')).toBeVisible();
  await expect(page.getByText('2 in de Comeback Zone')).toBeVisible();
  await antwoord(anna, true);
  await antwoord(cas, true);
  await antwoord(chloe, true);
  // Bonusvraag tijdens het wachten: telt enkel samen met een juist gewoon antwoord.
  if (process.env.SCHERMAFDRUK) await anna.screenshot({ path: process.env.SCHERMAFDRUK });
  await bonus(anna, true);
  await bonus(cas, false);
  await expect(dirk.locator('[data-bonus]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Nu de challenger ▶' }).click();
  await challengerAanZet(page, 'Bert');
  // De inzet kan maar één keer per beurt.
  await expect(page.getByRole('button', { name: /Inzet ×2/ })).toBeDisabled();
  await antwoord(bert, false);
  await expect(uitslag(page)).toContainText('Bert heeft het fout en verliest een hart.', { timeout: 10_000 });
  await expect(anna.locator('[data-bonus-uitslag]')).toContainText('juist! +1');
  await expect(cas.locator('[data-bonus-uitslag]')).toContainText('fout · juist was');
  await expect(anna.getByText('⭐ 3')).toBeVisible();
  await expect(bert.getByText('❤️❤️', { exact: true })).toBeVisible();

  // Vraag 3: Chloé herlaadt en antwoordt (tweede keer juist: COMEBACK). Cas fout: GET OUT.
  await page.getByRole('button', { name: 'Volgende vraag ▶' }).click();
  await chloe.reload();
  await expect(chloe.locator('[data-rol]')).toContainText('Comeback Zone ●○');
  await antwoord(anna, true);
  await antwoord(cas, false);
  await antwoord(chloe, true);
  await antwoord(dirk, false);
  await challengerAanZet(page, 'Bert');
  await antwoord(bert, true);
  await expect(uitslag(page)).toContainText('GET OUT, Cas!', { timeout: 10_000 });
  await expect(uitslag(page)).toContainText('COMEBACK voor Chloé!');
  await expect(chloe.locator('[data-uitroep]')).toContainText('COMEBACK!');
  await expect(chloe.locator('[data-rol]')).toContainText('In de klas');

  // Overslaan telt niet mee.
  await page.getByRole('button', { name: 'Volgende vraag ▶' }).click();
  await expect(page.getByText('Beurt 1 · Vraag 4 van 5')).toBeVisible();
  const overgeslagen = (await formule(page).textContent())!;
  await page.getByRole('button', { name: '⏭ Overslaan' }).click();
  await expect(formule(page)).not.toHaveText(overgeslagen);
  await expect(page.getByText('Beurt 1 · Vraag 4 van 5')).toBeVisible();
  // Ook de overgeslagen vraag was vraag 4 en nog te beantwoorden: wachten tot elke laptop de nieuwe toont.
  const nieuw = (await formule(page).textContent())!;
  for (const p of [anna, bert, cas, chloe, dirk]) await expect(formule(p)).toHaveText(nieuw);

  // Vraag 4: Anna en Chloé fout, Bert juist: de hele klas eruit, +5.
  await antwoord(anna, false);
  await antwoord(chloe, false);
  await antwoord(cas, false);
  await antwoord(dirk, false);
  await challengerAanZet(page, 'Bert');
  await antwoord(bert, true);
  await expect(uitslag(page)).toContainText('Bert verslaat de hele klas! +5', { timeout: 10_000 });
  await expect(bert.getByText('⭐ 12')).toBeVisible();
  await page.getByRole('button', { name: 'Tussenstand ▶' }).click();
  await expect(page.getByRole('heading', { name: 'Tussenstand' })).toBeVisible();
  await expect(page.locator('li').first()).toContainText('Bert');

  // Tweede beurt: het spotlicht kiest iemand anders; iedereen is terug in de klas.
  await page.getByRole('button', { name: 'Volgende challenger ▶' }).click();
  await page.getByRole('button', { name: '🔦 Spotlicht' }).click();
  const titel = page.getByText(/neemt het op tegen de klas!/);
  await expect(titel).toBeVisible({ timeout: 10_000 });
  const tweede = (await titel.textContent())!.replace(' neemt het op tegen de klas!', '');
  expect(tweede).not.toBe('Bert');
  await page.getByRole('button', { name: '▶ Eerste vraag' }).click();
  await expect(page.getByText('Beurt 2 · Vraag 1 van 5')).toBeVisible();
  await expect(page.getByText('0 in de Comeback Zone')).toBeVisible();
  const laptops: Record<string, Page> = { Anna: anna, Cas: cas, Chloé: chloe, Dirk: dirk };
  const challenger2 = laptops[tweede];
  await expect(challenger2.locator('[data-rol]')).toContainText('Challenger');
  for (const p of [bert, ...Object.values(laptops).filter((p) => p !== challenger2)]) await antwoord(p, true);
  await challengerAanZet(page, tweede);
  // Een nieuwe challenger heeft alle hulplijnen nog.
  await expect(page.getByRole('button', { name: /Copycat/ })).toBeEnabled();

  // De challenger verlaat het spel: de leerkracht stopt de beurt.
  await challenger2.getByRole('button', { name: 'Verlaten' }).click();
  await bevestig(challenger2);
  await page.getByRole('button', { name: '⏹ Beurt stoppen' }).click();
  await bevestig(page, /stoppen/);
  await expect(page.getByRole('heading', { name: 'Tussenstand' })).toBeVisible();
  // De laptops zien dat de beurt voorbij is.
  await expect(bert.getByText('Juiste antwoord')).toBeVisible();
  await expect(bert.locator('[data-rol]')).toContainText('In de klas');
  // Na herladen: meteen een nieuwe challenger kiezen.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Wie wordt de challenger?' })).toBeVisible();

  // Bert nog eens: de copycat heeft hij al gebruikt (één keer per spel), de rest niet.
  await page.locator('[data-kandidaat]', { hasText: 'Bert' }).click();
  await page.getByRole('button', { name: '▶ Eerste vraag' }).click();
  for (const p of Object.values(laptops).filter((p) => p !== challenger2)) await antwoord(p, true);
  await challengerAanZet(page, 'Bert');
  await expect(page.getByRole('button', { name: /Copycat/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Wat denkt de klas\?/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /Inzet ×2/ })).toBeEnabled();
  await page.getByRole('button', { name: '⏹ Beurt stoppen' }).click();
  await bevestig(page, /stoppen/);

  // Einde: podium, plaats op de laptops en de resultaten bewaren.
  await page.getByRole('button', { name: '🏁 Spel beëindigen' }).click();
  await bevestig(page, /beëindigen/);
  await expect(page.locator('[data-weetjes]')).toContainText('Meeste GET OUTs in één beurt');
  await expect(page.locator('[data-weetjes]')).toContainText('Bert');
  await expect(bert.getByText('Plaats 1')).toBeVisible();
  await page.getByRole('button', { name: '💾 Resultaten bewaren' }).click();
  await expect(page.getByRole('heading', { name: 'Klasspelen' })).toBeVisible();
  await page.goto('#/resultaten');
  await expect(page.getByText('Ontsnap uit het wiskundelokaal').first()).toBeVisible();
  controleer();
});
