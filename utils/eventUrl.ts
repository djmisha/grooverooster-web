import { Event } from "@/types";
import { allLocations, getLocationData, toSlug } from "@/utils/getLocations";

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const SLUG_TEXT_MAX = 60;

const toWords = (text: string): string[] =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Readable part of an event URL: artist-event-venue-mon-d-yyyy.
 * Lowercase ASCII, repeated words dropped, text capped at 60 chars on a word boundary.
 */
export const buildEventSlug = (event: Event): string => {
  const firstArtist = (event.artistlist ?? event.artistList ?? [])[0]?.name;
  const seen = new Set<string>();
  const kept: string[] = [];
  let length = 0;
  for (const word of toWords(
    `${firstArtist ?? ""} ${event.name ?? ""} ${event.venue?.name ?? ""}`
  )) {
    if (seen.has(word)) continue;
    seen.add(word);
    const next = kept.length ? length + 1 + word.length : word.length;
    if (next > SLUG_TEXT_MAX) break;
    kept.push(word);
    length = next;
  }
  const [year, month, day] = event.date.slice(0, 10).split("-");
  return [...kept, MONTHS[Number(month) - 1], String(Number(day)), year].join(
    "-"
  );
};

/** Event segments end in the upstream id (6+ digits), so "page-2" never matches. */
export const parseEventSegment = (segment: string): string | null =>
  segment.match(/-(\d{6,})$/)?.[1] ?? null;

const citySlugById = new Map(
  allLocations
    .filter((location) => location.city)
    .map((location) => [String(location.id), toSlug(location.city as string)])
);

/** City slug from location_id (city pages), else from the venue city (artist pages). */
export const getEventCitySlug = (event: Event): string | null => {
  const byLocation =
    event.location_id != null
      ? citySlugById.get(String(event.location_id))
      : undefined;
  if (byLocation) return byLocation;
  const cityName =
    event.venue?.city || event.venue?.location?.split(",")[0]?.trim();
  if (!cityName) return null;
  const slug = toSlug(cityName);
  return getLocationData(slug)?.city ? slug : null;
};

export const getEventPath = (
  event: Event,
  citySlug: string | null = getEventCitySlug(event)
): string | null =>
  citySlug ? `/events/${citySlug}/${buildEventSlug(event)}-${event.id}` : null;

export const todayPacific = (): string => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) =>
    parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

export const isPastEvent = (event: Event): boolean =>
  event.date.slice(0, 10) < todayPacific();

/** Index only Ticketmaster-ticketed events with a real artist, an image and a venue. */
export const isIndexableEvent = (event: Event): boolean => {
  let host = "";
  try {
    host = new URL(event.link ?? "").hostname;
  } catch {
    host = "";
  }
  const source = event.source || event.eventSource;
  const ticketed =
    source === "ticketmaster" ||
    host.includes("ticketmaster") ||
    Boolean(event.link?.startsWith("/go/"));
  const hasArtist = (event.artistlist ?? event.artistList ?? []).some(
    (artist) => artist.id != null
  );
  return (
    ticketed &&
    source !== "edmtrain" &&
    hasArtist &&
    Boolean(event.image) &&
    Boolean(event.venue?.name?.trim())
  );
};
