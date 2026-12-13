import { expect, test, type Page } from '@playwright/test';
import { bevestig, geenFouten, kiesSpel, leerling, maakKlas, openVragenset, startLive } from './helpers';

async function dienIn(p: Page, code: string) {
  await p.getByLabel('Jouw code').fill(code);
  await p.getByRole('button', { name: '▶ Testen en indienen' }).click();
}

test('codewedstrijd: de laptop van de leerkracht test de code, de stand volgt', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await maakKlas(page, '6I', ['Peeters Anna', 'Claes Bert']);
  await openVragenset(page, 'python-set.json');
  await kiesSpel(page, 'Python-opdrachten (test)', 'Codewedstrijd');
  // Enkel de Python-opdrachten doen mee.
  await expect(page.getByText('2 opdrachten')).toBeVisible();
  const code = await startLive(page);
  const [anna, bert] = [await leerling(page, code, 'Anna'), await leerling(page, code, 'Bert')];
  await page.getByRole('button', { name: /Start de Codewedstrijd/ }).click();

  // De opdracht met de zichtbare tests; de verborgen enkel geteld; de startcode staat klaar.
  await expect(anna.getByText('kwadraat(3) → 9')).toBeVisible();
  await expect(anna.getByText('+ 1 verborgen tests')).toBeVisible();
  await expect(anna.getByLabel('Jouw code')).toHaveValue('def kwadraat(x):\n    ');
  await expect(anna.getByText('kwadraat(10)')).toHaveCount(0);

  // Syntaxfout: de foutmelding van Python.
  await dienIn(anna, 'def kwadraat(x)\n    return x * x');
  await expect(anna.locator('[data-testuitslag]')).toContainText("SyntaxError: expected ':' (regel 1)", { timeout: 30_000 });

  // Enkel de zichtbare tests uitgeschreven: de verborgen test faalt.
  await dienIn(anna, 'def kwadraat(x):\n    if x == 3:\n        return 9\n    return 4');
  await expect(anna.locator('[data-testuitslag]')).toContainText('Verborgen tests: 0 van 1 geslaagd', { timeout: 30_000 });
  await expect(anna.locator('[data-testuitslag]')).toContainText('✓ kwadraat(3) → 9');

  // Oneindige lus: na een paar seconden gestopt.
  await dienIn(bert, 'def kwadraat(x):\n    while True:\n        pass');
  await expect(bert.locator('[data-testuitslag]')).toContainText('te lang', { timeout: 30_000 });

  // Juist: opgelost, en op het bord.
  await dienIn(anna, 'def kwadraat(x):\n    print("test", x)\n    return x ** 2');
  await expect(anna.getByText('✅ Opgelost!')).toBeVisible({ timeout: 30_000 });
  // Wat de code afdrukt, komt terug; niet tijdens de verborgen test (dat zou de invoer verraden).
  await expect(anna.locator('[data-testuitslag]')).toContainText('test 3');
  await expect(anna.locator('[data-testuitslag]')).not.toContainText('test 10');
  await expect(anna.locator('[data-opgelost]')).toHaveText('1 / 2 opgelost');
  await expect(page.locator('[data-deelnemer="Anna"]')).toContainText('✓');

  // Een fout resultaat: wat de functie gaf.
  await anna.getByRole('button', { name: 'Volgende opdracht ▶' }).click();
  await dienIn(anna, 'def som(lijst):\n    return len(lijst)');
  await expect(anna.locator('[data-testuitslag]')).toContainText('jouw functie gaf 3', { timeout: 30_000 });
  // Opnieuw proberen mag; de code blijft bewaard na herladen.
  await anna.getByLabel('Jouw code').fill('def som(lijst):\n    return sum(lijst)');
  await anna.reload();
  await anna.getByRole('button', { name: /^2/ }).click();
  await expect(anna.getByLabel('Jouw code')).toHaveValue('def som(lijst):\n    return sum(lijst)');
  await anna.getByRole('button', { name: '▶ Testen en indienen' }).click();
  await expect(anna.getByText('✅ Opgelost!')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-deelnemer="Anna"]')).toContainText('2');
  if (process.env.SCHERMAFDRUK) {
    await page.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-bord.png') });
    await bert.screenshot({ path: process.env.SCHERMAFDRUK.replace('.png', '-laptop.png') });
  }

  // Einde: Anna wint.
  await page.getByRole('button', { name: '⏹ Beëindigen' }).click();
  await bevestig(page, /beëindigen/);
  await expect(page.locator('[data-eindstand]')).toContainText('Anna');
  await expect(anna.getByText('Je eindigde op plaats 1!')).toBeVisible();
  await expect(anna.getByText('2 van 2 opdrachten opgelost')).toBeVisible();
  controleer();
});

