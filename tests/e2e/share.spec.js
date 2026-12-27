import { toFragment } from '../../src/js/core/encoding.js';
import { createEvent } from '../../src/js/core/time.js';
import { choose, createMeeting, expect, expectNoAxeViolations, test } from './fixtures.js';

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const chip = (page, name) => page.getByRole('radio', { name });
const heading = (page) => page.getByRole('heading', { level: 1 });

/** A meeting of one day that starts on Monday at 9:00. */
function linkTo({ key = '0000000a', title = 'Junta', people = [{}] } = {}) {
  const event = createEvent({
    title,
    dayStarts: [Date.UTC(2026, 10, 16, 15, 0)],
    slotsPerDay: 8,
    minSlots: 2,
    minAttendees: 2,
  });
  const participants = people.map(
    ({ id = '00000001', name = 'Ana', free = [], updatedAt = 1 }) => ({
      id,
      name,
      updatedAt,
      slots: Uint8Array.from({ length: 8 }, (_, slot) => Number(free.includes(slot))),
    }),
  );
  return `./${toFragment({ key, event, participants })}`;
}

test('keeps the meeting in the address, which survives a reload', async ({ page }) => {
  await createMeeting(page, { title: 'Proyecto final' });
  await expect(page).toHaveURL(/#m=.+\.v1$/);
  await expect(page).toHaveTitle('Proyecto final, en Coincide');
  const empty = page.url();
  await cell(page, 3).click();
  await expect(page).not.toHaveURL(empty);

  await page.reload();
  await expect(heading(page)).toHaveText('Proyecto final');
  await expect(chip(page, 'Ana (tú) 0.5 h')).toBeVisible();
});

test('goes back to the form and forward to the meeting', async ({ page }) => {
  await createMeeting(page);
  await page.goBack();
  await expect(heading(page)).toHaveText('Encuentra la hora en que todos pueden');
  await expect(page).toHaveTitle(/^Coincide/);
  await page.goForward();
  await expect(heading(page)).toHaveText('Proyecto final');
});

test('copies the link', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test read the clipboard');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await createMeeting(page);
  await page.getByRole('button', { name: 'Compartir' }).click();
  await page.getByRole('button', { name: 'Copiar enlace' }).click();
  await expect(page.getByText('Enlace copiado.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await page.locator('#shareLink').inputValue(),
  );
});

test('leaves the link selected if the browser does not allow to copy it', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await createMeeting(page);
  await page.getByRole('button', { name: 'Compartir' }).click();
  await page.getByRole('button', { name: 'Copiar enlace' }).click();
  await expect(page.getByText('Copia el texto seleccionado.')).toBeVisible();
  const input = page.locator('#shareLink');
  await expect(input).toBeFocused();
  const selected = await input.evaluate((field) => field.selectionEnd - field.selectionStart);
  expect(selected).toBe((await input.inputValue()).length);
});

test('joins the hours that each person marks in their own device', async ({ page, openDevice }) => {
  await createMeeting(page);
  await cell(page, 2).click();
  await cell(page, 3).click();
  await page.getByRole('button', { name: 'Compartir' }).click();
  const link = await page.locator('#shareLink').inputValue();
  await page.getByRole('button', { name: 'Cerrar' }).click();

  // Beto opens the link, adds himself and marks his hours. Meanwhile, Ana marks one more.
  const other = await openDevice();
  await other.goto(link);
  await expect(chip(other, 'Todos')).toBeChecked();
  await other.getByRole('button', { name: 'No estoy en la lista' }).click();
  await other.getByRole('dialog').getByLabel('Nombre').fill('Beto');
  await other.keyboard.press('Enter');
  await expect(chip(other, 'Beto (tú) 0 h')).toBeChecked();
  for (const slot of [2, 3, 4]) await cell(other, slot).click();
  await other.getByRole('button', { name: 'Compartir' }).click();
  const reply = await other.locator('#shareLink').inputValue();
  await cell(page, 4).click();

  // Ana receives it inside a message.
  await page.getByRole('button', { name: 'Compartir' }).click();
  await page.getByLabel('Pégalo para agregar sus horas').fill(`Ya puse las mías: ${reply} :)`);
  await page.getByRole('button', { name: 'Combinar' }).click();
  await expect(page.locator('#notices')).toContainText('Se agregó Beto.');
  await expect(chip(page, 'Beto 1.5 h')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mejores opciones' })).toContainText(
    '1 h 30 min. Pueden todos, 2 de 2.',
  );

  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(chip(page, 'Beto')).toHaveCount(0);
});

