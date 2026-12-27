import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { SETUP_MESSAGES, setupMessage } from '../../src/js/ui/messages.js';
import { validateSetup } from '../../src/js/ui/setup-model.js';

process.env.TZ = 'America/Tijuana';

const VALID = {
  ownerName: 'Ana',
  title: 'Junta',
  startDate: '2026-11-16',
  days: '7',
  startHour: '8',
  endHour: '22',
  minDuration: '60',
  minAttendees: '3',
};

// One way to cause each problem.
const CASES = [
  ['ownerName', 'length', { ownerName: '' }],
  ['title', 'length', { title: 'x'.repeat(81) }],
  ['startDate', 'invalid', { startDate: '2026-02-30' }],
  ['startDate', 'item-range', { startDate: '1950-01-01' }],
  ['days', 'type', { days: '' }],
  ['days', 'range', { days: '15' }],
  ['startHour', 'type', { startHour: 'x' }],
  ['startHour', 'range', { startHour: '24' }],
  ['endHour', 'type', { endHour: 'x' }],
  ['endHour', 'range', { endHour: '25' }],
  ['endHour', 'order', { endHour: '7' }],
  ['endHour', 'overlap', { startDate: '2027-03-14', startHour: '0', endHour: '24' }],
  ['minDuration', 'invalid', { minDuration: '45' }],
  ['minDuration', 'range', { endHour: '9', minDuration: '120' }],
  ['minAttendees', 'type', { minAttendees: 'tres' }],
  ['minAttendees', 'range', { minAttendees: '0' }],
];

describe('setup messages', () => {
  for (const [field, code, overrides] of CASES) {
    it(`explain ${field} / ${code}`, () => {
      const { issues } = validateSetup({ ...VALID, ...overrides });
      const issue = issues.find((i) => i.field === field);
      assert.equal(issue?.code, code);
      assert.match(setupMessage(issue), /^[¿A-Z].+\.$/);
      assert.doesNotMatch(setupMessage(issue), /undefined|NaN/);
    });
  }

  it('have no entry that the form can never need', () => {
    const written = Object.entries(SETUP_MESSAGES).flatMap(([field, codes]) =>
      Object.keys(codes).map((code) => `${field}/${code}`),
    );
    const covered = CASES.map(([field, code]) => `${field}/${code}`);
    assert.deepEqual(written.toSorted(), covered.toSorted());
  });

  it('fall back to a generic sentence, with a warning for the developer', () => {
    const warn = mock.method(console, 'warn', () => {});
    assert.equal(setupMessage({ field: 'title', code: 'new' }), 'Revisa este campo.');
    assert.equal(warn.mock.callCount(), 1);
  });
});
