import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { numberToId } from '../../src/js/core/encoding.js';
import { createDraftStore, draftKeyOf } from '../../src/js/services/drafts.js';
import { randomDocument } from '../helpers/generators.js';
import { mulberry32 } from '../helpers/random.js';
import { createForbiddenStorage, createMemoryStorage } from '../helpers/storage.js';

const meeting = (number) => ({ ...randomDocument(mulberry32(number)), key: numberToId(number) });

let clock;
let storage;
let drafts;

beforeEach(() => {
  clock = 1000;
  storage = createMemoryStorage();
  drafts = createDraftStore({ storage, now: () => clock++ });
});

const keys = () => drafts.list().map((draft) => draft.meeting.key);

describe('drafts', () => {
  it('return what was stored, and null for what was not', () => {
    const one = meeting(1);
    assert.equal(drafts.save(one, one.participants[0].id), true);
    assert.deepEqual(drafts.load(one.key), {
      meeting: one,
      selfId: one.participants[0].id,
      savedAt: 1000,
    });
    assert.equal(drafts.load('00000002'), null);
  });

  it('are listed from the most recent to the oldest', () => {
    for (const number of [1, 2, 3]) drafts.save(meeting(number), null);
    drafts.save(meeting(1), null);
    assert.deepEqual(keys(), [1, 3, 2].map(numberToId));
  });

  it('keep the 20 most recent', () => {
    for (let number = 1; number <= 25; number++) drafts.save(meeting(number), null);
    const expected = Array.from({ length: 20 }, (_, i) => numberToId(25 - i));
    assert.deepEqual(keys(), expected);
    drafts.save(meeting(10), null); // it was already there, so nobody has to leave
    assert.equal(keys().length, 20);
  });

  it('can be removed', () => {
    drafts.save(meeting(1), null);
    drafts.remove(numberToId(1));
    assert.deepEqual(drafts.list(), []);
  });

  it('ignore what they cannot read, without deleting it', () => {
    drafts.save(meeting(1), null);
    const [[key, good]] = storage.items;
    const record = JSON.parse(good);
    const damaged = [
      'null',
      '{',
      '{}',
      JSON.stringify({ ...record, schema: 2 }), // from a newer version of the app
      JSON.stringify({ ...record, savedAt: 'yesterday' }),
      JSON.stringify({ ...record, fragment: record.fragment.slice(0, -10) }),
      JSON.stringify({ ...record, fragment: '#main' }),
    ];
    for (const text of damaged) {
      storage.items.set(key, text);
      assert.equal(drafts.load(numberToId(1)), null, text);
      assert.deepEqual(drafts.list(), [], text);
      assert.equal(storage.items.get(key), text);
    }
  });

  it('do not touch what others store', () => {
    storage.items.set('coincide:holidays:v4:MX:2026', '{}');
    storage.items.set('something else', 'of another page');
    for (let number = 1; number <= 25; number++) drafts.save(meeting(number), null);
    assert.equal(storage.items.size, 22);
  });
});

describe('drafts without room', () => {
  it('delete the oldest ones until the new one fits', () => {
    const size = (number) => {
      const single = createMemoryStorage();
      createDraftStore({ storage: single, now: () => 1000 }).save(meeting(number), null);
      return [...single.items.values()][0].length;
    };
    storage = createMemoryStorage({ capacity: size(1) + size(2) + size(3) });
    drafts = createDraftStore({ storage, now: () => clock++ });
    for (const number of [1, 2, 3]) assert.equal(drafts.save(meeting(number), null), true);
    assert.equal(keys().length, 3);
    assert.equal(drafts.save(meeting(4), null), true);
    assert.equal(keys()[0], numberToId(4));
    assert.ok(!keys().includes(numberToId(1)));
  });

  it('say that they could not store it when not even deleting everything is enough', () => {
    storage = createMemoryStorage({ capacity: 10 });
    drafts = createDraftStore({ storage, now: () => clock++ });
    assert.equal(drafts.save(meeting(1), null), false);
  });

  it('work as if there was nothing when the storage is forbidden', () => {
    drafts = createDraftStore({ storage: createForbiddenStorage(), now: () => clock++ });
    assert.equal(drafts.save(meeting(1), null), false);
    assert.equal(drafts.load(numberToId(1)), null);
    assert.deepEqual(drafts.list(), []);
    assert.doesNotThrow(() => drafts.remove(numberToId(1)));
  });
});

describe('draftKeyOf', () => {
  it('recognizes the drafts among all that a page can store', () => {
    assert.equal(draftKeyOf('coincide:draft:0000000a'), '0000000a');
    assert.equal(draftKeyOf('coincide:holidays:v4:MX:2026'), null);
    assert.equal(draftKeyOf(null), null); // localStorage.clear()
  });
});
