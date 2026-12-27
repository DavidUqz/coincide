import { choose, createMeeting, expect, test } from './fixtures.js';

test.skip(({ isMobile }) => isMobile, 'phones have no keyboard');

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const selected = (page) => page.getByRole('gridcell', { selected: true });

async function press(page, ...keys) {
  for (const key of keys) await page.keyboard.press(key);
}

test('has a single stop in the tab order, and remembers the last cell', async ({ page }) => {
  await createMeeting(page, { days: '14' });
  while (!(await page.evaluate(() => document.activeElement.matches('.cal-cell')))) {
    await press(page, 'Tab');
  }
  await expect(cell(page, 0)).toBeFocused();

  await press(page, 'ArrowDown', 'ArrowRight', 'Tab');
  await expect(page.getByRole('link', { name: 'Código en GitHub' })).toBeFocused();
  await press(page, 'Shift+Tab');
  await expect(cell(page, 28 + 1)).toBeFocused();
});

test('marks and clears with Space and Enter', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 0).focus();
  await press(page, 'ArrowDown', 'Space', 'ArrowRight', 'Enter');
  await expect(cell(page, 1)).toHaveAttribute('aria-selected', 'true');
  await expect(cell(page, 28 + 1)).toHaveAttribute('aria-selected', 'true');

  await press(page, 'Enter');
  await expect(selected(page)).toHaveCount(1);
  await press(page, 'Control+z');
  await expect(selected(page)).toHaveCount(2);
  await press(page, 'Control+z', 'Control+z');
  await expect(selected(page)).toHaveCount(0);
  await expect(cell(page, 28 + 1)).toBeFocused();
});

test('marks a rectangle with Shift, as a single step', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 2).focus();
  await page.keyboard.down('Shift');
  await press(page, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp');
  await expect(selected(page)).toHaveCount(3 * 2);
  await page.keyboard.up('Shift');
  await expect(cell(page, 28 + 4)).toBeFocused();

  await press(page, 'Control+z');
  await expect(selected(page)).toHaveCount(0);
});

test('goes on with what was being marked, also after releasing Shift', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 0).focus();
  await press(page, 'Space', 'Shift+ArrowDown', 'Shift+ArrowDown');
  await expect(cell(page, 0)).toHaveText('08:00 a 09:30');

  // Starting again from a marked cell clears, as with the mouse.
  await press(page, 'ArrowUp', 'Shift+ArrowDown');
  await expect(cell(page, 0)).toHaveText('08:00 a 08:30');
});

test('cancels the selection with Escape, and keeps it when the focus leaves', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 0).focus();
  await page.keyboard.down('Shift');
  await press(page, 'ArrowDown', 'Escape');
  await expect(selected(page)).toHaveCount(0);

  await press(page, 'ArrowDown', 'Tab');
  await page.keyboard.up('Shift');
  await expect(selected(page)).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Deshacer' })).toBeEnabled();
});

test('never hides the focused cell behind the days or the hours', async ({ page }) => {
  await createMeeting(page, { days: '14', startHour: '0', endHour: '24' });
  await cell(page, 0).focus();

  const isInSight = () =>
    page.evaluate(() => {
      const box = document.activeElement.getBoundingClientRect();
      const { bottom } = document.querySelector('.cal-head').getBoundingClientRect();
      const { right } = document.querySelector('.cal-time').getBoundingClientRect();
      const scroller = document.querySelector('.cal-scroller').getBoundingClientRect();
      return (
        box.top >= bottom - 1 &&
        box.left >= right - 1 &&
        box.right <= scroller.right + 1 &&
        box.bottom <= Math.min(scroller.bottom, window.innerHeight) + 1
      );
    });

  const route = ['Control+End', ...Array(30).fill('ArrowUp'), ...Array(13).fill('ArrowLeft')];
  for (const key of [...route, 'End', 'PageUp', 'PageDown', 'Control+Home']) {
    await press(page, key);
    expect(await isInSight(), key).toBe(true);
  }
});

test('continues from the cell that was clicked', async ({ page }) => {
  await createMeeting(page);
  await cell(page, 28 * 2 + 3).click();
  await press(page, 'Shift+ArrowDown');
  await expect(cell(page, 28 * 2 + 3)).toHaveText('09:30 a 10:30');
});

test('explains the keys only to whoever uses them', async ({ page }) => {
  await createMeeting(page);
  const help = page.locator('#keyboard-help');
  await cell(page, 5).click();
  await expect(help).toBeHidden();
  await expect(page.getByRole('grid')).toHaveAccessibleDescription(/^Usa las flechas/);
  await press(page, 'ArrowDown');
  await expect(help).toBeVisible();

  // In the view of the group they would be wrong: nothing can be marked there.
  await choose(page, 'Todos');
  await cell(page, 5).focus();
  await press(page, 'ArrowDown');
  await expect(cell(page, 6)).toBeFocused();
  await expect(help).toBeHidden();
  await expect(page.getByRole('grid')).toHaveAccessibleDescription('');
});
