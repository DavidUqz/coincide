import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBase64Url, encodeBase64Url } from '../../src/js/core/base64url.js';
import {
  decodeDocument,
  encodeDocument,
  findFragment,
  fromFragment,
  numberToId,
  toFragment,
} from '../../src/js/core/encoding.js';
import { DecodeError } from '../../src/js/core/errors.js';
import { createEvent } from '../../src/js/core/time.js';
import { randomDocument } from '../helpers/generators.js';
import { slotsFromPattern } from '../helpers/patterns.js';
import { mulberry32, randomInt } from '../helpers/random.js';

const FUZZ_CASES = Number(process.env.FUZZ_CASES ?? 2000);
const HOUR = 60 * 60 * 1000;
const MONDAY_9AM = Date.UTC(2026, 10, 16, 15, 0);

/** Two days with 25 hours between them, as when the clocks go back. */
const SAMPLE = {
  key: '00c0ffee',
  event: createEvent({
    title: 'Revisión ✏️',
    dayStarts: [MONDAY_9AM, MONDAY_9AM + 25 * HOUR],
    slotsPerDay: 5,
    minSlots: 2,
    minAttendees: 2,
  }),
  participants: [
    { id: '0000000a', updatedAt: 1790000000, name: 'Ana', slots: slotsFromPattern('##..#|....#') },
    { id: 'fffffff0', updatedAt: 1790000060, name: 'José', slots: slotsFromPattern('.....|#####') },
  ],
};

const decodeError = (code) => ({ name: 'DecodeError', code });

describe('the format of version 1', () => {
  // This file is never generated again. If the test fails, the links that people have already
  // shared have stopped working: the change needs a new version of the format.
  it('still reads and writes the links that already exist', async () => {
    const golden = await readFile(new URL('../fixtures/share-v1.txt', import.meta.url), 'utf8');
    assert.equal(toFragment(SAMPLE), golden.trim());
    assert.deepEqual(fromFragment(golden.trim()), SAMPLE);
  });

  it('puts every field where the documentation says', () => {
    const bytes = [...encodeDocument(SAMPLE)];
    const hex = (values) => values.map((value) => value.toString(16).padStart(2, '0')).join(' ');
    const title = [...new TextEncoder().encode('Revisión ✏️')];

    assert.equal(hex(bytes.splice(0, 4)), '00 c0 ff ee'); // key
    assert.deepEqual(bytes.splice(0, 4), [2, 5, 2, 2]); // days, slots, length and people
    assert.equal(parseInt(hex(bytes.splice(0, 4)).replaceAll(' ', ''), 16), MONDAY_9AM / 60_000);
    assert.equal(hex(bytes.splice(0, 2)), '05 dc'); // 1500 minutes, 25 hours
    assert.deepEqual(bytes.splice(0, 1 + title.length), [title.length, ...title]);
    assert.deepEqual(bytes.splice(0, 1), [2]); // people
    assert.equal(hex(bytes.splice(0, 8)), '00 00 00 0a 6a b1 3b 80');
    assert.equal(hex(bytes.splice(0, 4)), '03 41 6e 61'); // Ana
    assert.equal(hex(bytes.splice(0, 2)), 'c8 40'); // 11001 00001 and 6 zeros
    assert.equal(bytes.length, 8 + (1 + 5) + 2); // José has 5 bytes
  });
});

