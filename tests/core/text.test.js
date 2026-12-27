import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText } from '../../src/js/core/text.js';
import { mulberry32, randomInt, randomItem } from '../helpers/random.js';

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

  it('stores the same text for letters and accents that arrive together or apart', () => {
    assert.equal(cleanText('Jose\u0301'), 'José');
  });

  it('removes what cannot be seen', () => {
    assert.equal(cleanText('Ana\u202egnp.exe'), 'Anagnp.exe'); // it would be read backwards
    assert.equal(cleanText('\u200b\u2066\ufeff'), '');
    assert.equal(cleanText('Ana\u0000\u0007B'), 'Ana B');
  });

  it('gives the same result when it is applied twice', () => {
    const pieces = [
      'a',
      'e',
      '\u0301',
      ' ',
      '\t',
      '\u200b',
      '\u202e',
      '\ud800',
      '\udc00',
      '\u0000',
      'ñ',
    ];
    const rng = mulberry32(3629);
    for (let i = 0; i < 2000; i++) {
      const text = Array.from({ length: randomInt(rng, 0, 8) }, () => randomItem(rng, pieces)).join(
        '',
      );
      const once = cleanText(text);
      assert.equal(cleanText(once), once, JSON.stringify(text));
    }
  });
});
