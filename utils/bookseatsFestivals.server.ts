import festivalsJson from "@/data/bookseatsFestivals.json";
import type { Event } from "@/types";
import { getEventCitySlug, todayPacific } from "@/utils/eventUrl";

export interface BookSeatsFestival {
  id: string;
  name: string;
  citySlug: string;
  startDate: string; // YYYY-MM-DD, inclusive
  endDate: string; // YYYY-MM-DD, inclusive
  url: string; // BookSeats destination page, server-only
  priceFrom?: number;
  genre?: string; // informational only
  aliases?: string[]; // alternate names for matching only; display uses name
}

/** Client-safe festival summary: no url. */
export interface BookSeatsFestivalSummary {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

const festivals = festivalsJson as BookSeatsFestival[];

const MAX_CITY_FESTIVAL_ROWS = 4;

export const getBookSeatsFestival = (
  id: string
): BookSeatsFestival | undefined =>
  festivals.find((festival) => festival.id === id);

/** lowercase, strip diacritics, & -> and, punctuation -> space, drop 4-digit years. */
export const normalizeFestivalText = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word && !/^(19|20)\d{2}$/.test(word))
    .join(" ");

const containsWords = (haystack: string, needle: string): boolean =>
  Boolean(needle) && ` ${haystack} `.includes(` ${needle} `);

/** Event title text: event name plus artist names (Ticketmaster rows often have name ""). */
const eventTitleText = (event: Event): string =>
  normalizeFestivalText(
    [
      event.name,
      ...(event.artistlist ?? event.artistList ?? []).map((a) => a.name),
    ]
      .filter(Boolean)
      .join(" ")
  );

/** Name check against the festival name and every alias, with the same normalization. */
const nameMatches = (festival: BookSeatsFestival, event: Event): boolean => {
  const title = eventTitleText(event);
  return [festival.name, ...(festival.aliases ?? [])].some((candidate) => {
    const festivalName = normalizeFestivalText(candidate);
    if (containsWords(title, festivalName)) return true;
    // Reverse only for titles of 2+ words, so "Countdown" or a lone artist name can't match.
    return title.includes(" ") && containsWords(festivalName, title);
  });
};

/** City, date range and name check for one festival and one event. */
export const festivalMatchesEvent = (
  festival: BookSeatsFestival,
  event: Event
): boolean => {
  const date = event.date?.slice(0, 10);
  return (
    Boolean(date) &&
    getEventCitySlug(event) === festival.citySlug &&
    (date as string) >= festival.startDate &&
    (date as string) <= festival.endDate &&
    nameMatches(festival, event)
  );
};

export const findBookSeatsFestivalId = (
  event: Event,
  today: string = todayPacific()
): string | undefined => {
  const date = event.date?.slice(0, 10);
  const citySlug = getEventCitySlug(event);
  if (!date || !citySlug) return undefined;
  const matches = festivals.filter(
    (festival) =>
      festival.endDate >= today && festivalMatchesEvent(festival, event)
  );
  // Overlap: prefer the most specific (longest normalized) festival name, then id order.
  matches.sort(
    (a, b) =>
      normalizeFestivalText(b.name).length -
        normalizeFestivalText(a.name).length || a.id.localeCompare(b.id)
  );
  return matches[0]?.id;
};

/** Adds only the festival id. The BookSeats url never leaves the server. */
export const withBookSeatsFestivalIds = (events: Event[]): Event[] =>
  festivals.length === 0
    ? events
    : events.map((event) => {
        const id = findBookSeatsFestivalId(event);
        return id ? { ...event, bookseatsFestivalId: id } : event;
      });

/**
 * Upcoming festivals for a city that none of the city's upcoming events matched.
 * Pass the full upcoming city list (upcomingEvents), not one page.
 */
export const unmatchedFestivalsForCity = (
  citySlug: string,
  events: Event[],
  today: string = todayPacific()
): BookSeatsFestivalSummary[] => {
  const cityFestivals = festivals.filter(
    (festival) => festival.citySlug === citySlug && festival.endDate >= today
  );
  if (cityFestivals.length === 0) return [];
  // Check each festival directly. event.bookseatsFestivalId holds only the
  // overlap winner, so a second overlapping festival could look unmatched.
  const matched = new Set<string>();
  for (const festival of cityFestivals) {
    if (events.some((event) => festivalMatchesEvent(festival, event))) {
      matched.add(festival.id);
    }
  }
  return cityFestivals
    .filter((festival) => !matched.has(festival.id))
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)
    )
    .slice(0, MAX_CITY_FESTIVAL_ROWS)
    .map(({ id, name, startDate, endDate }) => ({
      id,
      name,
      startDate,
      endDate,
    }));
};

/** All upcoming curated BookSeats festivals for one city, soonest first (server-only). */
export const curatedFestivalsForCity = (
  citySlug: string,
  today: string = todayPacific()
): BookSeatsFestival[] =>
  festivals
    .filter(
      (festival) => festival.citySlug === citySlug && festival.endDate >= today
    )
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)
    );

export interface HomepageFestival extends BookSeatsFestivalSummary {
  citySlug: string;
}

const MAX_HOMEPAGE_FESTIVALS = 6;

/** Upcoming festivals across all cities, soonest first, for the homepage row. No url. */
export const upcomingFestivalsForHomepage = (
  today: string = todayPacific(),
  limit: number = MAX_HOMEPAGE_FESTIVALS
): HomepageFestival[] =>
  festivals
    .filter((festival) => festival.endDate >= today)
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)
    )
    .slice(0, limit)
    .map(({ id, name, citySlug, startDate, endDate }) => ({
      id,
      name,
      citySlug,
      startDate,
      endDate,
    }));
