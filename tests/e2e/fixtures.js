import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

export { expect };

/** Saturday, two days before the week used in most tests. */
const NOW = new Date('2026-11-14T10:00:00-06:00');

export const test = base.extend({
  /** What the holiday API answers. In an object because Playwright gives arrays another meaning. */
  holidayApi: [{ answer: [] }, { option: true }],

  page: async ({ page, holidayApi }, use) => {
    const expectNoErrors = await prepare(page, holidayApi);
    await use(page);
    expectNoErrors();
  },

  /** Another page of the same browser: it shares what is stored with `page`. */
  openTab: async ({ context, holidayApi }, use) => {
    const checks = [];
    await use(async () => {
      const tab = await context.newPage();
      checks.push(await prepare(tab, holidayApi));
      return tab;
    });
    for (const expectNoErrors of checks) expectNoErrors();
  },

  /** A page in the device of somebody else: it shares nothing with `page`. */
  openDevice: async ({ browser, holidayApi }, use) => {
    const devices = [];
    await use(async (options) => {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      devices.push({ context, expectNoErrors: await prepare(page, holidayApi) });
      return page;
    });
    for (const { context, expectNoErrors } of devices) {
      expectNoErrors();
      await context.close();
    }
  },
});

/**
 * Fixes the date and the answers of the network.
 *
 * @returns a function that fails if the console reported any error, which includes violations of
 *   the Content Security Policy
 */
async function prepare(page, holidayApi) {
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  // The tests never reach the real API.
  await page.route('https://nagerholidays.com/**', (route) =>
    route.fulfill({ json: holidayApi.answer, headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.clock.setFixedTime(NOW);
  return () => expect(errors).toEqual([]);
}

/** Fills in the form and creates a meeting that starts on Monday, November 16, 2026. */
export async function createMeeting(page, fields = {}) {
  const { ownerName, title, startDate, ...rest } = {
    ownerName: 'Ana',
    title: 'Proyecto final',
    startDate: '2026-11-16',
    ...fields,
  };
  await page.goto('./');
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
  // These two are part of WCAG 2.2 AA, but axe does not run them by default.
  const extraRules = {
    'target-size': { enabled: true },
    'label-content-name-mismatch': { enabled: true },
  };
  const { violations } = await new AxeBuilder({ page }).options({ rules: extraRules }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`)).toEqual([]);
}
