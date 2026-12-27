import { createMeeting, expect, expectNoAxeViolations, test } from './fixtures.js';

test('creates a meeting and moves the focus to its title', async ({ page }) => {
  await createMeeting(page, { days: '5', minAttendees: '3' });

  await expect(page.getByRole('heading', { name: 'Proyecto final' })).toBeFocused();
  await expect(page.locator('#event-summary')).toHaveText(
    'Del lunes 16 de noviembre al viernes 20 de noviembre, de 08:00 a 22:00. ' +
      'Buscan al menos 1 h con 3 personas o más.',
  );
  await expect(page.locator('#setup-form')).toBeHidden();
});

test('shows all the errors together and takes the person to each field', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Cuántas personas').fill('tres');
  await page.getByRole('button', { name: 'Crear reunión' }).click();

  const summary = page.getByRole('group', { name: 'Falta corregir esto' });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('link')).toHaveCount(3);

  await summary.getByRole('link', { name: 'Escribe un número entero' }).click();
  await expect(page.getByLabel('Cuántas personas')).toBeFocused();
  await expect(page).toHaveURL('./'); // the fragment of the URL is reserved for the shared link
});

test('removes an error as soon as it is fixed, without adding new ones', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Crear reunión' }).click();
  const links = page.getByRole('group', { name: 'Falta corregir esto' }).getByRole('link');
  await expect(links).toHaveCount(2);

  await page.getByLabel('Tu nombre').fill('Ana');
  await expect(links).toHaveCount(1);

  await page.getByLabel('Cuántas personas').fill('');
  await expect(links).toHaveCount(1);
});

test('proposes today as the first day, in local time', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-14T23:30:00-06:00')); // the 15th in UTC
  await page.goto('./');
  await expect(page.getByLabel('Primer día')).toHaveValue('2026-11-14');
});

for (const colorScheme of ['light', 'dark']) {
  test(`has no detectable accessibility problems (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'Crear reunión' }).click();
    await expectNoAxeViolations(page);
  });
}
