/**
 * Build the canonical URL path for an events page.
 *
 * Page 1 lives at the location root (e.g. `/events/atlanta`) while later
 * pages use a crawlable path segment (e.g. `/events/atlanta/page-2`).
 *
 * @param slug - The location slug
 * @param page - The one-based page number
 * @param genre - Optional genre filter to preserve across pages
 * @returns The path for the requested page
 */
export const getEventsPageHref = (
  slug: string,
  page: number,
  genre?: string | null
): string => {
  const path = page <= 1 ? `/events/${slug}` : `/events/${slug}/page-${page}`;
  return genre ? `${path}?genre=${encodeURIComponent(genre)}` : path;
};

/**
 * Parse a numeric page value (e.g. from a `?page=2` query string).
 *
 * @param value - Raw numeric page value
 * @returns The parsed page number, or `null` when it is not a positive integer
 */
export const parsePageNumber = (value?: string | null): number | null => {
  if (!value || !/^[1-9]\d*$/.test(value)) return null;
  return Number(value);
};

/**
 * Parse the `page-{N}` path segment used by paginated event URLs.
 *
 * Rejects bare numeric segments so `/events/atlanta/2` cannot become a
 * duplicate of `/events/atlanta/page-2`.
 *
 * @param segment - Raw dynamic route segment (e.g. `page-2`)
 * @returns The parsed page number, or `null` when the segment is invalid
 */
export const parsePageSegment = (segment?: string | null): number | null => {
  if (!segment || !segment.startsWith("page-")) return null;
  return parsePageNumber(segment.slice("page-".length));
};

/** Events shown per list page (city, state and page-N). */
export const EVENTS_PER_PAGE = 21;

/**
 * Number of list pages for an event count (at least 1).
 *
 * @param count - Upcoming event count
 * @returns Total pages
 */
export const getTotalPages = (count: number): number =>
  Math.max(1, Math.ceil(count / EVENTS_PER_PAGE));
