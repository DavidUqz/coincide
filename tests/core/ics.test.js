import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildIcs, icsFileName } from '../../src/js/core/ics.js';

const MEETING = {
  uid: '0000000a-20261116T150000Z@example.com',
  title: 'Revisión del proyecto',
  description: 'Pueden Ana y Beto.',
  startsAt: Date.UTC(2026, 10, 16, 15, 0),
  endsAt: Date.UTC(2026, 10, 16, 16, 30),
  createdAt: Date.UTC(2026, 10, 14, 1, 2, 3, 456),
};
const lineOf = (ics, name) => unfold(ics).find((line) => line.startsWith(`${name}:`));
/** What a calendar does when it reads the file. */
const unfold = (ics) => ics.replaceAll('\r\n ', '').split('\r\n');

describe('buildIcs', () => {
  it('writes the complete file', () => {
    assert.equal(
      buildIcs(MEETING),
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//DavidUqz//Coincide//ES',
        'BEGIN:VEVENT',
        'UID:0000000a-20261116T150000Z@example.com',
        'DTSTAMP:20261114T010203Z',
        'DTSTART:20261116T150000Z',
        'DTEND:20261116T163000Z',
        'SUMMARY:Revisión del proyecto',
        'DESCRIPTION:Pueden Ana y Beto.',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
      ].join('\r\n'),
    );
  });

  it('escapes the characters that separate values', () => {
    const ics = buildIcs({ ...MEETING, title: 'A; B, C\\D', description: 'Uno\nDos' });
    assert.equal(lineOf(ics, 'SUMMARY'), 'SUMMARY:A\\; B\\, C\\\\D');
    assert.equal(lineOf(ics, 'DESCRIPTION'), 'DESCRIPTION:Uno\\nDos');
  });

  it('cannot be used to add lines from a title', () => {
    const ics = buildIcs({ ...MEETING, title: 'A\nATTACH:http://example.com' });
    assert.equal(lineOf(ics, 'ATTACH'), undefined);
  });

  it('never writes a line of more than 75 octets, and loses nothing', () => {
    const octets = (text) => new TextEncoder().encode(text).length;
    for (const letter of ['a', 'ñ', '李', '😀']) {
      for (let length = 0; length <= 80; length++) {
        const title = letter.repeat(length);
        const ics = buildIcs({ ...MEETING, title });
        for (const line of ics.split('\r\n')) assert.ok(octets(line) <= 75, line);
        assert.equal(lineOf(ics, 'SUMMARY'), `SUMMARY:${title}`);
        assert.ok(ics.isWellFormed(), 'no character is cut in the middle');
      }
    }
  });
});

describe('icsFileName', () => {
  it('only uses characters that any system accepts', () => {
    assert.equal(icsFileName('Revisión: 2ª parte (final)'), 'revision-2a-parte-final.ics');
    assert.equal(icsFileName('¿Año nuevo?'), 'ano-nuevo.ics');
    assert.equal(icsFileName('../../etc/passwd'), 'etc-passwd.ics');
  });

  it('has a name even if nothing of the title can be used', () => {
    assert.equal(icsFileName('李小龍 😀'), 'reunion.ics');
  });
});
