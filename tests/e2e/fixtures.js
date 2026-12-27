import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

export { expect };

/** Saturday, two days before the week used in most tests. */
const NOW = new Date('2026-11-14T10:00:00-06:00');

export const test = base.extend({
  /** What the holiday API answers. In an object because Playwright gives arrays another meaning. */
  holidayApi: [{ answer: [] }, { option: true }],

  /** Every test fails if the console reports an error, which includes violations of the CSP. */
  page: async ({ page, holidayApi }, use) => {
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    // The tests never reach the real API.
    await page.route('https://nagerholidays.com/**', (route) =>
      route.fulfill({
        json: holidayApi.answer,
        headers: { 'access-control-allow-origin': '*' },
      }),
    );

    await page.clock.setFixedTime(NOW);
    await use(page);
    expect(errors).toEqual([]);
  },
});

/** Fills in the form and creates a meeting that starts on Monday, November 16, 2026. */
export async function createMeeting(page, fields = {}) {
  const { ownerName, title, startDate, ...rest } = {
    ownerName: 'Ana',
    title: 'Proyecto final',
    startDate: '2026-11-16',
    ...fields,
  };
  await page.goto('/');
  await page.getByLabel('Tu nombre').fill(ownerName);
  await page.getByLabel('Título de la reunión').fill(title);
  await page.getByLabel('Primer día').fill(startDate);
  for (const [id, value] of Object.entries(rest)) {
    const field = page.locator(`#${id}`);
    if (id === 'minAttendees') await field.fill(value);
    else await field.selectOption(value);
  }
  await page.getByRole('button', { name: 'Crear reunión' }).click();
}

export async function addPerson(page, name) {
  await page.getByRole('button', { name: 'Agregar a alguien' }).click();
  await page.getByRole('dialog').getByLabel('Nombre').fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Agregar' }).click();
}

/** Shows the hours of a person, or of everybody with "Todos". */
export async function choose(page, name) {
  await page.locator('.chip', { hasText: name }).click();
}

/** Automatic accessibility rules. They find some kinds of problems, not all of them. */
export async function expectNoAxeViolations(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`)).toEqual([]);
}
