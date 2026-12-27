import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { heatLevel } from '../../src/js/ui/heat.js';

describe('heatLevel', () => {
  it('keeps the first and the last levels for nobody and everybody', () => {
    for (let total = 1; total <= 30; total++) {
      assert.equal(heatLevel(0, total), 0);
      assert.equal(heatLevel(total, total), 4);
      if (total > 1) assert.equal(heatLevel(total - 1, total) < 4, true, `${total - 1}/${total}`);
    }
  });

  it('never goes down when somebody else can', () => {
    for (let total = 1; total <= 30; total++) {
      for (let count = 1; count <= total; count++) {
        assert.ok(heatLevel(count, total) >= heatLevel(count - 1, total), `${count}/${total}`);
      }
    }
  });

  it('uses the levels in between', () => {
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((count) => heatLevel(count, 5)),
      [1, 1, 2, 3, 4],
    );
  });
});
