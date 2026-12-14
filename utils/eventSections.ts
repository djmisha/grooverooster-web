import { Event } from "@/types";
import { getTodayInLocalTimezone } from "@/utils/dateFilterHelpers";

const MAX_CONCERT_TITLE_GENRES = 4;

/**
 * Normalize an event ID to a string for set membership checks.
 *
 * @param id - Event ID
 * @returns String representation of the ID
 */
export const normalizeEventId = (id: Event["id"]): string => String(id);

/**
 * Extract the calendar date portion (YYYY-MM-DD) from an event date string.
 *
 * @param date - Event date string
 * @returns Calendar date string, or null when missing
 */
const getEventDateString = (date?: string): string | null => {
  if (!date) return null;
  return date.split("T")[0];
};

/**
 * Determine whether an event is happening today or later in the user's
 * local timezone.
 *
 * @param event - Event to check
 * @param today - Today's date in YYYY-MM-DD format
 * @returns True when the event date is today or in the future
 */
export const isUpcomingEvent = (
  event: Event,
  today: string = getTodayInLocalTimezone()
): boolean => {
  const eventDate = getEventDateString(event.date);
  if (!eventDate) return false;
  return eventDate >= today;
};

/**
 * Check whether an event belongs to the dance/electronic genre.
 *
 * @param event - Event to check
 * @returns True when the event is dance/electronic
 */
export const isDanceElectronicEvent = (event: Event): boolean => {
  const genres = [
    ...(event.genres ?? []),
    ...(event.primary_genre ? [event.primary_genre] : []),
  ];
  const isDanceElectronicGenre = genres.some(
    (genre) => genre?.name?.trim().toLowerCase() === "dance/electronic"
  );
  if (isDanceElectronicGenre) return true;
  if (event.electronicgenreind) return true;

  const legacyEvent = event as Event & { electronicGenreInd?: boolean };
  return Boolean(legacyEvent.electronicGenreInd);
};

/**
 * Check whether an event is sourced from Ticketmaster.
 *
 * Supports both the current `source` field and the legacy `eventSource` field.
 *
 * @param event - Event to check
 * @returns True when the event source is Ticketmaster
 */
export const isTicketmasterEvent = (event: Event): boolean => {
  const source = (event.source || event.eventSource || "").trim().toLowerCase();
  return source === "ticketmaster";
};

/**
 * Sort events by date ascending. Events without a parseable date are kept at
 * the end.
 *
 * @param events - Events to sort
 * @returns New sorted array
 */
const sortEventsByDate = (events: Event[]): Event[] =>
  [...events].sort((a, b) => {
    const dateA = a.date ? Date.parse(a.date) : Number.NaN;
    const dateB = b.date ? Date.parse(b.date) : Number.NaN;

    if (Number.isNaN(dateA) && Number.isNaN(dateB)) return 0;
    if (Number.isNaN(dateA)) return 1;
    if (Number.isNaN(dateB)) return -1;
    return dateA - dateB;
  });

/**
 * Select up to six upcoming dance/electronic events. Because events are sorted
 * by date, the next seven days appear first and later events fill any gap.
 *
 * @param events - All upcoming events for the location
 * @param limit - Maximum number of events to return
 * @returns Upcoming EDM events for the spotlight carousel
 */
export const selectEdmSpotlight = (events: Event[], limit = 6): Event[] => {
  const today = getTodayInLocalTimezone();
  return sortEventsByDate(
    events.filter(
      (event) => isUpcomingEvent(event, today) && isDanceElectronicEvent(event)
    )
  ).slice(0, limit);
};

/**
 * Select up to six upcoming Ticketmaster events, excluding any events already
 * featured in the EDM spotlight.
 *
 * @param events - All upcoming events for the location
 * @param excludedIds - Normalized event IDs to exclude
 * @param limit - Maximum number of events to return
 * @returns Upcoming Ticketmaster events for the concerts carousel
 */
export const selectTicketmasterConcerts = (
  events: Event[],
  excludedIds: ReadonlySet<string>,
  limit = 6
): Event[] => {
  const today = getTodayInLocalTimezone();
  return sortEventsByDate(
    events.filter(
      (event) =>
        isUpcomingEvent(event, today) &&
        isTicketmasterEvent(event) &&
        !excludedIds.has(normalizeEventId(event.id))
    )
  ).slice(0, limit);
};

/**
 * Build a human-readable heading from the genres present on the selected
 * Ticketmaster events.
 *
 * Uses the primary genre when present, otherwise all genres on the event. Up to
 * four genres are included in the title.
 *
 * @param events - Events shown in the concerts carousel
 * @returns Section heading such as "Upcoming Concerts in Pop, R&B & Rock"
 */
export const buildConcertSectionTitle = (events: Event[]): string => {
  const genreCounts = new Map<string, { name: string; count: number }>();

  events.forEach((event) => {
    const eventGenres = new Set<string>();

    if (event.primary_genre?.name?.trim()) {
      eventGenres.add(event.primary_genre.name.trim());
    } else if (Array.isArray(event.genres)) {
      event.genres.forEach((genre) => {
        if (genre?.name?.trim()) {
          eventGenres.add(genre.name.trim());
        }
      });
    }

    eventGenres.forEach((name) => {
      const key = name.toLowerCase();
      if (key === "other" || key === "undefined") return;
      const existing = genreCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        genreCounts.set(key, { name, count: 1 });
      }
    });
  });

  const topGenres = Array.from(genreCounts.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, MAX_CONCERT_TITLE_GENRES)
    .map((genre) => genre.name);

  if (topGenres.length === 0) {
    return "Upcoming Concerts";
  }

  if (topGenres.length === 1) {
    return `Upcoming Concerts in ${topGenres[0]}`;
  }

  const genreList = `${topGenres.slice(0, -1).join(", ")} & ${
    topGenres[topGenres.length - 1]
  }`;

  return `Upcoming Concerts in ${genreList}`;
};
