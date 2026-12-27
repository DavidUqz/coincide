/**
 * A shared link that cannot be read. Links come from outside, so this is an expected situation
 * and not a bug: `code` lets the interface explain it, and anything else that is thrown while
 * reading a link is a real error of the program.
 */
export class DecodeError extends Error {
  /**
   * @param {'incomplete' | 'unsupported-version' | 'invalid-base64' | 'truncated'
   *   | 'trailing-bytes' | 'invalid-text' | 'invalid-event' | 'invalid-people' | 'invalid-name'
   *   | 'invalid-bits'} code
   * @param {string} [detail] for whoever is debugging
   */
  constructor(code, detail = '') {
    super(detail === '' ? code : `${code}: ${detail}`);
    this.name = 'DecodeError';
    this.code = code;
  }
}
