/**
 * @typedef {{ field: string, code: string, [param: string]: unknown }} Issue
 *   A validation problem as data. Each layer decides how to present it: the core throws it as an
 *   English error for developers, the UI turns it into a message for people.
 */

/**
 * @param {string} field
 * @param {unknown} value
 * @param {number} min inclusive
 * @param {number} max inclusive
 * @returns {Issue | null} null when value is an integer in [min, max]
 */
export function checkIntegerInRange(field, value, min, max) {
  if (!Number.isInteger(value)) return { field, code: 'type', expected: 'an integer' };
  if (value < min || value > max) return { field, code: 'range', min, max };
  return null;
}

/**
 * Same rule as checkIntegerInRange, for callers that want to fail fast.
 *
 * @throws {TypeError} if value is not an integer
 * @throws {RangeError} if value is outside [min, max]
 */
export function assertIntegerInRange(field, value, min, max) {
  const issue = checkIntegerInRange(field, value, min, max);
  if (issue) throw issueToError(issue);
}

/**
 * Wrong kind of value → TypeError. Right kind, unacceptable value → RangeError.
 * The message always starts with the field name.
 *
 * @param {Issue} issue
 * @returns {TypeError | RangeError}
 */
export function issueToError(issue) {
  const { field, code, index, expected, min, max } = issue;
  const name = index === undefined ? field : `${field}[${index}]`;

  switch (code) {
    case 'type':
    case 'item-type':
      return new TypeError(`${name} must be ${expected}`);
    case 'range':
    case 'item-range':
      return new RangeError(`${name} must be between ${min} and ${max}`);
    case 'length':
      return new RangeError(`${name} must have a length between ${min} and ${max}`);
    case 'item-precision':
      return new RangeError(`${name} must fall on an exact minute`);
    case 'order':
      return new RangeError(`${name} must be later than the previous one`);
    case 'overlap':
      return new RangeError(`${name} starts before the previous day ends`);
    default:
      return new RangeError(`${name} is not valid (${code})`);
  }
}
