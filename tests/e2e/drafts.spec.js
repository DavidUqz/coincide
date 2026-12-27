import { addPerson, createMeeting, expect, expectNoAxeViolations, test } from './fixtures.js';

const cell = (page, slot) => page.locator(`[data-slot="${slot}"]`);
const chip = (page, name) => page.getByRole('radio', { name });
const recent = (page) => page.getByRole('region', { name: 'Tus reuniones en este dispositivo' });

/** The link as the person would copy it, with every change included. */
async function linkOf(page) {
  await page.getByRole('button', { name: 'Compartir' }).click();
  const link = await page.locator('#shareLink').inputValue();
  await page.getByRole('button', { name: 'Cerrar' }).click();
  return link;
}

test('finds the meeting again in the first page, with the hours of the person', async ({
  page,
}) => {
  await createMeeting(page);
  await expect(page.locator('#person-hint')).toContainText(/horas en que puedes\./);
  await cell(page, 3).click();
  await page.getByRole('link', { name: 'Nueva reunión' }).click(); // before the change is written

  await expect(recent(page)).toContainText('Desde el lunes 16 de noviembre, 1 persona');
  await recent(page).getByRole('link', { name: 'Proyecto final' }).click();
  await expect(chip(page, 'Ana (tú) 0.5 h')).toBeChecked();
});

test('deletes a meeting from the device, and can undo it', async ({ page }) => {
  await createMeeting(page, { title: 'Una' });
  await page.clock.setFixedTime(new Date('2026-11-14T10:01:00-06:00'));
  await createMeeting(page, { title: 'Otra' });
  await page.goto('./');
  await expect(recent(page).getByRole('link')).toHaveText(['Otra', 'Una']);
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Borrar «Otra» de este dispositivo' }).click();
  await expect(recent(page).getByRole('link')).toHaveText(['Una']);
  await expect(recent(page).getByRole('heading')).toBeFocused();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(recent(page).getByRole('link')).toHaveCount(2);

  await page.getByRole('button', { name: 'Borrar «Una» de este dispositivo' }).click();
  await page.getByRole('button', { name: 'Borrar «Otra» de este dispositivo' }).click();
  await expect(recent(page)).toBeHidden();
  await page.reload();
  await expect(recent(page)).toBeHidden();
});

test('adds what a link brings to what the device already has', async ({ page, openDevice }) => {
  await createMeeting(page);
  const link = await linkOf(page);
  await cell(page, 5).click(); // after sharing
  await page.getByRole('link', { name: 'Nueva reunión' }).click();

  const beto = await openDevice();
  await beto.goto(link);
  await addPerson(beto, 'Beto');
  await cell(beto, 5).click();
  await page.goto(await linkOf(beto));

  await expect(page.locator('#notices')).toContainText('Se agregó Beto.');
  await expect(chip(page, 'Ana (tú) 0.5 h')).toBeChecked();
  await expect(chip(page, 'Beto 0.5 h')).toBeVisible();
});

test('asks who the person is when they open the link of somebody else', async ({
  page,
  openDevice,
}) => {
  await createMeeting(page);
  await addPerson(page, 'Beto');
  const link = await linkOf(page);

  const beto = await openDevice();
  await beto.goto(link);
  const question = beto.getByRole('region', { name: '¿Quién eres?' });
  await expect(question).toBeVisible();
  await expect(chip(beto, 'Todos')).toBeChecked();
  await expectNoAxeViolations(beto);
  await question.getByRole('button', { name: 'Beto' }).click();
  await expect(question).toBeHidden();
  await expect(chip(beto, 'Beto (tú) 0 h')).toBeChecked();
  await expect(chip(beto, 'Beto (tú) 0 h')).toBeFocused();

  // It is remembered the next time.
  await expect
    .poll(() => beto.evaluate(() => Object.values(localStorage).join()))
    .toContain('selfId');
  await beto.goto('./');
  await beto.goto(link);
  await expect(chip(beto, 'Beto (tú) 0 h')).toBeChecked();
  await expect(question).toBeHidden();

  // It can be corrected.
  await beto.getByRole('button', { name: 'Editar a Beto' }).click();
  await beto.getByLabel('Soy yo').uncheck();
  await beto.getByRole('button', { name: 'Guardar' }).click();
  await expect(chip(beto, 'Beto 0 h')).toBeChecked();
});

test('lets somebody only look', async ({ page, openDevice }) => {
  await createMeeting(page);
  const guest = await openDevice();
  await guest.goto(await linkOf(page));
  await guest.getByRole('button', { name: 'Solo quiero ver' }).click();
  await expect(guest.getByRole('region', { name: '¿Quién eres?' })).toBeHidden();
  await expect(chip(guest, 'Todos')).toBeChecked();
});

test('keeps two tabs of the same browser equal', async ({ page, openTab }) => {
  await createMeeting(page);
  const tab = await openTab();
  await tab.goto(await linkOf(page));
  await expect(chip(tab, 'Ana (tú) 0 h')).toBeChecked();

  await addPerson(tab, 'Beto');
  await cell(tab, 0).click();
  await expect(chip(page, 'Beto 0.5 h')).toBeVisible();
  await cell(page, 1).click();
  await expect(chip(tab, 'Ana (tú) 0.5 h')).toBeVisible();
});

test('works without permission to store anything, and says it', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Access is denied for this document.', 'SecurityError');
      },
    });
  });
  await createMeeting(page);
  await expect(page.locator('#notices')).toContainText('Copia el enlace para no perderla.');
  await cell(page, 0).click();
  await expect(chip(page, 'Ana (tú) 0.5 h')).toBeVisible();
});
