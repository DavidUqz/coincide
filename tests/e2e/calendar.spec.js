import {
  addPerson,
  choose,
  createMeeting,
  expect,
  expectNoAxeViolations,
  test,
} from './fixtures.js';

test('draws one row per half hour and one column per day', async ({ page }) => {
  await createMeeting(page, { days: '5', startHour: '9', endHour: '13' });
  const grid = page.getByRole('grid', { name: 'Disponibilidad de Ana' });

  await expect(grid.getByRole('row')).toHaveCount(1 + 8);
  await expect(grid.getByRole('gridcell')).toHaveCount(5 * 8);
  await expect(grid.getByRole('columnheader', { name: 'viernes 20 de noviembre' })).toBeAttached();
  await expect(grid.getByRole('rowheader', { name: '12:30' })).toBeAttached();
  await expect(
    grid.getByRole('gridcell', { name: 'lunes 16 de noviembre, 09:00 a 09:30' }),
  ).toBeVisible();
});

test('joins consecutive slots in one block with its hours', async ({ page }) => {
  await createMeeting(page, { startHour: '9', endHour: '13' });
  const cell = (time) => page.getByRole('gridcell', { name: `lunes 16 de noviembre, ${time}` });

  await cell('10:00').click();
  await cell('10:30').click();
  await cell('11:00').click();
  await expect(cell('10:00')).toHaveText('10:00 a 11:30');
  await expect(cell('10:30')).toHaveText('');
  await expect(cell('10:00')).toHaveAccessibleName(
    'lunes 16 de noviembre, 10:00 a 10:30. Bloque de 10:00 a 11:30',
  );
  await expect(page.getByRole('gridcell', { selected: true })).toHaveCount(3);

  await cell('10:30').click();
  await expect(cell('10:00')).toHaveText('10:00 a 10:30');
  await expect(cell('11:00')).toHaveText('11:00 a 11:30');
});

test('moves one day at a time when the days do not fit', async ({ page, isMobile }) => {
  await createMeeting(page, { days: '14' });
  const header = (name) => page.getByRole('columnheader', { name });
  const next = page.getByRole('button', { name: 'Día siguiente' });

  await expect(page.getByRole('button', { name: 'Día anterior' })).toBeDisabled();
  await page.locator('.cal-scroller').scrollIntoViewIfNeeded();
  if (isMobile) {
    await expect(header('lunes 16')).toBeInViewport();
    await expect(header('martes 17')).not.toBeInViewport();
    await next.click();
    await expect(header('martes 17')).toBeInViewport({ ratio: 0.99 });
    await expect(header('miércoles 18')).not.toBeInViewport();
  }

  while (await next.isEnabled()) {
    await next.click();
    await page.waitForTimeout(400); // smooth scrolling
  }
  await expect(header('domingo 29')).toBeInViewport({ ratio: 0.99 });
});

async function expectToFit(view) {
  const [content, screen] = await view.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return [scrollWidth, clientWidth];
  });
  expect(content).toBeLessThanOrEqual(screen);
}

test('fits in the narrowest screen, without scrolling the page sideways', async ({
  page,
  openDevice,
}) => {
  const narrow = { width: 320, height: 640 };
  await page.setViewportSize(narrow);
  await createMeeting(page, {
    days: '14',
    title: 'Unapalabramuylargaquenosepuedecortarenningunaparte',
  });
  await expectToFit(page);
  await addPerson(page, 'Maximiliano Alejandro Fernández-Castañeda');
  await expectToFit(page);
  await choose(page, 'Todos');
  await expectToFit(page);
  await page.getByRole('button', { name: 'Compartir' }).click();
  await expectToFit(page);
  const link = await page.locator('#shareLink').inputValue();

  const visitor = await openDevice();
  await visitor.setViewportSize(narrow);
  await visitor.goto(link);
  await expect(visitor.getByRole('region', { name: '¿Quién eres?' })).toBeVisible();
  await expectToFit(visitor);
  await page.goto('./');
  await expect(page.getByRole('region', { name: 'Tus reuniones' })).toBeVisible();
  await expectToFit(page);
});

test('fits in the narrowest screen with the letters at twice their size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    });
  });
  await page.goto('./');
  await expectToFit(page);
  await createMeeting(page);
  await expectToFit(page);
  await addPerson(page, 'Beto');
  await page.getByRole('button', { name: 'Compartir' }).click();
  await expectToFit(page);
});

for (const colorScheme of ['light', 'dark']) {
  test(`has no detectable accessibility problems (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await createMeeting(page, { days: '3', startHour: '9', endHour: '12' });
    await page.locator('[data-slot="1"]').click();
    await expectNoAxeViolations(page);
  });
}

test.describe('in a time zone that changes its clocks', () => {
  test.use({ timezoneId: 'America/Tijuana' });

  test('keeps every day at the same local time', async ({ page }) => {
    await createMeeting(page, { startDate: '2026-10-31', days: '2' });
    await expect(
      page.getByRole('gridcell', { name: 'domingo 1 de noviembre, 08:00 a 08:30' }),
    ).toBeAttached();
    await expect(page.locator('.cal-shift')).toHaveCount(0);
  });
});

test('somebody in another time zone reads their own hours and dates', async ({
  page,
  openDevice,
}) => {
  // From 08:00 to 22:00 in Mexico City is from 15:00 to 05:00 in Madrid.
  await createMeeting(page, { days: '2', minAttendees: '1' });
  for (const slot of [18, 19]) await page.locator(`[data-slot="${slot}"]`).click();
  await page.getByRole('button', { name: 'Compartir' }).click();
  const link = await page.locator('#shareLink').inputValue();
  const result = (view) => view.locator('#results').getByRole('listitem');
  await expect(result(page)).toContainText('lunes 16 de noviembre 17:00 a 18:00');
  await expect(page.locator('.cal-next-day')).toHaveCount(0);

  const madrid = await openDevice({ timezoneId: 'Europe/Madrid' });
  await madrid.goto(link);
  await expect(result(madrid)).toContainText('martes 17 de noviembre 00:00 a 01:00');
  await expect(madrid.locator('#event-summary')).toContainText('15:00 a 05:00 del día siguiente');
  await expect(madrid.getByRole('rowheader', { name: '00:00 +1 día' })).toBeAttached();
  await expect(madrid.locator('.cal-next-day')).toHaveCount(1);
});
