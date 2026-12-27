/** Reading and writing binary data, always big-endian: the most significant byte goes first. */

import { DecodeError } from './errors.js';
import { assertIntegerInRange } from './validate.js';

/**
 * Appends numbers and bytes to a buffer that doubles its size when it is full. Each time it grows
 * it copies everything it has, but as the size doubles, writing n bytes copies less than 2n in
 * total: O(1) amortized per byte.
 */
export function createByteWriter(capacity = 64) {
  let bytes = new Uint8Array(capacity);
  let view = new DataView(bytes.buffer);
  let length = 0;

  /** Makes room for `count` more bytes and returns the position where they go. */
  function reserve(count) {
    const position = length;
    length += count;
    if (length > bytes.length) {
      const larger = new Uint8Array(Math.max(length, bytes.length * 2));
      larger.set(bytes.subarray(0, position));
      bytes = larger;
      view = new DataView(bytes.buffer);
    }
    return position;
  }

  return {
    // setUint8 and company would silently cut a number that does not fit.
    writeU8(value) {
      assertIntegerInRange('u8', value, 0, 0xff);
      const position = reserve(1);
      view.setUint8(position, value);
    },

    writeU16(value) {
      assertIntegerInRange('u16', value, 0, 0xffff);
      const position = reserve(2);
      view.setUint16(position, value);
    },

    writeU32(value) {
      assertIntegerInRange('u32', value, 0, 0xffffffff);
      const position = reserve(4);
      view.setUint32(position, value);
    },

    writeBytes(source) {
      const position = reserve(source.length);
      bytes.set(source, position);
    },

    /** A copy with exactly what has been written. */
    toBytes: () => bytes.slice(0, length),
  };
}

/**
 * Reads what a writer wrote, in the same order.
 *
 * Every method throws DecodeError('truncated') if there are not enough bytes.
 */
export function createByteReader(bytes) {
  // The array may be a window over a larger buffer, so the view needs its position and length.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = 0;

  function take(count) {
    const start = position;
    if (start + count > bytes.length) {
      throw new DecodeError('truncated', `${count} bytes needed at position ${start}`);
    }
    position += count;
    return start;
  }

  return {
    readU8: () => view.getUint8(take(1)),
    readU16: () => view.getUint16(take(2)),
    readU32: () => view.getUint32(take(4)),
    readBytes(count) {
      const start = take(count);
      return bytes.subarray(start, start + count);
    },
    get remaining() {
      return bytes.length - position;
    },
  };
}