test('merges another copy of the meeting that is written in the address bar', async ({ page }) => {
  const ana = { id: '00000001', name: 'Ana', free: [0, 1], updatedAt: 10 };
  const beto = { id: '00000002', name: 'Beto', free: [1], updatedAt: 10 };
  await page.goto(linkTo({ people: [ana, beto] }));
  await expect(chip(page, 'Ana 1 h')).toBeVisible();

  const newer = { ...ana, free: [0, 1, 2], updatedAt: 20 };
  await page.goto(linkTo({ people: [newer, { ...beto, free: [], updatedAt: 5 }] }));
  await expect(page.locator('#notices')).toContainText('Se actualizó Ana.');
  await expect(chip(page, 'Ana 1.5 h')).toBeVisible();
  await expect(chip(page, 'Beto 0.5 h')).toBeVisible(); // the other copy had an old version

  // The address says what is on the screen, not what was written.
  await page.reload();
  await expect(chip(page, 'Beto 0.5 h')).toBeVisible();

  await page.goto(linkTo({ key: '0000000b', title: 'Otra cosa' }));
  await expect(heading(page)).toHaveText('Otra cosa');
});

test('explains what is wrong with a link that cannot be read', async ({ page }) => {
  const link = linkTo();
  await page.goto(link.slice(0, -10));
  await expect(page.locator('#notices')).toContainText('El enlace está incompleto.');
  await expect(heading(page)).toHaveText('Encuentra la hora en que todos pueden');

  await page.goto(link.replace('.v1', '.v9'));
  await expect(page.locator('#notices')).toContainText('una versión más nueva');
  await page.goto(link.replace('.v1', 'A.v1'));
  await expect(page.locator('#notices')).toContainText('El enlace está dañado');

  // With a meeting open, it stays open and the address is corrected.
  await page.goto(link);
  await expect(heading(page)).toHaveText('Junta');
  await page.goto(link.slice(0, -10));
  await expect(page.locator('#notices')).toContainText('El enlace está incompleto.');
  await expect(heading(page)).toHaveText('Junta');
  await expect(page).toHaveURL(link);
});

test('explains why a copy cannot be merged', async ({ page }) => {
  await page.goto(linkTo());
  await page.getByRole('button', { name: 'Compartir' }).click();
  const field = page.getByLabel('Pégalo para agregar sus horas');
  const submit = page.getByRole('button', { name: 'Combinar' });

  const cases = [
    ['', 'Pega aquí el enlace completo que te mandaron.'],
    ['https://example.com/', 'Pega aquí el enlace completo que te mandaron.'],
    [linkTo().slice(0, -4), 'El enlace está incompleto.'],
    [linkTo({ key: '0000000b' }), 'Ese enlace es de otra reunión.'],
  ];
  for (const [text, message] of cases) {
    await field.fill(text);
    await submit.click();
    await expect(field).toHaveAccessibleDescription(new RegExp(`^${message}`));
    await expect(field).toBeFocused();
  }
  await expectNoAxeViolations(page);
});

test('shows the names of a link as text, whatever they contain', async ({ page }) => {
  const name = '<img src=x onerror=alert(1)>';
  let hasDialog = false;
  page.on('dialog', (dialog) => {
    hasDialog = true;
    return dialog.dismiss();
  });
  await page.goto(
    linkTo({
      title: '<script>alert(2)</script>',
      people: [
        { id: '00000001', name, free: [0, 1, 2] },
        { id: '00000002', name: '"><b>Beto', free: [0, 1] },
      ],
    }),
  );
  await expect(heading(page)).toHaveText('<script>alert(2)</script>');
  await choose(page, 'Beto');
  await expect(page.locator('#person-hint')).toContainText('"><b>Beto');
  await page.getByRole('button', { name: 'Editar a "><b>Beto' }).click();
  await page.keyboard.press('Escape');
  await expect(chip(page, `${name} 1.5 h`)).toBeVisible();
  await expect(page.locator('main img, main script, main b b')).toHaveCount(0);
  expect(hasDialog).toBe(false);
});

test('the link to skip to the content does not touch the address', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have no Tab key');
  await page.goto(linkTo());
  const before = page.url();
  await page.locator('.skip-link').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL(before);
});
