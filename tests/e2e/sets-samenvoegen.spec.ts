import { expect, test } from '@playwright/test';
import { bevestig, geenFouten } from './helpers';

test('vragensets samenvoegen: de vragen van A gaan naar B, A verdwijnt', async ({ page }) => {
  const controleer = geenFouten(page);
  await page.goto('#/sets');
  const rij = (titel: RegExp) => page.locator('[data-set]').filter({ has: page.getByRole('link', { name: titel }) });
  const a = rij(/^Python basis/);
  const b = rij(/^Algebra: merkwaardige producten/);
  const aantal = async (r: typeof a) => Number((await r.getByText(/\d+ vragen/).textContent())!.match(/(\d+) vragen/)![1]);
  const [na, nb] = [await aantal(a), await aantal(b)];

  await a.getByRole('button', { name: /^Meer voor/ }).click();
  await a.getByRole('button', { name: 'Voeg samen' }).click();
  const dialoog = page.getByRole('dialog');
  await dialoog.getByLabel('Zoek de vragenset om mee samen te voegen').fill('algebra: merk');
  await dialoog.getByRole('button', { name: /^Algebra: merkwaardige producten/ }).click();
  await bevestig(page, /verdwijnt daarna/);

  await expect(a).toHaveCount(0);
  await expect(b.getByText(`${na + nb} vragen`, { exact: false })).toBeVisible();
  // Ook na herladen.
  await page.reload();
  await expect(rij(/^Python basis/)).toHaveCount(0);
  await expect(rij(/^Algebra: merkwaardige producten/).getByText(`${na + nb} vragen`, { exact: false })).toBeVisible();
  controleer();
});
