import { expect, test } from '@playwright/test';
import { bevestig, geenFouten, kiesSpel, leerling, maakKlas, startLive } from './helpers';

test('live quiz: bijnaam, antwoorden, verlaten en terugkeren, nieuw spel', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '3A', ['Peeters Anna', 'Claes Bert', 'Janssens Chloé']);
  await kiesSpel(page, 'Algebra: merkwaardige producten en ontbinden (3e jaar (5 u))', 'Live quiz');
  // Vaste volgorde (standaard willekeurig): de test kent de eerste vraag.
  await page.getByLabel('Vragen in willekeurige volgorde').uncheck();
  const code = await startLive(page);
  await expect(page.getByAltText('QR-code om mee te doen')).toBeVisible();
  if (process.env.SCHERMAFDRUK) await page.screenshot({ path: process.env.SCHERMAFDRUK });

  const anna = await leerling(page, code, 'Anna');
  await anna.getByLabel('Bijnaam').fill('Pi');
  await anna.getByRole('button', { name: 'Opslaan' }).click();
  await expect(anna.getByText('Op het bord:')).toContainText('Pi');
  await expect(page.getByText('Pi', { exact: true })).toBeVisible();

  const bert = await leerling(page, code, 'Bert');
  // De naam van een klasgenoot mag geen bijnaam zijn.
  await bert.getByLabel('Bijnaam').fill('Anna');
  await bert.getByRole('button', { name: 'Opslaan' }).click();
  await expect(bert.getByText(/Die bijnaam kan niet/)).toBeVisible();

  await page.getByRole('button', { name: /Start de quiz \(2 spelers\)/ }).click();
  // Antwoorden staan bij elke leerling in een andere volgorde: klikken op de tekst.
  await anna.getByRole('button', { name: '$x^2+6x+9$', exact: true }).click();
  await expect(anna.getByText('Antwoord verstuurd!')).toBeVisible();

  // Reageren terwijl ze wacht: de emoji zweeft over het bord, met haar bijnaam.
  await anna.getByRole('button', { name: 'geit' }).click();
  await expect(page.locator('.reactie-zweef', { hasText: '🐐' })).toBeVisible();
  await expect(page.locator('.reactie-zweef', { hasText: 'Pi' })).toBeVisible();

  // Bert verlaat het spel en keert terug met dezelfde naam.
  await bert.getByRole('button', { name: 'Verlaten' }).click();
  await bevestig(bert);
  await expect(bert.getByText(/Je hebt het spel verlaten/)).toBeVisible();
  await bert.getByRole('button', { name: 'Bert', exact: true }).click();
  await expect(bert.getByText('Vraag 1 / 16')).toBeVisible();
  await bert.getByRole('button', { name: '$x^2+9$', exact: true }).click();

  // Iedereen geantwoord: het antwoord verschijnt vanzelf, met de bijnaam in de tussenstand.
  await expect(page.getByText('Tussenstand', { exact: true })).toBeVisible();
  await expect(page.locator('ol').getByText('Pi')).toBeVisible();
  await expect(anna.getByText(/Juist! \+\d+/)).toBeVisible();
  await expect(bert.getByText('Helaas, fout')).toBeVisible();

  // Volledige tussenstand: plaats, punten erbij en totaal.
  await page.getByRole('button', { name: '📊 Tussenstand' }).click();
  await expect(page.getByText('na vraag 1 van 16')).toBeVisible();
  await expect(page.locator('li', { hasText: 'Pi' }).getByText(/^\+\d+$/)).toBeVisible();
  await page.getByRole('button', { name: '← Terug naar het antwoord' }).click();

  // Vraag 2 (open): Bert antwoordt met de wiskunde-editor.
  await page.getByRole('button', { name: /Volgende vraag/ }).click();
  await expect(bert.getByText('Vraag 2 / 16')).toBeVisible();
  await bert.getByRole('button', { name: /Wiskunde-editor uit/ }).click();
  const veld = bert.locator('math-field');
  await expect(veld).toBeVisible();
  const waarde = () => veld.evaluate((el) => (el as HTMLElement & { value: string }).value);
  // Wacht tot het veld de focus heeft en elke stap verwerkt is: anders gaan toetsen verloren.
  await veld.click();
  await expect(veld).toBeFocused();
  await bert.keyboard.type('4a');
  await expect.poll(waarde).toBe('4a');
  // De knop houdt de focus in het veld; de cursor staat na het kwadraat. (Niet in het veld klikken:
  // dat zet de cursor waar de klik valt, bv. in de exponent.)
  await bert.getByRole('button', { name: 'x²' }).click();
  await expect.poll(waarde).toBe('4a^2');
  await bert.keyboard.type('-20a+25');
  await expect.poll(waarde).toBe('4a^2-20a+25');
  await bert.keyboard.press('Enter');
  await expect(bert.getByText('Antwoord verstuurd!')).toBeVisible();
  await anna.getByLabel('Je antwoord').fill('16a^2');
  await anna.getByRole('button', { name: 'Versturen' }).click();
  await expect(bert.getByText(/Juist! \+\d+/)).toBeVisible();
  await expect(anna.getByText('Helaas, fout')).toBeVisible();

  await page.getByRole('button', { name: /Nu stoppen/ }).click();
  await bevestig(page);
  await expect(page.getByRole('button', { name: 'Afsluiten (niet bewaren)' })).toBeVisible();
  await expect(anna.getByText(/Je eindigde op plaats/)).toBeVisible();
  await anna.getByRole('button', { name: 'Nieuw spel meespelen' }).click();
  await expect(anna.getByLabel('Code')).toBeVisible();
  controleer();
});