describe('encodeDocument and decodeDocument', () => {
  it('are inverse for random documents', () => {
    const rng = mulberry32(1);
    for (let i = 0; i < FUZZ_CASES; i++) {
      const document = randomDocument(rng);
      assert.deepEqual(decodeDocument(encodeDocument(document)), document);
    }
  });

  it('give the same bytes whatever the order of the people', () => {
    const reversed = { ...SAMPLE, participants: SAMPLE.participants.toReversed() };
    assert.deepEqual(encodeDocument(reversed), encodeDocument(SAMPLE));
  });

  it('refuse to write what would not fit', () => {
    const [ana, jose] = SAMPLE.participants;
    const withPeople = (...participants) => ({ ...SAMPLE, participants });
    assert.throws(() => encodeDocument(withPeople()), RangeError);
    assert.throws(() => encodeDocument(withPeople(ana, ana)), RangeError);
    const crowd = Array.from({ length: 31 }, (_, i) => ({ ...ana, id: numberToId(i) }));
    assert.throws(() => encodeDocument(withPeople(...crowd)), RangeError);
    assert.doesNotThrow(() => encodeDocument(withPeople(...crowd.slice(1))));
    assert.throws(() => encodeDocument(withPeople({ ...jose, id: 'jose' })), TypeError);
    assert.throws(() => encodeDocument(withPeople({ ...jose, updatedAt: 2 ** 32 })), RangeError);
    const dayStarts = [MONDAY_9AM, MONDAY_9AM + 46 * 24 * HOUR]; // more than 65,535 minutes
    const event = createEvent({ ...SAMPLE.event, dayStarts });
    assert.throws(() => encodeDocument({ ...SAMPLE, event }), RangeError);
  });
});

describe('fromFragment', () => {
  it('returns null if the fragment is not a meeting', () => {
    for (const fragment of ['', '#', '#main', '#results']) {
      assert.equal(fromFragment(fragment), null);
    }
  });

  const link = toFragment(SAMPLE);
  const invalid = [
    ['a link without its end', link.slice(0, -3), 'incomplete'],
    ['only the beginning of a link', '#m=', 'incomplete'],
    ['a version that does not exist yet', link.replace('.v1', '.v2'), 'unsupported-version'],
    ['characters of another alphabet', link.replace('.v1', '%.v1'), 'invalid-base64'],
    ['an empty document', '#m=.v1', 'truncated'],
  ];
  for (const [description, fragment, code] of invalid) {
    it(`rejects ${description}`, () => {
      assert.throws(() => fromFragment(fragment), decodeError(code));
    });
  }

  it('never ends in a character that a messaging app could leave out of the link', () => {
    const allFree = new Uint8Array(10).fill(1);
    for (let extra = 0; extra < 3; extra++) {
      const name = 'A'.repeat(1 + extra);
      const participants = [{ ...SAMPLE.participants[0], name, slots: allFree }];
      assert.match(toFragment({ ...SAMPLE, participants }), /[a-z0-9]$/i);
    }
  });
});

describe('findFragment', () => {
  const fragment = toFragment(SAMPLE);
  const link = `https://example.com/coincide/${fragment}`;

  it('finds the link inside a message', () => {
    const messages = [
      link,
      `  ${link}\n`,
      `Marca tus horas: ${link}. ¡Gracias!`,
      `(${link})`,
      fragment,
    ];
    for (const message of messages) assert.equal(findFragment(message), fragment);
  });

  it('returns what there is of a link that is cut, so its problem can be explained', () => {
    assert.equal(findFragment(link.slice(0, -5)), fragment.slice(0, -5));
    assert.throws(() => fromFragment(findFragment(link.slice(0, -5))), decodeError('incomplete'));
  });

  it('returns an empty text if there is no link', () => {
    assert.equal(findFragment('Hola, ¿a qué hora nos vemos? https://example.com/#main'), '');
    assert.equal(fromFragment(findFragment('')), null);
  });
});

