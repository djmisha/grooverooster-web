const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

const addDays = (ymd: string, days: number): string => {
  const dt = new Date(`${ymd}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
};

/**
 * Returns the current or upcoming Fri-Sun window (inclusive) for a YYYY-MM-DD date.
 * - Fri (5): today..today+2
 * - Sat (6): today..today+1
 * - Sun (0): today..today
 * - Mon..Thu (1..4): coming Fri..coming Sun
 */
export const getWeekendWindow = (
  todayYmd: string
): { start: string; end: string } => {
  const dow = new Date(`${todayYmd}T12:00:00Z`).getUTCDay();
  if (dow === 5) return { start: todayYmd, end: addDays(todayYmd, 2) };
  if (dow === 6) return { start: todayYmd, end: addDays(todayYmd, 1) };
  if (dow === 0) return { start: todayYmd, end: todayYmd };
  const daysToFri = 5 - dow;
  return {
    start: addDays(todayYmd, daysToFri),
    end: addDays(todayYmd, daysToFri + 2),
  };
};

/**
 * Selects indices into a rank-ordered candidate date list for the weekend carousel:
 * 1. Take upcoming candidates inside the current/upcoming Fri-Sun window in rank order, up to maxVisible (8).
 * 2. If fewer than minWeekend (4) fall in the weekend window, fill remaining slots up to maxVisible
 *    with the next upcoming candidates (date >= todayYmd) sorted by date ASC, then original rank ASC.
 */
export const selectWeekendCandidateIndices = (
  dates: string[],
  todayYmd: string,
  maxVisible = 8,
  minWeekend = 4
): number[] => {
  if (!YMD_RE.test(todayYmd) || dates.length === 0 || maxVisible <= 0) {
    return [];
  }

  const { start, end } = getWeekendWindow(todayYmd);
  const weekend: number[] = [];

  for (let i = 0; i < dates.length && weekend.length < maxVisible; i++) {
    const day = dates[i]?.slice(0, 10) ?? "";
    if (!YMD_RE.test(day) || day < todayYmd) continue;
    if (day >= start && day <= end) weekend.push(i);
  }

  if (weekend.length >= minWeekend) return weekend;

  const picked = new Set(weekend);
  const fallback = dates
    .map((raw, index) => ({ index, day: raw?.slice(0, 10) ?? "" }))
    .filter(
      ({ index, day }) =>
        !picked.has(index) && YMD_RE.test(day) && day >= todayYmd
    )
    .sort((a, b) => a.day.localeCompare(b.day) || a.index - b.index)
    .slice(0, maxVisible - weekend.length)
    .map(({ index }) => index);

  return [...weekend, ...fallback];
};
