import { createMeeting, expect, test } from './fixtures.js';

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const selected = (page) => page.getByRole('gridcell', { selected: true });

async function centerOf(page, slot) {
  const { x, y, width, height } = await cell(page, slot).boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
}

async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
}

test.describe('with a mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'phones have no mouse');

  test('marks a rectangle, and one undo clears all of it', async ({ page }) => {
    await createMeeting(page); // 28 slots per day
    await drag(page, await centerOf(page, 2), await centerOf(page, 28 + 5));
    await page.mouse.up();
    await expect(selected(page)).toHaveCount(2 * 4);

    await page.keyboard.press('Control+z');
    await expect(selected(page)).toHaveCount(0);
  });

  test('recovers the cells that are left out when the rectangle shrinks', async ({ page }) => {
    await createMeeting(page);
    const [first, middle, far] = [2, 4, 28 * 2 + 8];
    await cell(page, 28 + 6).click(); // already marked, inside the largest rectangle
    await drag(page, await centerOf(page, first), await centerOf(page, far));
    await expect(selected(page)).toHaveCount(3 * 7);

    const back = await centerOf(page, middle);
    await page.mouse.move(back.x, back.y, { steps: 8 });
    await page.mouse.up();
    await expect(selected(page)).toHaveCount(3 + 1);
    await expect(cell(page, 28 + 6)).toHaveAttribute('aria-selected', 'true');
  });

  test('clears when it starts over a marked slot', async ({ page }) => {
    await createMeeting(page);
    await drag(page, await centerOf(page, 0), await centerOf(page, 9));
    await page.mouse.up();
    await drag(page, await centerOf(page, 4), await centerOf(page, 9));
    await page.mouse.up();
    await expect(selected(page)).toHaveCount(4);
  });

  test('can start over the text of a block and end outside the calendar', async ({ page }) => {
    await createMeeting(page);
    await cell(page, 2).click();
    const text = await page.getByText('09:00 a 09:30', { exact: true }).boundingBox();
    const start = { x: text.x + text.width / 2, y: text.y + text.height / 2 };
    await drag(page, start, { x: start.x, y: 5 });
    await page.mouse.up();
    await expect(selected(page)).toHaveCount(0);

    await cell(page, 5).click(); // the previous drag has really ended
    await expect(selected(page)).toHaveCount(1);
  });

  test('ends the drag when the button is released out of the window', async ({ page }) => {
    await createMeeting(page);
    const [start, end] = [await centerOf(page, 2), await centerOf(page, 5)];
    await drag(page, start, end);
    await page.mouse.move(-20, end.y);
    await page.mouse.up(); // Firefox does not tell the page, at least when a test does it

    await page.mouse.move(start.x, start.y);
    await expect(selected(page)).toHaveCount(4);
    await page.getByRole('button', { name: 'Agregar a alguien' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('goes back to how it was with Escape', async ({ page }) => {
    await createMeeting(page);
    await drag(page, await centerOf(page, 2), await centerOf(page, 8));
    await page.keyboard.press('Escape');
    await expect(selected(page)).toHaveCount(0);
    await page.mouse.up();
    await expect(selected(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Deshacer' })).toBeDisabled();
  });

  test('scrolls by itself at the edge to reach the hours that are not visible', async ({
    page,
  }) => {
    await createMeeting(page, { startHour: '0', endHour: '24' });
    const start = await centerOf(page, 10);
    const { height } = page.viewportSize();
    await drag(page, start, { x: start.x, y: height - 10 });
    await expect(cell(page, 47)).toHaveAttribute('aria-selected', 'true', { timeout: 10_000 });
    await page.mouse.up();
    await expect(cell(page, 10)).toHaveText('05:00 a 00:00');
  });

  test('a slow click next to the edge is still a click', async ({ page }) => {
    await createMeeting(page, { startHour: '0', endHour: '24' });
    const { x } = await centerOf(page, 10);
    const y = page.viewportSize().height - 30;
    await page.mouse.click(x, y, { delay: 300 });
    await expect(selected(page)).toHaveCount(1);
    await page.mouse.click(x, y); // it has not moved, so this clears the same slot
    await expect(selected(page)).toHaveCount(0);

    // Moving towards the edge is asking for the hours beyond it.
    await drag(page, { x, y }, { x, y: y + 20 });
    await expect(cell(page, 47)).toHaveAttribute('aria-selected', 'true', { timeout: 10_000 });
    await page.mouse.up();
  });
});

test.describe('with a finger', () => {
  test.skip(({ isMobile }) => !isMobile, 'only on touch screens');

  /** Playwright has no swipe, so it is sent through the protocol of the browser. */
  async function swipe(page, from, to) {
    const client = await page.context().newCDPSession(page);
    const send = (type, touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [from]);
    for (let i = 1; i <= 8; i++) {
      const step = (axis) => from[axis] + ((to[axis] - from[axis]) * i) / 8;
      await send('touchMove', [{ x: step('x'), y: step('y') }]);
    }
    await send('touchEnd', []);
  }

  test('a tap marks one slot', async ({ page }) => {
    await createMeeting(page);
    await cell(page, 3).tap();
    await expect(selected(page)).toHaveCount(1);
  });

  test('a swipe scrolls the calendar and marks nothing', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium can receive a swipe from a test');
    await createMeeting(page);
    await page.locator('.cal-scroller').scrollIntoViewIfNeeded();
    await swipe(page, await centerOf(page, 9), await centerOf(page, 2));
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('.cal-scroller').scrollTop + window.scrollY),
      )
      .toBeGreaterThan(50);
    await expect(selected(page)).toHaveCount(0);
  });

  test('a swipe marks several slots in the painting mode', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium can receive a swipe from a test');
    await createMeeting(page);
    const paintMode = page.getByRole('button', { name: 'Pintar' });
    await paintMode.tap();
    await expect(paintMode).toHaveAttribute('aria-pressed', 'true');

    await swipe(page, await centerOf(page, 2), await centerOf(page, 7));
    await expect(selected(page)).toHaveCount(6);
    await expect(cell(page, 2)).toHaveText('09:00 a 12:00');
  });
});
