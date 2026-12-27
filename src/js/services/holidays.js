import { parseHolidays } from '../core/holidays.js';

const API = 'https://nagerholidays.com/api/v4/Holidays/MX';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Public holidays of Mexico, from the API of Nager.Date and with a copy in the device.
 *
 * Holidays are an extra: the app is complete without them. So this never fails and never blocks,
 * it only says where the answer comes from:
 *
 * - 'cache'    a copy from less than a week ago. The network is not used.
 * - 'network'  a new answer, which is stored.
 * - 'stale'    the network failed, but there is an old copy. Holidays seldom change, so an old
 *              list is better than none.
 * - 'none'     the network failed and there is no copy.
 *
 * @param {{
 *   fetch: typeof fetch,
 *   storage: Pick<Storage, 'getItem' | 'setItem'>,
 *   now: () => number, milliseconds
 *   ttlMs?: number,
 *   timeoutMs?: number,
 * }} dependencies
 */
export function createHolidayService({
  fetch,
  storage,
  now,
  ttlMs = 7 * DAY_MS, // what the API itself says in Cache-Control
  timeoutMs = 5000,
}) {
  const inProgress = new Map(); // year → promise. Asking twice at the same time is one request.

  /**
   * @param {number} year
   * @returns {Promise<{ source: 'cache' | 'network' | 'stale' | 'none',
   *   holidays: import('../core/holidays.js').Holiday[] }>} never rejects
   */
  function getHolidays(year) {
    if (!inProgress.has(year)) {
      const request = load(year).finally(() => inProgress.delete(year));
      inProgress.set(year, request);
    }
    return inProgress.get(year);
  }

  async function load(year) {
    const copy = readCopy(year);
    // A copy "from the future" means that the clock of the device has changed.
    const age = copy === null ? Infinity : now() - copy.savedAt;
    if (age >= 0 && age < ttlMs) return { source: 'cache', holidays: copy.holidays };

    try {
      const payload = await download(year);
      const holidays = parseHolidays(payload);
      saveCopy(year, payload);
      return { source: 'network', holidays };
    } catch (error) {
      console.warn(`Holidays of ${year}:`, error);
      if (copy !== null) return { source: 'stale', holidays: copy.holidays };
      return { source: 'none', holidays: [] };
    }
  }

  async function download(year) {
    const response = await fetch(`${API}/${year}`, {
      signal: AbortSignal.timeout(timeoutMs), // fetch would wait for minutes
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    // fetch only rejects if there is no answer: a 500 arrives here like a 200.
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  /** The original answer is what is stored, so it goes through the same checks when it is read. */
  function readCopy(year) {
    try {
      const { savedAt, payload } = JSON.parse(storage.getItem(keyOf(year)));
      if (!Number.isFinite(savedAt)) return null;
      return { savedAt, holidays: parseHolidays(payload) };
    } catch {
      return null; // there is none, it is damaged, or the browser does not allow storage
    }
  }

  function saveCopy(year, payload) {
    try {
      storage.setItem(keyOf(year), JSON.stringify({ savedAt: now(), payload }));
    } catch {
      // Without room or without permission, the next visit will ask again.
    }
  }

  return { getHolidays };
}

const keyOf = (year) => `coincide:holidays:v4:MX:${year}`;
