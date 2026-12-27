import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText } from '../../src/js/core/text.js';

describe('cleanText', () => {
  it('trims the ends and collapses inner whitespace', () => {
    assert.equal(cleanText('  Ana \t María\n'), 'Ana María');
  });

  it('treats non-breaking spaces as whitespace', () => {
    assert.equal(cleanText('\u00a0Ana\u00a0\u00a0María'), 'Ana María');
  });

  it('keeps accents, case and emoji', () => {
    assert.equal(cleanText('José Ñúñez 👩‍💻'), 'José Ñúñez 👩‍💻');
  });

  it('replaces lone surrogates, which UTF-8 cannot represent', () => {
    assert.equal(cleanText('a\ud800b'), 'a\ufffdb');
  });

  it('is idempotent', () => {
    const once = cleanText('  a   b\ud800 ');
    assert.equal(cleanText(once), once);
  });
});
