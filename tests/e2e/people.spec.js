import {
  addPerson,
  choose,
  createMeeting,
  expect,
  expectNoAxeViolations,
  test,
} from './fixtures.js';

const chip = (page, name) => page.getByRole('radio', { name });
const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const selected = (page) => page.getByRole('gridcell', { selected: true });

test('keeps the hours of each person apart', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 2).click();
  await cell(page, 3).click();
  await expect(chip(page, 'Ana (tú) 1 h')).toBeChecked();

  await addPerson(page, 'Beto');
  await expect(chip(page, 'Beto 0 h')).toBeChecked();
  await expect(chip(page, 'Beto')).toBeFocused();
  await expect(page.getByRole('grid', { name: 'Disponibilidad de Beto' })).toBeVisible();
  await expect(selected(page)).toHaveCount(0);
  await cell(page, 3).click();

  await choose(page, 'Ana');
  await expect(selected(page)).toHaveCount(2);
  await expect(chip(page, 'Beto 0.5 h')).toBeVisible();
});

test('the calendar stays in its place while somebody marks', async ({ page }) => {
  // At this width the calendar used to jump: the chip of Beto fitted in the first line with "0 h"
  // and "1 h", but not with "0.5 h".
  await page.setViewportSize({ width: 360, height: 800 });
  await createMeeting(page);
  await addPerson(page, 'Beto');

  const position = () =>
    page.locator('.cal').evaluate((it) => it.getBoundingClientRect().top + window.scrollY);
  const before = await position();
  for (const slot of [2, 3, 4]) {
    await cell(page, slot).click();
    await expect(cell(page, slot)).toHaveAttribute('aria-selected', 'true');
    expect(await position()).toBe(before);
  }
});

test('shows how many people can in the view of the group', async ({ page, isMobile }) => {
  await createMeeting(page, { startHour: '9', endHour: '12' });
  for (const slot of [0, 1, 2]) await cell(page, slot).click();
  await addPerson(page, 'Beto');
  for (const slot of [1, 2, 3]) await cell(page, slot).click();
  await choose(page, 'Todos');

  await expect(page.getByRole('grid', { name: 'Disponibilidad del grupo' })).toHaveAttribute(
    'aria-readonly',
    'true',
  );
  await expect(cell(page, 1)).toHaveText('2');
  await expect(cell(page, 1)).toHaveAccessibleName(
    'lunes 16 de noviembre, 09:30 a 10:00. Pueden todos, 2 de 2.',
  );

  // The calendar only says how many. The line above it says who.
  if (isMobile) await cell(page, 3).tap();
  else await cell(page, 3).click();
  await expect(page.locator('#group-hint')).toHaveText(
    'Lunes 16 de noviembre, 10:30 a 11:00. Puede 1 de 2. Falta Ana.',
  );
  await expect(cell(page, 3)).toHaveText('1'); // clicking there does not mark anything
  await expect(page.getByRole('button', { name: 'Editar' })).toBeHidden();
});

test('renames and removes somebody, and both can be undone', async ({ page }) => {
  await createMeeting(page);
  await addPerson(page, 'Beto');
  await cell(page, 0).click();

  await page.getByRole('button', { name: 'Editar a Beto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar a Beto' });
  await dialog.getByLabel('Nombre').fill('Alberto');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(chip(page, 'Alberto 0.5 h')).toBeChecked();

  await page.getByRole('button', { name: 'Editar a Alberto' }).click();
  await page.getByRole('button', { name: 'Quitar de la reunión' }).click();
  await expect(chip(page, 'Alberto')).toHaveCount(0);
  await expect(chip(page, 'Ana')).toBeChecked();
  await expect(chip(page, 'Ana')).toBeFocused();
  await expect(page.locator('#status')).toContainText('Alberto ya no está en la reunión');

  await page.keyboard.press('Control+z');
  await expect(chip(page, 'Alberto 0.5 h')).toBeChecked();
  await page.keyboard.press('Control+z');
  await expect(chip(page, 'Beto 0.5 h')).toBeChecked();
});

test('undoing with the keyboard never loses the focus', async ({ page }) => {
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

test('asks for a name, and only warns when it is repeated', async ({ page }) => {
  await createMeeting(page);
  await page.getByRole('button', { name: 'Agregar a alguien' }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByLabel('Nombre');
  await expect(name).toBeFocused();

  await dialog.getByRole('button', { name: 'Agregar' }).click();
  await expect(name).toHaveAccessibleDescription('Escribe un nombre, de hasta 40 caracteres.');
  await expect(name).toBeFocused();

  await name.fill('ana');
  await expect(dialog.getByText('Ya hay alguien que se llama Ana.')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio')).toHaveCount(3); // Todos, Ana, ana
});

test('the last person cannot be removed', async ({ page }) => {
  await createMeeting(page);
  await page.getByRole('button', { name: 'Editar a Ana' }).click();
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quitar de la reunión' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Editar a Ana' })).toBeFocused();
});

for (const colorScheme of ['light', 'dark']) {
  test(`has no detectable accessibility problems (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await createMeeting(page, { days: '3', startHour: '9', endHour: '12' });
    for (const slot of [0, 1, 2, 3]) await cell(page, slot).click();
    for (const [name, slots] of [
      ['Beto', [1, 2, 3]],
      ['Cami', [2, 3]],
      ['Dani', [3]],
    ]) {
      await addPerson(page, name);
      for (const slot of slots) await cell(page, slot).click();
    }
    await choose(page, 'Todos');
    await expect(cell(page, 3)).toHaveAttribute('data-level', '4');
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'Agregar a alguien' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Agregar' }).click();
    await expectNoAxeViolations(page);
  });
}
