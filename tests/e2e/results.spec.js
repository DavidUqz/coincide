import { addPerson, createMeeting, expect, test } from './fixtures.js';

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const results = (page) => page.getByRole('region', { name: 'Mejores opciones' });

async function mark(page, ...slots) {
  for (const slot of slots) await cell(page, slot).click();
}

test('ranks the best hours while people mark them', async ({ page }) => {
  await createMeeting(page, { startHour: '9', endHour: '13' }); // 8 slots per day
  await expect(results(page)).toContainText('Aquí aparecerán las horas en que coinciden');
  await mark(page, 0, 1, 2, 3);
  await expect(results(page)).toContainText('Buscan al menos 2 personas y por ahora hay 1');

  await addPerson(page, 'Beto');
  await mark(page, 1);
  await expect(results(page)).toContainText('pero no las mismas durante 1 h');
  await mark(page, 2, 3, 4);

  const items = results(page).getByRole('listitem');
  await expect(items).toHaveCount(1);
  await expect(items).toContainText('lunes 16 de noviembre 09:30 a 11:00');
  await expect(items).toContainText('1 h 30 min. Pueden todos, 2 de 2.');

  await addPerson(page, 'Cami');
  await mark(page, 2, 3, 4);
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('10:00 a 11:00');
  await expect(items.nth(1)).toContainText('Pueden 2 de 3. Falta Cami.');
  await expect(items.nth(2)).toContainText('Pueden 2 de 3. Falta Ana.');
});

test('frames the chosen result in the calendar of the group', async ({ page }) => {
  await createMeeting(page, { startHour: '0', endHour: '24', minAttendees: '1' });
  const [first, last] = [48 * 6 + 40, 48 * 6 + 43]; // on Sunday, from 20:00 to 22:00
  await cell(page, first).click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+Home');

  const result = results(page).getByRole('button', { name: '20:00 a 22:00' });
  await result.click();
  await expect(result).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('radio', { name: 'Todos' })).toBeChecked();
  await expect(cell(page, first)).toBeInViewport();
  await expect(cell(page, last)).toBeInViewport();
  await expect(cell(page, first)).toBeFocused();

  // The frame covers exactly the cells of the block, with its border around them.
  const boxOf = (selector) => page.locator(selector).boundingBox();
  const [frame, top, bottom] = await Promise.all(
    ['.cal-shown', `[data-slot="${first}"]`, `[data-slot="${last}"]`].map(boxOf),
  );
  expect(Math.abs(frame.x - top.x)).toBeLessThan(4);
  expect(Math.abs(frame.width - top.width)).toBeLessThan(8);
  expect(Math.abs(frame.y - top.y)).toBeLessThan(4);
  expect(Math.abs(frame.y + frame.height - (bottom.y + bottom.height))).toBeLessThan(4);

  await result.click();
  await expect(result).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.cal-shown')).toBeHidden();
});
