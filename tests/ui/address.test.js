import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toFragment } from '../../src/js/core/encoding.js';
import { createEvent } from '../../src/js/core/time.js';
import { resolveAddress } from '../../src/js/ui/address.js';
import { randomDocument } from '../helpers/generators.js';
import { mulberry32 } from '../helpers/random.js';

const link = randomDocument(mulberry32(1));
const draftOf = (meeting) => ({ meeting, selfId: null, savedAt: 0 });
const nothing = () => null;

describe('resolveAddress', () => {
  it('goes home without a meeting in the address', () => {
    assert.deepEqual(resolveAddress('', nothing), { type: 'home' });
    assert.deepEqual(resolveAddress('#main', nothing), { type: 'home' });
  });

  it('says why a link cannot be read', () => {
    assert.deepEqual(resolveAddress('#m=AAAA', nothing), { type: 'broken', code: 'incomplete' });
  });

  it('opens a meeting that is new in this device', () => {
    assert.deepEqual(resolveAddress(toFragment(link), nothing), { type: 'open', link });
  });

  it('merges a meeting with the copy of this device, looking for it by its key', () => {
    const draft = draftOf(link);
    const load = (key) => (key === link.key ? draft : null);
    assert.deepEqual(resolveAddress(toFragment(link), load), { type: 'merge', link, draft });
  });

  it('never lets a link replace a different meeting with the same key', () => {
    const event = createEvent({ ...link.event, title: 'Otra cosa' });
    const draft = draftOf({ ...link, event });
    assert.equal(resolveAddress(toFragment(link), () => draft).type, 'conflict');
  });
});
