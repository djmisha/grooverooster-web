import { Event } from "@/types";
import { getTodayInLocalTimezone } from "@/utils/dateFilterHelpers";
import { EDM_GENRE_NAME } from "@/utils/utilities";
import type { GenreCount } from "@/utils/utilities";

const MAX_CONCERT_TITLE_GENRES = 6;
const REMAINING_GENRE_RANK = 6;

/**
 * Rank a genre name by the preferred Ticketmaster display order:
 * Pop, Rock, Country, Latin, Hip-Hop/Rap, R&B, then everything else.
 *
 * @param name - Genre name
 * @returns Priority rank (lower comes first)
 */
const getGenrePriorityRank = (name: string): number => {
  const normalized = name.trim().toLowerCase();
  if (normalized === "pop") return 0;
  if (normalized === "rock") return 1;
  if (normalized === "country") return 2;
  if (normalized === "latin" || normalized.startsWith("latin ")) return 3;
  if (
    normalized.startsWith("hip-hop") ||
    normalized.startsWith("hip hop") ||
    normalized === "rap"
  ) {
    return 4;
  }
  if (normalized === "r&b" || normalized === "rnb" || normalized === "r & b") {
    return 5;
  }
  return REMAINING_GENRE_RANK;
};

/**
 * Return the genre names used to classify an event. The primary genre wins
 * when present; otherwise all genres are considered.
 *
 * @param event - Event to inspect
 * @returns Genre names for the event
 */
const getEventGenreNames = (event: Event): string[] => {
  const primaryGenre = event.primary_genre?.name?.trim();
  if (primaryGenre) return [primaryGenre];
  if (!Array.isArray(event.genres)) return [];
  return event.genres
    .map((genre) => genre?.name?.trim())
    .filter((name): name is string => Boolean(name));
};

/**
 * Determine the highest-priority genre rank for an event. Events without a
 * recognised genre share the remaining-genres rank.
 *
 * @param event - Event to inspect
 * @returns Priority rank
 */
const getEventPriorityRank = (event: Event): number => {
  const genreNames = getEventGenreNames(event);
  if (genreNames.length === 0) return REMAINING_GENRE_RANK;
  return Math.min(...genreNames.map(getGenrePriorityRank));
};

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
 * Count upcoming events per genre for SEO copy.
 *
 * An event counts once per distinct genre name (its genres plus the primary
 * genre). Events that `isDanceElectronicEvent` accepts also count toward
 * "Dance/Electronic", including the electronicgenreind flag.
 *
 * @param events - Upcoming events for one location
 * @returns Event count per genre name, unordered
 */
export const countEventGenres = (events: Event[]): GenreCount[] => {
  const counts = new Map<string, number>();
  for (const event of events) {
    const names = new Set<string>();
    const genres = [
      ...(event.genres ?? []),
      ...(event.primary_genre ? [event.primary_genre] : []),
    ];
    for (const genre of genres) {
      const name = genre?.name?.trim();
      if (!name) continue;
      names.add(
        name.toLowerCase() === EDM_GENRE_NAME.toLowerCase()
          ? EDM_GENRE_NAME
          : name
      );
    }
    if (isDanceElectronicEvent(event)) names.add(EDM_GENRE_NAME);
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count }));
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
 * Events are grouped by the preferred genre order (Pop, Rock, Country, Latin,
 * Hip-Hop/Rap, R&B, then others) and picked round-robin so the row leads with
 * Pop, then Rock, then Country, before filling any remaining slots.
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
  const candidates = events.filter(
    (event) =>
      isUpcomingEvent(event, today) &&
      isTicketmasterEvent(event) &&
      !excludedIds.has(normalizeEventId(event.id))
  );

  const groups = new Map<number, Event[]>();
  candidates.forEach((event) => {
    const rank = getEventPriorityRank(event);
    const group = groups.get(rank) ?? [];
    group.push(event);
    groups.set(rank, group);
  });

  const ranks = Array.from(groups.keys()).sort((a, b) => a - b);
  ranks.forEach((rank) => {
    groups.set(rank, sortEventsByDate(groups.get(rank) ?? []));
  });

  const selected: Event[] = [];
  let addedInPass = true;

  while (selected.length < limit && addedInPass) {
    addedInPass = false;
    for (const rank of ranks) {
      const nextEvent = groups.get(rank)?.shift();
      if (!nextEvent) continue;
      selected.push(nextEvent);
      addedInPass = true;
      if (selected.length === limit) break;
    }
  }

  return selected;
};

/**
 * Build a human-readable heading from the genres present on the selected
 * Ticketmaster events.
 *
 * Uses the primary genre when present, otherwise all genres on the event.
 * Genres are ordered Pop, Rock, Country, Latin, Hip-Hop/Rap, R&B, then the
 * remaining genres, with up to six shown.
 *
 * @param events - Events shown in the concerts carousel
 * @returns Section heading such as "Upcoming Concerts in Pop, Rock & Country"
 */
export const buildConcertSectionTitle = (events: Event[]): string => {
  const genreCounts = new Map<
    string,
    { name: string; count: number; rank: number }
  >();

  events.forEach((event) => {
    const eventGenres = new Set(getEventGenreNames(event));

    eventGenres.forEach((name) => {
      const key = name.toLowerCase();
      if (key === "other" || key === "undefined") return;
      const existing = genreCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        genreCounts.set(key, {
          name,
          count: 1,
          rank: getGenrePriorityRank(name),
        });
      }
    });
  });

  const topGenres = Array.from(genreCounts.values())
    .sort(
      (a, b) =>
        a.rank - b.rank || b.count - a.count || a.name.localeCompare(b.name)
    )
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
