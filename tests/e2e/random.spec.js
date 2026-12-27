import { aggregateAvailability } from '../../src/js/core/availability.js';
import { fromFragment } from '../../src/js/core/encoding.js';
import { mulberry32, randomInt, randomItem } from '../helpers/random.js';
import { addPerson, createMeeting, expect, test } from './fixtures.js';

/**
 * Somebody who uses the app at random. After each step, the page has to show what its own link
 * says. Different modules write the calendar, the list of people and the link, so a mistake in
 * any of them makes them disagree. The fixtures also fail if the console has any error.
 *
 * The seed makes each run always the same. To look for rarer problems there can be more of them:
 * RANDOM_RUNS=50 npm run test:e2e:chrome -- random
 */
const RUNS = Number(process.env.RANDOM_RUNS ?? 2);
const STEPS = 60;

for (let seed = 1; seed <= RUNS; seed++) {
  test(`the page and its link agree after any sequence of steps (${seed})`, async ({ page }) => {
    test.setTimeout(90_000);
    const rng = mulberry32(seed);
    await createMeeting(page, { days: '5', startHour: '9', endHour: '15', minAttendees: '1' });
    const links = [page.url()]; // copies of the same meeting, as if other people had them

    for (let i = 0; i < STEPS; i++) {
      const name = randomItem(rng, rng() < 0.4 ? MARKING : Object.keys(ACTIONS));
      await test.step(name, async () => {
        await ACTIONS[name]({ page, rng, links });
        await expectToAgree(page);
      });
    }
  });
}

/** What people do most of the time. */
const MARKING = ['click an hour', 'drag, maybe out of the calendar', 'use the keyboard'];

const KEYS = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'Shift+ArrowDown', 'Shift+ArrowRight', 'Space'];

const ACTIONS = {
  async 'click an hour'({ page, rng }) {
    const { x, y } = await randomPoint(page, rng);
    await page.mouse.click(x, y, { delay: randomInt(rng, 0, 150) });
  },

  async 'drag, maybe out of the calendar'({ page, rng }) {
    const { x, y } = await randomPoint(page, rng);
    await page.mouse.move(x, y);
    await page.mouse.down();
    const [right, down] = [randomInt(rng, -300, 300), randomInt(rng, -300, 300)];
    await page.mouse.move(x + right, y + down, { steps: randomInt(rng, 1, 10) });
    if (rng() < 0.2) await page.keyboard.press('Escape');
    await page.mouse.up();
    // Firefox does not tell the page that the button was released out of the window, at least when
    // a test does it. The app knows when the mouse comes back.
    await page.mouse.move(x, y);
  },

  async 'use the keyboard'({ page, rng }) {
    await page.locator('.cal-cell[tabindex="0"]').focus();
    for (let i = randomInt(rng, 2, 6); i > 0; i--) await page.keyboard.press(randomItem(rng, KEYS));
  },

  async 'undo several times and redo one'({ page, rng }) {
    for (let i = randomInt(rng, 1, 4); i > 0; i--) await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+y');
  },

  async 'choose whose hours to see'({ page, rng }) {
    await randomItem(rng, await page.locator('.chip').all()).click();
  },

  async 'add somebody'({ page, rng }) {
    await addPerson(page, randomItem(rng, ['Beto', 'Ana', 'Ñoño', '<b>Eli</b>', '李小龍']));
  },

  async 'rename or remove somebody'({ page, rng }) {
    const edit = page.locator('#edit-person');
    if (await edit.isHidden()) return; // everybody is on the screen
    await edit.click();
    const remove = page.getByRole('button', { name: 'Quitar de la reunión' });
    if (rng() < 0.4 && (await remove.isVisible())) {
      await remove.click();
      return;
    }
    const name = randomItem(rng, ['Zoe', 'Abi', 'Luis', 'Óscar']);
    await page.getByRole('dialog').getByLabel('Nombre').fill(name);
    await page.keyboard.press('Enter');
  },

  async 'choose a result'({ page, rng }) {
    const results = await page.locator('.result-hours:visible').all();
    if (results.length > 0) await randomItem(rng, results).click();
  },

  async 'add the hours of another copy'({ page, rng, links }) {
    await page.getByRole('button', { name: 'Compartir' }).click();
    links.push(await page.locator('#shareLink').inputValue());
    await page.getByLabel('Pégalo para agregar').fill(randomItem(rng, links));
    await page.getByRole('button', { name: 'Combinar' }).click();
    await expect(page.locator('#share-dialog')).toBeHidden();
  },

  async 'reload the page'({ page }) {
    await page.reload();
  },
};

async function randomPoint(page, rng) {
  const cells = page.locator('.cal-cell');
  const cell = cells.nth(randomInt(rng, 0, (await cells.count()) - 1));
  await cell.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await cell.boundingBox();
  return { x: x + width * rng(), y: y + height * rng() };
}

async function expectToAgree(page) {
  await page.evaluate(leaveForAMoment);
  const { event, participants } = fromFragment(await page.evaluate(() => location.hash));
  const { chosen, names, values } = await page.evaluate(readPage);
  expect(names).toEqual(participants.map(({ name }) => name).sort());

  const person = participants.find(({ id }) => chosen === `person:${id}`);
  const slots = person ? person.slots : aggregateAvailability(event, participants);
  expect(values).toEqual([...slots]);
}

/**
 * Runs in the page. The link is written half a second after a change, or at once if the person
 * goes to another app. Without this, a page that does not show a change would agree with a link
 * that does not have it yet.
 */
function leaveForAMoment() {
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  delete document.visibilityState;
}

/** Runs in the page. What a person would read in it, without using any module of the app. */
function readPage() {
  const chosen = document.querySelector('.chip input:checked').value;
  const names = [...document.querySelectorAll('.chip-name')]
    .map((label) => label.textContent.replace(/ \(tú\)$/, ''))
    .sort();
  const cells = [...document.querySelectorAll('.cal-cell')];
  cells.sort((a, b) => a.dataset.slot - b.dataset.slot); // in the page they go row by row

  // In the view of the group, only the first cell of each block has the number.
  let count = 0;
  const values = cells.map((cell) => {
    if (chosen !== 'group') return Number(cell.getAttribute('aria-selected') === 'true');
    if (cell.textContent !== '') count = Number(cell.textContent);
    else if (!cell.dataset.run) count = 0;
    return count;
  });
  return { chosen, names, values };
}