describe('decodeDocument with wrong data', () => {
  const bytes = encodeDocument(SAMPLE);
  const titleAt = 14; // key, 4 settings, first day and one gap
  const peopleAt = titleAt + 1 + bytes[titleAt];
  const anaAt = peopleAt + 1;
  const patched = (position, ...values) => {
    const copy = bytes.slice();
    copy.set(values, position);
    return copy;
  };

  it('rejects every possible cut', () => {
    for (let length = 0; length < bytes.length; length++) {
      assert.throws(() => decodeDocument(bytes.subarray(0, length)), DecodeError, `${length}`);
    }
  });

  const invalid = [
    ['something after the end', Uint8Array.of(...bytes, 0), 'trailing-bytes'],
    ['an event without days', patched(4, 0), 'invalid-event'],
    ['too many days', patched(4, 15), 'invalid-event'],
    ['a meeting longer than the day', patched(6, 6), 'invalid-event'],
    ['days that overlap', patched(12, 0, 1), 'invalid-event'],
    ['a title that is not UTF-8', patched(titleAt + 1, 0xff), 'invalid-text'],
    ['a title with spaces at the ends', patched(titleAt + 1, 0x20), 'invalid-text'],
    ['a title with a line break', patched(titleAt + 2, 0x0a), 'invalid-text'],
    ['a title with a byte order mark', patched(titleAt + 1, 0xef, 0xbb, 0xbf), 'invalid-text'],
    ['a meeting without people', patched(peopleAt, 0).slice(0, peopleAt + 1), 'invalid-people'],
    ['too many people', patched(peopleAt, 31), 'invalid-people'],
    ['people out of order', patched(anaAt, 0xff, 0xff, 0xff, 0xff), 'invalid-people'],
    ['the same person twice', patched(anaAt, 0xff, 0xff, 0xff, 0xf0), 'invalid-people'],
    ['padding that is not zero', patched(anaAt + 8 + 4 + 1, 0x41), 'invalid-bits'],
  ];
  for (const [description, data, code] of invalid) {
    it(`rejects ${description}`, () => {
      assert.throws(() => decodeDocument(data), decodeError(code));
    });
  }

  it('rejects names that are empty or too long', () => {
    const nameAt = anaAt + 8;
    const withName = (name) =>
      Uint8Array.of(
        ...bytes.subarray(0, nameAt),
        name.length,
        ...name,
        ...bytes.subarray(nameAt + 4),
      );
    const text = (length) => Array(length).fill(0x61);
    assert.throws(() => decodeDocument(withName(text(0))), decodeError('invalid-name'));
    assert.throws(() => decodeDocument(withName(text(41))), decodeError('invalid-name'));
    assert.equal(decodeDocument(withName(text(40))).participants[0].name.length, 40);
  });
});

describe('fuzzing', () => {
  /**
   * Whatever arrives, there are only two correct outcomes: a DecodeError, or a document that is
   * written with exactly the same bytes. Any other exception is a bug.
   */
  function check(bytes) {
    let document;
    try {
      document = decodeDocument(bytes);
    } catch (error) {
      if (error instanceof DecodeError) return false;
      throw error;
    }
    assert.deepEqual(encodeDocument(document), bytes);
    return true;
  }

  const reproduce = (seed, bytes) => `seed ${seed}: ${encodeBase64Url(bytes)}`;

  it('survives random bytes', () => {
    for (let seed = 0; seed < FUZZ_CASES; seed++) {
      const rng = mulberry32(seed);
      const bytes = Uint8Array.from({ length: randomInt(rng, 0, 120) }, () =>
        randomInt(rng, 0, 255),
      );
      assert.doesNotThrow(() => check(bytes), reproduce(seed, bytes));
    }
  });

  it('survives valid documents with a few changes, and some of them are still valid', () => {
    let accepted = 0;
    for (let seed = 0; seed < FUZZ_CASES; seed++) {
      const rng = mulberry32(seed);
      const bytes = encodeDocument(randomDocument(rng));
      for (let i = randomInt(rng, 1, 3); i > 0; i--) {
        bytes[randomInt(rng, 0, bytes.length - 1)] ^= 1 << randomInt(rng, 0, 7);
      }
      assert.doesNotThrow(() => (accepted += check(bytes)), reproduce(seed, bytes));
    }
    // If all of them were rejected, the test would never reach the second half of check().
    assert.ok(accepted > FUZZ_CASES / 20, `only ${accepted} accepted`);
    assert.ok(accepted < FUZZ_CASES, 'no change was detected');
  });

  it('gets the same answer from the text and from the bytes', () => {
    const bytes = encodeDocument(SAMPLE);
    assert.deepEqual(decodeBase64Url(encodeBase64Url(bytes)), bytes);
  });
});
