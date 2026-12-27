import { readFile } from 'node:fs/promises';
import {
  addPerson,
  choose,
  createMeeting,
  expect,
  expectNoAxeViolations,
  test,
} from './fixtures.js';

const answer = JSON.parse(
  await readFile(new URL('../fixtures/holidays-mx-2026.json', import.meta.url), 'utf8'),
);
const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const results = (page) => page.getByRole('region', { name: 'Mejores opciones' });

test.describe('with holidays', () => {
  test.use({ holidayApi: { answer } });

  test('marks the day in the calendar and does not propose its hours', async ({ page }) => {
    await createMeeting(page, { startHour: '9', endHour: '13', minAttendees: '1' }); // 8 slots a day
    await expect(
      page.getByRole('columnheader', { name: 'lunes 16 de noviembre, Día de la Revolución' }),
    ).toBeVisible();
    await expect(cell(page, 0)).toHaveAccessibleName(
      'lunes 16 de noviembre, Día de la Revolución, 09:00 a 09:30',
    );
    await expect(cell(page, 8)).toHaveAccessibleName('martes 17 de noviembre, 09:00 a 09:30');

    for (const slot of [0, 1, 2]) await cell(page, slot).click();
    await expect(results(page)).toContainText('Todas las horas marcadas son de días festivos');
    for (const slot of [8, 9]) await cell(page, slot).click();
    await expect(results(page).locator('.result:visible')).toHaveCount(1);
    await expect(results(page).locator('.result:visible')).toContainText('martes 17');

    const skip = page.getByRole('checkbox', { name: 'No proponer días festivos' });
    await expect(skip).toBeChecked();
    await skip.uncheck();
    await expect(results(page).locator('.result:visible').first()).toContainText('lunes 16');
    await expect(results(page).locator('.result:visible')).toHaveCount(2);
  });

  test('says the name of the holiday in the view of the group too', async ({ page }) => {
    await createMeeting(page, { startHour: '9', endHour: '13' });
    await cell(page, 0).click();
    await addPerson(page, 'Beto');
    await choose(page, 'Todos');
    await cell(page, 0).click();
    await expect(page.locator('#group-hint')).toHaveText(
      'Lunes 16 de noviembre, Día de la Revolución, 09:00 a 09:30. Puede 1 de 2. Falta Beto.',
    );
    await expectNoAxeViolations(page);
  });

  test('asks only once per week', async ({ page }) => {
    let requests = 0;
    page.on('request', (request) => {
      if (request.url().startsWith('https://nagerholidays.com')) requests++;
    });
    await createMeeting(page);
    await expect(results(page).getByText('Día de la Revolución')).toBeVisible();
    await page.reload();
    await expect(results(page).getByText('Día de la Revolución')).toBeVisible();
    expect(requests).toBe(1);
  });
});

test('shows nothing about holidays when there are none', async ({ page }) => {
  await createMeeting(page);
  await expect(page.getByRole('grid')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'No proponer días festivos' })).toBeHidden();
  await expect(page.locator('#holidays-failure')).toBeHidden();
});

test.describe('when the API answers something else', () => {
  test.use({ holidayApi: { answer: { message: 'Moved to v5' } } });

  test('says that it could not check, and everything else works', async ({ page }) => {
    await createMeeting(page, { minAttendees: '1' });
    await expect(page.locator('#holidays-failure')).toBeVisible();
    await cell(page, 0).click();
    await cell(page, 1).click();
    await expect(results(page).locator('.result:visible')).toHaveCount(1);
  });
});
