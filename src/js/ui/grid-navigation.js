const PAGE = 4; // two hours

/**
 * Where a key takes the focus inside the calendar, following the grid pattern of the ARIA
 * Authoring Practices Guide. Pure, so the whole table of keys can be tested in Node.
 *
 * | Key                 | Goes to                             |
 * | ------------------- | ----------------------------------- |
 * | arrows              | the next cell, stopping at the edge |
 * | Home, End           | first or last day, same time        |
 * | Page Up, Page Down  | two hours up or down                |
 * | Ctrl+Home, Ctrl+End | first or last cell of the calendar  |
 *
 * @param {{ day: number, position: number }} cell
 * @param {{ key: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean }} keys
 * @param {{ days: number, slotsPerDay: number }} size
 * @returns {{ day: number, position: number } | null} null if the key does not move the focus
 */
export function nextCell(
  { day, position },
  { key, ctrlKey = false, metaKey = false, altKey = false },
  { days, slotsPerDay },
) {
  const lastDay = days - 1;
  const lastPosition = slotsPerDay - 1;

  // The other combinations belong to the browser: Alt+← goes back to the previous page.
  if (altKey) return null;
  if (ctrlKey || metaKey) {
    if (key === 'Home') return { day: 0, position: 0 };
    if (key === 'End') return { day: lastDay, position: lastPosition };
    return null;
  }

  switch (key) {
    case 'ArrowUp':
      return { day, position: Math.max(position - 1, 0) };
    case 'ArrowDown':
      return { day, position: Math.min(position + 1, lastPosition) };
    case 'ArrowLeft':
      return { day: Math.max(day - 1, 0), position };
    case 'ArrowRight':
      return { day: Math.min(day + 1, lastDay), position };
    case 'Home':
      return { day: 0, position };
    case 'End':
      return { day: lastDay, position };
    case 'PageUp':
      return { day, position: Math.max(position - PAGE, 0) };
    case 'PageDown':
      return { day, position: Math.min(position + PAGE, lastPosition) };
    default:
      return null;
  }
}
