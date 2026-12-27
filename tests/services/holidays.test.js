import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHolidayService } from '../../src/js/services/holidays.js';

const DAY = 24 * 60 * 60 * 1000;
const ANSWER = [
  { date: '2026-12-25', name: 'Christmas Day', nationalHoliday: true, holidayTypes: ['Public'] },
];
const HOLIDAYS = [{ date: '2026-12-25', name: 'Navidad' }];

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

/** localStorage in memory. */
function createStorage() {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    items,
  };
}

let clock;
let storage;
let requests;
let respond; // what the network does

function createService(overrides = {}) {
  return createHolidayService({
    fetch: (url, options) => {
      requests.push(url);
      return respond(url, options);
    },
    storage,
    now: () => clock,
    ...overrides,
  });
}

beforeEach((t) => {
  t.mock?.method(console, 'warn', () => {});
  clock = 1_800_000_000_000;
  storage = createStorage();
  requests = [];
  respond = async () => json(ANSWER);
});

describe('holiday service', () => {
  it('asks the network once, and then uses the copy for a week', async () => {
    const service = createService();
    assert.deepEqual(await service.getHolidays(2026), { source: 'network', holidays: HOLIDAYS });
    assert.deepEqual(requests, ['https://nagerholidays.com/api/v4/Holidays/MX/2026']);

    clock += 7 * DAY - 1;
    assert.deepEqual(await service.getHolidays(2026), { source: 'cache', holidays: HOLIDAYS });
    assert.equal(requests.length, 1);

    clock += 1;
    assert.equal((await service.getHolidays(2026)).source, 'network');
    assert.equal(requests.length, 2);
  });

  it('shares the copy between visits, and keeps each year apart', async () => {
    await createService().getHolidays(2026);
    assert.equal((await createService().getHolidays(2026)).source, 'cache');
    assert.equal((await createService().getHolidays(2027)).source, 'network');
  });

  it('makes a single request for several questions at the same time', async () => {
    const service = createService();
    const answers = await Promise.all([service.getHolidays(2026), service.getHolidays(2026)]);
    assert.equal(requests.length, 1);
    assert.equal(answers[0], answers[1]);
  });

  it('does not send cookies nor the address of the page', async () => {
    let options;
    respond = async (_url, given) => {
      options = given;
      return json(ANSWER);
    };
    await createService().getHolidays(2026);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
  });

  const failures = [
    ['there is no connection', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server fails', async () => json({ error: 'Oops' }, 500)],
    ['the answer is not JSON', async () => new Response('<html>')],
    ['the answer has another shape', async () => json([{ day: '2026-12-25' }])],
    [
      'the server takes too long',
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
        }),
    ],
  ];
  for (const [description, failure] of failures) {
    it(`uses the old copy, or nothing, when ${description}`, async () => {
      const service = createService({ timeoutMs: 5 });
      await service.getHolidays(2026);
      clock += 30 * DAY;
      respond = failure;
      assert.deepEqual(await service.getHolidays(2026), { source: 'stale', holidays: HOLIDAYS });
      assert.deepEqual(await service.getHolidays(2027), { source: 'none', holidays: [] });

      respond = async () => json(ANSWER);
      assert.equal((await service.getHolidays(2026)).source, 'network', 'it tries again');
    });
  }

  it('asks again if the copy is damaged or comes from the future', async () => {
    const service = createService();
    await service.getHolidays(2026);
    const [key, good] = [...storage.items][0];
    const damaged = ['{', 'null', '{}', '{"savedAt":1800000000000,"payload":[{}]}'];
    for (const text of damaged) {
      storage.items.set(key, text);
      assert.equal((await service.getHolidays(2026)).source, 'network', text);
    }
    storage.items.set(key, good);
    clock -= DAY;
    assert.equal((await service.getHolidays(2026)).source, 'network');
  });

  it('works without storage', async () => {
    const forbidden = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    const service = createService({ storage: { getItem: forbidden, setItem: forbidden } });
    assert.deepEqual(await service.getHolidays(2026), { source: 'network', holidays: HOLIDAYS });
  });
});
