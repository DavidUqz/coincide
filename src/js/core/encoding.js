/**
 * The meeting as text, to travel inside a link.
 *
 *   #m=<base64url of the bytes>.v1
 *
 * "m=" says what the fragment is. The version goes at the end, and not among the bytes, because it
 * also proves that nobody cut the link, and because some apps leave out of a link the "_" or the
 * "-" that base64url can end with.
 *
 * Bytes of version 1, all the numbers big-endian:
 *
 *   u32       key of the meeting, to recognize its copies
 *   u8        days
 *   u8        slots per day
 *   u8        minimum length, in slots
 *   u8        minimum number of people
 *   u32       start of the first day, in minutes since 1970 (UTC)
 *   u16 × …   minutes from the start of each day to the next one (days − 1 values)
 *   text      title
 *   u8        number of people (1 to 30), and for each one, sorted by id:
 *     u32       id
 *     u32       last change, in seconds since 1970 (UTC)
 *     text      name
 *     ⌈S/8⌉     availability, one bit per slot
 *
 * A text is its length in bytes (u8) and its bytes in UTF-8.
 *
 * Every document has exactly one sequence of bytes and vice versa, so two copies are the same if
 * their links are. That is why the reader is strict: it rejects anything the writer would never
 * write, instead of repairing it. See docs/adr/0006.
 */

import { decodeBase64Url, encodeBase64Url } from './base64url.js';
import { packBits, unpackBits } from './bits.js';
import { createByteReader, createByteWriter } from './bytes.js';
import { DecodeError } from './errors.js';
import { checkName } from './names.js';
import { MAX_PARTICIPANTS, assertParticipants } from './participants.js';
import { cleanText } from './text.js';
import { MINUTE_MS, checkEventInput, createEvent, totalSlots } from './time.js';
import { assertIntegerInRange } from './validate.js';

const PREFIX = 'm=';
const VERSION = 'v1';

/**
 * @typedef {Object} MeetingDocument
 * @property {string} key 8 hexadecimal digits
 * @property {import('./time.js').CoordinationEvent} event
 * @property {readonly DatedParticipant[]} participants
 *
 * @typedef {import('./participants.js').Participant & { updatedAt: number }} DatedParticipant
 *   its id has 8 hexadecimal digits, and updatedAt is in seconds since 1970
 */

/**
 * @param {MeetingDocument} document
 * @returns {string} starts with "#"
 */
export function toFragment(document) {
  return `#${PREFIX}${encodeBase64Url(encodeDocument(document))}.${VERSION}`;
}

/**
 * @param {string} fragment location.hash
 * @returns {MeetingDocument | null} null if the fragment is not a meeting
 * @throws {DecodeError} if it is a meeting but it cannot be read
 */
export function fromFragment(fragment) {
  if (!fragment.startsWith(`#${PREFIX}`)) return null;
  const match = /^([^.]*)\.(v\d+)$/.exec(fragment.slice(1 + PREFIX.length));
  if (match === null) throw new DecodeError('incomplete', 'the version is missing at the end');
  const [, text, version] = match;
  if (version !== VERSION) throw new DecodeError('unsupported-version', version);
  return decodeDocument(decodeBase64Url(text));
}

/**
 * The fragment of a link that is inside a longer text, such as a whole message that was pasted.
 *
 * @param {string} text
 * @returns {string} ready for fromFragment, or '' if there is no link of a meeting
 */
export function findFragment(text) {
  const [candidate = ''] = /#m=\S*/.exec(text) ?? [];
  const [complete = candidate] = /^#m=[^.]*\.v\d+/.exec(candidate) ?? [];
  return complete;
}

/**
 * O(P·S)
 *
 * @param {MeetingDocument} document
 * @returns {Uint8Array}
 * @throws {TypeError | RangeError} if the document is not valid, or a value does not fit
 */
