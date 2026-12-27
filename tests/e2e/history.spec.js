import { createMeeting, expect, test } from './fixtures.js';

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);

test('undoes and redoes with the buttons', async ({ page }) => {
  await createMeeting(page);
  const undo = page.getByRole('button', { name: 'Deshacer' });
  const redo = page.getByRole('button', { name: 'Rehacer' });
  await expect(undo).toBeDisabled();

  await cell(page, 2).click();
  await undo.click();
  await expect(cell(page, 2)).toHaveAttribute('aria-selected', 'false');
  await expect(page.getByRole('status')).toHaveText('Cambio deshecho');
  await expect(undo).toBeDisabled();
  await expect(undo).toBeFocused(); // the keyboard does not lose its place

  await redo.click();
  await expect(cell(page, 2)).toHaveAttribute('aria-selected', 'true');
});

test('undoes and redoes with the keyboard', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 0).click();
  await cell(page, 5).click();
  const selected = page.getByRole('gridcell', { selected: true });

  await page.keyboard.press('Control+z');
  await expect(selected).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect(selected).toHaveCount(0);
  await page.keyboard.press('Control+Shift+z');
  await page.keyboard.press('Control+y');
  await expect(selected).toHaveCount(2);
});
