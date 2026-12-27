import { addPerson, createMeeting, expect, test } from './fixtures.js';

/**
 * The main path from beginning to end. After each deployment it also runs against the published
 * site, where the address, the headers and the server are different.
 */
test('a group finds its best hour', async ({ page, openDevice }) => {
  const cell = (where, slot) => where.locator(`[data-slot="${slot}"]`);
  await createMeeting(page, { title: 'Prueba de humo' });
  for (const slot of [2, 3, 4]) await cell(page, slot).click();
  await page.getByRole('button', { name: 'Compartir' }).click();
  const link = await page.locator('#shareLink').inputValue();
  await page.getByRole('button', { name: 'Cerrar' }).click();

  const beto = await openDevice();
  await beto.goto(link);
  await addPerson(beto, 'Beto');
  for (const slot of [3, 4, 5]) await cell(beto, slot).click();
  await beto.getByRole('button', { name: 'Compartir' }).click();
  await page.goto(await beto.locator('#shareLink').inputValue());

  await expect(page.locator('#notices')).toContainText('Se agregó Beto.');
  await expect(page.getByRole('region', { name: 'Mejores opciones' })).toContainText(
    'lunes 16 de noviembre 09:30 a 10:30',
  );
});
