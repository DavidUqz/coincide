import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchHolidays, parseHolidays } from '../../src/js/core/holidays.js';
import { legalHolidays } from '../helpers/holidays.js';

const answer = JSON.parse(
  await readFile(new URL('../fixtures/holidays-mx-2026.json', import.meta.url), 'utf8'),
);
const christmas = {
  date: '2026-12-25',
  name: 'Christmas Day',
  nationalHoliday: true,
  holidayTypes: ['Public'],
};

describe('parseHolidays', () => {
  it('reads a real answer: only the days off by law, with their names in Spanish', () => {
    assert.deepEqual(parseHolidays(answer), [
      { date: '2026-01-01', name: 'Año Nuevo' },
      { date: '2026-02-02', name: 'Día de la Constitución' },
      { date: '2026-03-16', name: 'Natalicio de Benito Juárez' },
      { date: '2026-05-01', name: 'Día del Trabajo' },
      { date: '2026-09-16', name: 'Día de la Independencia' },
      { date: '2026-11-16', name: 'Día de la Revolución' },
      { date: '2026-12-25', name: 'Navidad' },
    ]);
  });

  it('agrees with the dates that the law gives', () => {
    assert.deepEqual(
      parseHolidays(answer).map(({ date }) => date),
      legalHolidays(2026).map(({ date }) => date),
    );
  });

  it('ignores holidays of a single state and fields that it does not know', () => {
    const local = { ...christmas, nationalHoliday: false, subdivisionCodes: ['MX-GRO'] };
    assert.deepEqual(parseHolidays([local, { ...christmas, newField: 1 }]), [
      { date: '2026-12-25', name: 'Navidad' },
    ]);
  });

  it('shows a name without translation as it comes', () => {
    assert.equal(parseHolidays([{ ...christmas, name: 'New Holiday' }])[0].name, 'New Holiday');
  });

  const invalid = [
    ['something that is not a list', { holidays: [] }],
    ['null', null],
    ['an empty item', [null]],
    ['a date with time', [{ ...christmas, date: '2026-12-25T00:00:00' }]],
    ['a day that does not exist', [{ ...christmas, date: '2026-02-30' }]],
    ['a name that is missing', [{ ...christmas, name: undefined }]],
    [
      'the field of the old version of the API',
      [{ ...christmas, nationalHoliday: undefined, global: true }],
    ],
    ['types that are not a list', [{ ...christmas, holidayTypes: 'Public' }]],
  ];
  for (const [description, payload] of invalid) {
    it(`rejects the whole answer with ${description}`, () => {
      const withValid = Array.isArray(payload) ? [christmas, ...payload] : payload;
      assert.throws(() => parseHolidays(withValid), TypeError);
    });
  }
});

describe('matchHolidays', () => {
  it('gives the holiday of each day of the meeting, or null', () => {
    const holidays = [
      { date: '2026-11-16', name: 'Día de la Revolución' },
      { date: '2026-12-25', name: 'Navidad' },
    ];
    assert.deepEqual(matchHolidays(['2026-11-15', '2026-11-16', '2026-11-17'], holidays), [
      null,
      'Día de la Revolución',
      null,
    ]);
    assert.deepEqual(matchHolidays(['2026-11-16'], []), [null]);
  });
});
