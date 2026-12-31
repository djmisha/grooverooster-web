import type { Event } from "@/types";

const PLACEHOLDER_VENUE_NAMES = new Set([
  "tba",
  "tbd",
  "to be announced",
  "secret location",
  "private location",
  "private residence",
  "unknown",
  "various venues",
  "multiple venues",
  "live stream",
  "livestream",
  "online",
  "virtual",
]);

export function isPlaceholderEventVenue(event: Event): boolean {
  if (event.livestreamind || event.livestreamInd) return true;
  if (event.venue?.is_placeholder) return true;
  const name = (event.venue?.canonical_name || event.venue?.name || "")
    .trim()
    .toLowerCase();
  if (!name) return true;
  return PLACEHOLDER_VENUE_NAMES.has(name);
}

function formatShortDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Builds a concise one-line summary from post-filter upcoming events, e.g.:
 * "12 upcoming shows in 8 cities. Next: Jan 9 at Belly Up, San Diego"
 * Skips placeholder venues (Live Stream, TBA, etc.) for city count and "Next:".
 */
export function buildArtistStatsLine(events: Event[]): string | null {
  if (!events || events.length === 0) return null;

  const showCount = events.length;
  const showLabel = showCount === 1 ? "upcoming show" : "upcoming shows";

  const cities = new Set<string>();
  let nextRealEvent: Event | undefined;

  for (const event of events) {
    if (isPlaceholderEventVenue(event)) continue;
    if (!nextRealEvent && event.date) {
      nextRealEvent = event;
    }
    const city = event.venue?.city?.trim();
    if (city) {
      cities.add(city.toLowerCase());
    }
  }

  const cityPart =
    cities.size > 0
      ? ` in ${cities.size} ${cities.size === 1 ? "city" : "cities"}`
      : "";

  let nextPart = "";
  if (nextRealEvent && nextRealEvent.date) {
    const venueName = (
      nextRealEvent.venue?.canonical_name ||
      nextRealEvent.venue?.name ||
      ""
    ).trim();
    const cityName = nextRealEvent.venue?.city?.trim();
    const place = [venueName, cityName].filter(Boolean).join(", ");
    if (place) {
      nextPart = ` Next: ${formatShortDate(nextRealEvent.date)} at ${place}`;
    }
  }

  return `${showCount} ${showLabel}${cityPart}.${nextPart}`;
}
