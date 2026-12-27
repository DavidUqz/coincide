import { fromFragment, toFragment } from '../core/encoding.js';

const PREFIX = 'coincide:draft:';
const SCHEMA = 1;
const MAX_DRAFTS = 20;

/**
 * @typedef {Object} Draft
 * @property {import('../core/encoding.js').MeetingDocument} meeting
 * @property {string | null} selfId who the person of this device is
 * @property {number} savedAt milliseconds
 */

/**
 * The meetings of this device. They survive closing the page before sending the link, and let the
 * app know who the person is the next time.
 *
 * Each one is stored under its own key as `{ schema, savedAt, selfId, fragment }`. The fragment is
 * the one of the shared link, so what is read goes through the same strict reader as a link.
 *
 * What cannot be read is ignored but not deleted: maybe a newer version of the app wrote it.
 *
 * @param {{ storage: { getItem: Function, setItem: Function, removeItem: Function,
 *   keys: () => string[] }, now: () => number }} dependencies any function of storage may throw
 */
export function createDraftStore({ storage, now }) {
  /** @returns {Draft | null} */
  function load(key) {
    try {
      return readRecord(storage.getItem(PREFIX + key));
    } catch {
      return null;
    }
  }

  /** @returns {Draft[]} the most recent first */
  function list() {
    let keys;
    try {
      keys = storage.keys();
    } catch {
      return [];
    }
    return keys
      .filter((key) => key.startsWith(PREFIX))
      .map((key) => load(key.slice(PREFIX.length)))
      .filter((draft) => draft !== null)
      .sort((a, b) => b.savedAt - a.savedAt);
  }

  /**
   * Keeps the 20 most recent meetings. If the browser has no more room, it makes some by deleting
   * the oldest ones.
   *
   * @returns {boolean} false if it could not be stored
   */
  function save(meeting, selfId) {
    const record = { schema: SCHEMA, savedAt: now(), selfId, fragment: toFragment(meeting) };
    const others = list().filter((draft) => draft.meeting.key !== meeting.key);
    while (others.length >= MAX_DRAFTS) remove(others.pop().meeting.key);

    for (;;) {
      try {
        storage.setItem(PREFIX + meeting.key, JSON.stringify(record));
        return true;
      } catch {
        if (others.length === 0) return false;
        remove(others.pop().meeting.key);
      }
    }
  }

  function remove(key) {
    try {
      storage.removeItem(PREFIX + key);
    } catch {
      // Without permission to use the storage there is nothing stored either.
    }
  }

  return { load, list, save, remove };
}

/** The key of the meeting when another tab has just stored it, or null if it is something else. */
export function draftKeyOf(storageKey) {
  return storageKey?.startsWith(PREFIX) ? storageKey.slice(PREFIX.length) : null;
}

/** @throws if it is damaged */
function readRecord(text) {
  if (text === null) return null;
  const { schema, savedAt, selfId, fragment } = JSON.parse(text);
  // When there is a second version, this is the place to turn the old records into the new ones.
  if (schema !== SCHEMA || !Number.isFinite(savedAt)) return null;
  const meeting = fromFragment(fragment);
  return meeting === null ? null : { meeting, selfId, savedAt };
}
