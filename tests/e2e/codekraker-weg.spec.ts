import { expect, test } from '@playwright/test';
import { geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive, verlaat } from './helpers';

test('codekraker: wie het spel verlaat, krijgt pas een muntenstraf als de leerkracht bevestigt', async ({ page }) => {
  const controleer = geenFouten(page);
  await maakKlas(page, '5A', ['Peeters Anna', 'Claes Bert', 'Janssens Cas']);
  await page.goto('#/sets');
  await openVragenset(page, 'codekraker-set.json');
  await kiesSpel(page, 'Codekraker test (test)', 'Codekraker');
  await page.locator('label:text-is("Wachten na fout antwoord") + select').selectOption('0');
  const code = await startLive(page);
  const anna = await leerling(page, code, 'Anna');
  const bert = await leerling(page, code, 'Bert');
  await page.getByRole('button', { name: /Start Codekraker/ }).click();
  await anna.locator('[data-wachtwoord]').first().click();
  await bert.locator('[data-wachtwoord]').first().click();
  await expect(anna.getByLabel('Je antwoord')).toBeVisible();

  // Anna verlaat het spel: een melding (geen wachttijd), en op het bord de vraag aan de leerkracht.
  await verlaat(anna, 6000);
  await expect(anna.locator('[data-weg]')).toContainText('De leerkracht beslist over je straf');
  await anna.locator('[data-weg]').click();
  const beslis = page.locator('[data-weg-beslis]');
  await expect(beslis).toContainText('Anna verliet het spel');
  await expect(beslis).toContainText('Straf: 10%');
  // Ondertussen speelt ze gewoon verder (ze wacht niet op de beslissing).
  await anna.getByLabel('Je antwoord').fill('7');
  await anna.getByRole('button', { name: 'Versturen' }).click();
  await expect(anna.getByText('✅ Juist! Kies een kistje')).toBeVisible();
  await expect(anna.locator('[data-bord-stil]')).toHaveCount(0);

  // Geen straf: weg van het bord, niets in het nieuws.
  await beslis.getByRole('button', { name: 'Geen straf' }).click();
  await expect(beslis).toHaveCount(0);

  // Opnieuw weg, nu wel straffen: in het nieuws; de volgende keer is het meer.
  await verlaat(anna, 6000);
  await expect(beslis).toContainText('Straf: 10%');
  await beslis.getByRole('button', { name: 'Straf geven' }).click();
  await expect(beslis).toHaveCount(0);
  await expect(page.getByText(/🙈 Anna verliet het spel: −/)).toBeVisible();
  await anna.reload();
  await expect(anna.getByRole('button', { name: 'Kistje 2' })).toBeVisible();
  await verlaat(anna, 6000);
  await expect(beslis).toContainText('Straf: 20%');
  controleer();
});
