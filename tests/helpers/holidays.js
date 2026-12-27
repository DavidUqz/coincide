/**
 * Public holidays of Mexico by law: article 74 of the Ley Federal del Trabajo, without the
 * election days. It is an independent reference to check what the API answers.
 */
export function legalHolidays(year) {
  const monday = (month, which) => {
    const first = new Date(Date.UTC(year, month - 1, 1));
    const untilMonday = (8 - first.getUTCDay()) % 7;
    return isoDate(year, month, 1 + untilMonday + 7 * (which - 1));
  };
  const holidays = [
    [isoDate(year, 1, 1), "New Year's Day"],
    [monday(2, 1), 'Constitution Day'],
    [monday(3, 3), "Benito Juárez's birthday"],
    [isoDate(year, 5, 1), 'Labour Day'],
    [isoDate(year, 9, 16), 'Independence Day'],
    [monday(11, 3), 'Revolution Day'],
    [isoDate(year, 12, 25), 'Christmas Day'],
  ];
  // Every six years a new president takes office, on October 1 since 2024.
  if (year >= 2024 && (year - 2024) % 6 === 0) {
    holidays.splice(5, 0, [isoDate(year, 10, 1), 'Inauguration Day']);
  }
  return holidays.map(([date, name]) => ({ date, name }));
}

const isoDate = (year, month, day) =>
  [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