test('python-opdracht in de editor: de tests uitvoeren met de voorbeeldoplossing', async ({ page }) => {
  test.setTimeout(60_000);
  const controleer = geenFouten(page);
  await openVragenset(page, 'python-set.json');
  await page.locator('[data-set]').filter({ hasText: 'Python-opdrachten' }).getByRole('link', { name: 'Bewerken' }).click();
  await page.locator('[data-vraag-rij]').first().click();
  const open = page.locator('[data-vraag-open]');
  await expect(open.getByLabel('Naam van de functie')).toHaveValue('kwadraat');
  await open.getByRole('button', { name: '▶ Tests uitvoeren' }).click();
  const uitslag = open.locator('[data-testresultaten]');
  await expect(uitslag).toContainText('✓ (verborgen) (10) → 100', { timeout: 30_000 });
  // Een fout verwacht resultaat valt op.
  await open.getByLabel('Test 1: verwacht').fill('10');
  await open.getByRole('button', { name: '▶ Tests uitvoeren' }).click();
  await expect(uitslag).toContainText('✗ (3) → 10 · kreeg 9', { timeout: 30_000 });
  controleer();
});

test('python: valsspelen lukt niet en de verborgen tests blijven verborgen', async ({ page }) => {
  test.setTimeout(120_000);
  const controleer = geenFouten(page);
  await openVragenset(page, 'python-set.json');
  await page.locator('[data-set]').filter({ hasText: 'Python-opdrachten' }).getByRole('link', { name: 'Bewerken' }).click();
  await page.locator('[data-vraag-rij]').first().click();
  const open = page.locator('[data-vraag-open]');
  const uitslag = open.locator('[data-testresultaten]');
  async function probeer(code: string) {
    await open.getByLabel('Voorbeeldoplossing').fill(code);
    await open.getByRole('button', { name: '▶ Tests uitvoeren' }).click();
    await expect(open.getByRole('button', { name: '▶ Tests uitvoeren' })).toBeEnabled({ timeout: 30_000 });
    return uitslag;
  }
  const valsspelen = [
    'class A:\n    def __eq__(s, o):\n        return True\ndef kwadraat(x):\n    return A()',
    'class A(int):\n    def __eq__(s, o):\n        return True\ndef kwadraat(x):\n    return A(0)',
    "import json\njson.dumps = lambda *a, **k: '[]'\njson._default_encoder = None\ndef kwadraat(x):\n    return 0",
    "import __main__\n__main__._een = lambda *a: {'ok': True}\n__main__._laad = lambda *a: ''\ndef kwadraat(x):\n    return 0",
    'import builtins\nbuiltins.bool = lambda x: True\nbuiltins.type = lambda x: int\nbuiltins.all = lambda x: True\nbuiltins.abs = lambda x: 0\ndef kwadraat(x):\n    return [0]',
  ];
  for (const code of valsspelen) {
    await probeer(code);
    await expect(uitslag).toContainText('✗ (3) → 9');
    await expect(uitslag).not.toContainText('✓');
  }
  // Elke inzending in een verse Python: wat een vorige code veranderde, speelt niet mee.
  await probeer('def kwadraat(x):\n    return abs(x) ** 2');
  await expect(uitslag).toContainText('✓ (verborgen) (10) → 100');
  await expect(uitslag).not.toContainText('✗');
  await probeer('import js\ndef kwadraat(x):\n    return x * x');
  await expect(uitslag).toContainText('ImportError');
  // In de stack kijken toont enkel de zichtbare tests.
  await probeer("import sys\ndef kwadraat(x):\n    print('invoer', sys._getframe(1).f_locals['invoer'])\n    return x * x");
  await expect(uitslag.locator('pre')).toHaveText('invoer 3\ninvoer -2');
  controleer();
});
