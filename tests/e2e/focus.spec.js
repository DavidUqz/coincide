import { addPerson, createMeeting, expect, test } from './fixtures.js';

// Whoever uses the keyboard or a screen reader is where the focus is. If its element disappears,
// they are left nowhere, so each of these changes has to say where to continue.

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const chip = (page, name) => page.getByRole('radio', { name });

test('undoing a change of people leaves the focus on the chosen one', async ({ page }) => {
  await createMeeting(page);
  await addPerson(page, 'Beto');
  await expect(chip(page, 'Beto')).toBeFocused();

  // With another name he has another place, before Ana.
  await page.getByRole('button', { name: 'Editar a Beto' }).click();
  await page.getByRole('dialog').getByLabel('Nombre').fill('Alba');
  await page.keyboard.press('Enter');
  await expect(chip(page, 'Alba')).toBeFocused();
  await page.keyboard.press('Control+z');
  await expect(chip(page, 'Beto')).toBeFocused();
  await page.keyboard.press('Control+y');
  await expect(chip(page, 'Alba')).toBeFocused();

  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z'); // now he was never there
  await expect(chip(page, 'Beto')).toHaveCount(0);
  await expect(chip(page, 'Ana')).toBeFocused();
});

test('a result that disappears gives the focus to its list', async ({ page }) => {
  await createMeeting(page, { minAttendees: '1' });
  for (const slot of [2, 3]) await cell(page, slot).click();
  const results = page.getByRole('region', { name: 'Mejores opciones' });
  await results.getByRole('button', { name: /^09:00 a 10:00/ }).focus();

  await page.keyboard.press('Control+z');
  await expect(results.getByRole('listitem')).toHaveCount(0);
  await expect(results.getByRole('heading', { name: 'Mejores opciones' })).toBeFocused();
});

test('closing a message, or deleting the last meeting, goes to the content', async ({ page }) => {
  await createMeeting(page);
  await page.goto('./');
  await page.getByRole('button', { name: /^Borrar/ }).click();
  await expect(page.getByRole('region', { name: 'Tus reuniones' })).toBeHidden();
  await expect(page.locator('main')).toBeFocused();

  await page.getByRole('button', { name: 'Entendido' }).click();
  await expect(page.locator('main')).toBeFocused();
});

test('going back to the first page goes to its title', async ({ page }) => {
  await createMeeting(page);
  await expect(page.getByRole('heading', { name: 'Proyecto final' })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole('heading', { name: /^Encuentra la hora/ })).toBeFocused();
});
