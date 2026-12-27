import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { markdownTable, measure, median, percentile } from '../../benchmarks/measure.js';

describe('benchmark statistics', () => {
  it('median of an odd and an even number of values', () => {
    assert.equal(median([9, 1, 5]), 5);
    assert.equal(median([4, 1, 3, 2]), 2.5);
  });

  it('percentile by nearest rank', () => {
    const values = Array.from({ length: 20 }, (_, i) => i + 1);
    assert.equal(percentile(values, 0.95), 19);
    assert.equal(percentile(values, 1), 20);
  });

  it('do not reorder the values they receive', () => {
    const values = [3, 1, 2];
    median(values);
    percentile(values, 0.5);
    assert.deepEqual(values, [3, 1, 2]);
  });

  it('measure returns the time of one call', () => {
    const result = measure(() => [1], { warmupMs: 1, minSampleMs: 0.5, samples: 3 });
    assert.ok(result.medianMs > 0 && result.medianMs < 1);
    assert.ok(result.iterations >= 1);
  });

  it('formats tables in Markdown', () => {
    assert.equal(markdownTable(['a', 'b'], [[1, 2]]), '| a | b |\n| ---: | ---: |\n| 1 | 2 |');
  });
});
