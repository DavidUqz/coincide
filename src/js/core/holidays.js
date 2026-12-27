/**
 * Reads the answer of the holiday API and finds which days of a meeting are holidays.
 *
 * @typedef {{ date: string, name: string }} Holiday date is 'YYYY-MM-DD', the local date in Mexico
 */

/** The API only has the names in English. An unknown one is shown as it comes. */
const SPANISH_NAMES = new Map([
  ["New Year's Day", 'Año Nuevo'],
  ['Constitution Day', 'Día de la Constitución'],
  ["Benito Juárez's birthday", 'Natalicio de Benito Juárez'],
  ['Labour Day', 'Día del Trabajo'],
  ['Independence Day', 'Día de la Independencia'],
  ['Revolution Day', 'Día de la Revolución'],
  ['Inauguration Day', 'Transmisión del Poder Ejecutivo'],
  ['Christmas Day', 'Navidad'],
]);

/**
 * Keeps the holidays of the whole country that are public, which are the days off by law. The
 * answer also has days when only banks or schools close.
 *
 * If something that we use is missing or has another type, the whole answer is rejected: half a
 * list would say "that day is not a holiday" without knowing it. Fields that we do not use are
 * ignored, so the API can add more.
 *
 * @param {unknown} payload the JSON of GET /api/v4/Holidays/MX/{year}
 * @returns {Holiday[]}
 * @throws {TypeError} if it does not have the documented shape
 */
export function parseHolidays(payload) {
  if (!Array.isArray(payload)) throw new TypeError('the answer must be a list');
  return payload.filter(isPublic).map(({ date, name }) => ({
    date,
    name: SPANISH_NAMES.get(name) ?? name,
  }));
}

function isPublic(item, index) {
  const { date, name, nationalHoliday, holidayTypes } = Object(item);
  const isValid =
    isDate(date) &&
    typeof name === 'string' &&
    name !== '' &&
    typeof nationalHoliday === 'boolean' &&
    Array.isArray(holidayTypes);
  if (!isValid) throw new TypeError(`item ${index} does not have the documented shape`);
  return nationalHoliday && holidayTypes.includes('Public');
}

/** 'YYYY-MM-DD' of a day that exists: 2026-02-30 is not one. */
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/**
 * @param {readonly string[]} dates local date of each day of the meeting
 * @param {readonly Holiday[]} holidays
 * @returns {(string | null)[]} for each day, the name of its holiday or null
 */
export function matchHolidays(dates, holidays) {
  const names = new Map(holidays.map(({ date, name }) => [date, name]));
  return dates.map((date) => names.get(date) ?? null);
}
