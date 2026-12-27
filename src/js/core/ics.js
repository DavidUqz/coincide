/**
 * A meeting as an iCalendar file (RFC 5545), the format that every calendar can import.
 *
 * Times are written in UTC, so the calendar of each person shows its own local time and there is
 * no need to describe the time zone inside the file.
 */

const MAX_OCTETS = 75; // per line, without the line break

/**
 * O(n)
 *
 * @param {{ uid: string, title: string, description: string, startsAt: number, endsAt: number,
 *   createdAt: number }} meeting instants in UTC ms. The uid tells a calendar that two files are
 *   the same event, so it can update it instead of repeating it.
 * @returns {string}
 */
export function buildIcs({ uid, title, description, startsAt, endsAt, createdAt }) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DavidUqz//Coincide//ES',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtc(createdAt)}`,
    `DTSTART:${formatUtc(startsAt)}`,
    `DTEND:${formatUtc(endsAt)}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map((line) => `${foldLine(line)}\r\n`).join('');
}

/** 2026-11-16T15:00:00.000Z → 20261116T150000Z */
function formatUtc(instant) {
  return new Date(instant).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

/** These characters separate values in the format, so inside a text they need a backslash. */
function escapeText(text) {
  return text.replace(/[\\;,]/g, '\\$&').replaceAll('\n', '\\n');
}

/**
 * Cuts a long line in several ones that start with a space, as the standard recommends. The limit
 * is in octets and not in characters: "ñ" takes two, and it cannot be cut in the middle.
 */
function foldLine(line) {
  const encoder = new TextEncoder();
  const pieces = [''];
  let octets = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (octets + size > MAX_OCTETS) {
      pieces.push('');
      octets = 1; // the space at the beginning
    }
    pieces[pieces.length - 1] += character;
    octets += size;
  }
  return pieces.join('\r\n ');
}

/** 'Revisión: 2ª parte' → 'revision-2a-parte.ics', a name that any system accepts. */
export function icsFileName(title) {
  const name = title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${name || 'reunion'}.ics`;
}
