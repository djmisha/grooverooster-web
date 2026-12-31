import type { Event } from "@/types";
import {
  calculateVenueSimilarity,
  cityWordsOf,
  hasVenueSignal,
} from "@/utils/crossSourceDedupe";

const artistsOf = (event: Event): string[] =>
  (event.artistlist ?? event.artistList ?? [])
    .map((artist) => artist.name?.trim().toLowerCase())
    .filter((name): name is string => Boolean(name));

/** Case, punctuation, and parenthetical notes such as "(18+ Event)". */
const normalizeShowName = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, "");

const sameShow = (a: Event, b: Event): boolean => {
  const nameA = normalizeShowName(a.name ?? "");
  const nameB = normalizeShowName(b.name ?? "");
  // Festival lineups overlap. A shared artist is not the same show when both
  // titles are present and differ, e.g. "Countdown" vs "Countdown Afterparty".
  if (nameA && nameB) return nameA === nameB;
  const artistsA = artistsOf(a);
  const artistsB = artistsOf(b);
  if (artistsA.length > 0 && artistsB.length > 0) {
    return artistsA.some((name) => artistsB.includes(name));
  }
  return false;
};

const venueMatches = (a: Event, b: Event, city: string): boolean => {
  if (
    a.venue?.canonical_id &&
    b.venue?.canonical_id &&
    a.venue.canonical_id === b.venue.canonical_id
  ) {
    return true;
  }
  if (!a.venue?.name || !b.venue?.name) return false;
  if (a.venue.name.toLowerCase() === b.venue.name.toLowerCase()) return true;
  return calculateVenueSimilarity(a.venue.name, b.venue.name, city) >= 0.8;
};

/**
 * When a city list drops an event id as a duplicate, return the row that
 * replaced the same show. Returns null when that show has no remaining page.
 */
export const findSurvivingCityEvent = (
  rawEvents: Event[],
  processedEvents: Event[],
  eventId: string,
  city: string
): Event | null => {
  const rawEvent = rawEvents.find((event) => String(event.id) === eventId);
  if (!rawEvent) return null;

  const date = rawEvent.date.slice(0, 10);
  const cityWords = cityWordsOf(city);
  const matches = processedEvents.filter((event) => {
    if (event.date.slice(0, 10) !== date) return false;
    if (!venueMatches(rawEvent, event, city)) return false;
    if (!sameShow(rawEvent, event)) return false;
    return hasVenueSignal(rawEvent, event, cityWords, (left, right) =>
      venueMatches(left as Event, right as Event, city)
    );
  });

  if (matches.length === 0) return null;
  const sameName = matches.find(
    (event) => (event.name || "") === (rawEvent.name || "")
  );
  return sameName ?? matches[0];
};