export function encodeDocument({ key, event, participants }) {
  assertParticipants(event, participants);
  assertIntegerInRange('number of participants', participants.length, 1, MAX_PARTICIPANTS);
  const { title, dayStarts, slotsPerDay, minSlots, minAttendees } = event;
  const writer = createByteWriter();

  writer.writeU32(idToNumber(key));
  writer.writeU8(dayStarts.length);
  writer.writeU8(slotsPerDay);
  writer.writeU8(minSlots);
  writer.writeU8(minAttendees);
  writer.writeU32(dayStarts[0] / MINUTE_MS);
  for (let day = 1; day < dayStarts.length; day++) {
    writer.writeU16((dayStarts[day] - dayStarts[day - 1]) / MINUTE_MS);
  }
  writeText(writer, title);

  // The order cannot depend on who shares: two people with the same data must get the same link.
  const sorted = participants.toSorted((a, b) => idToNumber(a.id) - idToNumber(b.id));
  writer.writeU8(sorted.length);
  for (const { id, updatedAt, name, slots } of sorted) {
    writer.writeU32(idToNumber(id));
    writer.writeU32(updatedAt);
    writeText(writer, name);
    writer.writeBytes(packBits(slots));
  }
  return writer.toBytes();
}

/**
 * O(P·S). It never reads more than the bytes it receives, whatever they say, so a malicious link
 * cannot make it reserve a lot of memory.
 *
 * @param {Uint8Array} bytes
 * @returns {MeetingDocument}
 * @throws {DecodeError}
 */
export function decodeDocument(bytes) {
  const reader = createByteReader(bytes);
  const key = numberToId(reader.readU32());
  const event = readEvent(reader);

  const participants = [];
  const count = reader.readU8();
  if (count < 1 || count > MAX_PARTICIPANTS) throw new DecodeError('invalid-people', `${count}`);
  let previousId = -1;
  for (let i = 0; i < count; i++) {
    const id = reader.readU32();
    if (id <= previousId) throw new DecodeError('invalid-people', 'repeated or out of order');
    previousId = id;
    participants.push(readParticipant(reader, id, totalSlots(event)));
  }

  if (reader.remaining > 0) throw new DecodeError('trailing-bytes', `${reader.remaining}`);
  return { key, event, participants };
}

function readEvent(reader) {
  const days = reader.readU8();
  if (days === 0) throw new DecodeError('invalid-event', 'it has no days');
  const slotsPerDay = reader.readU8();
  const minSlots = reader.readU8();
  const minAttendees = reader.readU8();
  const dayStarts = [reader.readU32() * MINUTE_MS];
  for (let day = 1; day < days; day++) {
    dayStarts.push(dayStarts[day - 1] + reader.readU16() * MINUTE_MS);
  }

  const input = { title: readText(reader), dayStarts, slotsPerDay, minSlots, minAttendees };
  const [issue] = checkEventInput(input);
  if (issue) throw new DecodeError('invalid-event', JSON.stringify(issue));
  return createEvent(input);
}

function readParticipant(reader, id, slotCount) {
  const updatedAt = reader.readU32();
  const name = readText(reader);
  if (checkName(name) !== null) throw new DecodeError('invalid-name', JSON.stringify(name));
  const slots = unpackBits(reader.readBytes(Math.ceil(slotCount / 8)), slotCount);
  return { id: numberToId(id), name, slots, updatedAt };
}

function writeText(writer, text) {
  const bytes = new TextEncoder().encode(text);
  writer.writeU8(bytes.length);
  writer.writeBytes(bytes);
}

function readText(reader) {
  const bytes = reader.readBytes(reader.readU8());
  let text;
  try {
    // By default it replaces what is wrong with "�" and drops a byte order mark, without saying it.
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new DecodeError('invalid-text', 'it is not UTF-8');
  }
  if (text !== cleanText(text)) throw new DecodeError('invalid-text', JSON.stringify(text));
  return text;
}

function idToNumber(id) {
  if (!/^[0-9a-f]{8}$/.test(id)) throw new TypeError(`"${id}" must have 8 hexadecimal digits`);
  return parseInt(id, 16);
}

/** The inverse of the previous one. It also turns a random number into an id. */
export function numberToId(number) {
  return number.toString(16).padStart(8, '0');
}
