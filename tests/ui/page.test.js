import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const root = new URL('../../src/', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');

describe('head of the page', () => {
  it('has no canonical address, because some browsers share it without the meeting', () => {
    assert.doesNotMatch(html, /rel="canonical"|property="og:url"/);
  });

  it('says the real size of the image that chats show', async () => {
    const [, address] = html.match(/property="og:image" content="([^"]+)"/);
    const image = await readFile(new URL(address.replace(/^.*\/coincide\//, ''), root));

    // In a PNG, the width and the height are the first fields after the signature and the header.
    const size = [image.readUInt32BE(16), image.readUInt32BE(20)];
    const written = ['width', 'height'].map((side) => {
      const [, value] = html.match(new RegExp(`property="og:image:${side}" content="(\\d+)"`));
      return Number(value);
    });
    assert.deepEqual(size, written);
  });
});
