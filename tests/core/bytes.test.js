import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createByteReader, createByteWriter } from '../../src/js/core/bytes.js';

describe('byte writer', () => {
  it('writes the most significant byte first', () => {
    const writer = createByteWriter();
    writer.writeU8(0x01);
    writer.writeU16(0x0203);
    writer.writeU32(0x04050607);
    writer.writeBytes(Uint8Array.of(8, 9));
    assert.deepEqual(writer.toBytes(), Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9));
  });

  it('keeps everything when it grows, wherever the limit falls', () => {
    for (let capacity = 1; capacity <= 12; capacity++) {
      const writer = createByteWriter(capacity);
      for (let i = 0; i < 20; i++) writer.writeU32(i * 0x01010101);
      const reader = createByteReader(writer.toBytes());
      for (let i = 0; i < 20; i++) assert.equal(reader.readU32(), i * 0x01010101);
    }
  });

  it('rejects numbers that do not fit instead of cutting them', () => {
    const writer = createByteWriter();
    assert.throws(() => writer.writeU8(256), RangeError);
    assert.throws(() => writer.writeU16(-1), RangeError);
    assert.throws(() => writer.writeU32(2 ** 32), RangeError);
    assert.throws(() => writer.writeU16(1.5), TypeError);
    assert.equal(writer.toBytes().length, 0);
  });
});

describe('byte reader', () => {
  it('reads the values back, also from the middle of a larger buffer', () => {
    const bytes = Uint8Array.of(99, 99, 1, 2, 3, 0xff, 0xff, 0xff, 0xfe, 7, 99).subarray(2, 10);
    const reader = createByteReader(bytes);
    assert.equal(reader.readU8(), 1);
    assert.equal(reader.readU16(), 0x0203);
    assert.equal(reader.readU32(), 0xfffffffe);
    assert.equal(reader.remaining, 1);
    assert.deepEqual([...reader.readBytes(1)], [7]);
    assert.equal(reader.remaining, 0);
  });

  it('says that the data is cut when there is not enough of it', () => {
    const truncated = { name: 'DecodeError', code: 'truncated' };
    for (const read of ['readU8', 'readU16', 'readU32']) {
      assert.throws(() => createByteReader(new Uint8Array(0))[read](), truncated);
    }
    assert.throws(() => createByteReader(Uint8Array.of(1, 2)).readBytes(3), truncated);
  });
});
