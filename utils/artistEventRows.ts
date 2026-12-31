import type { Event } from "@/types";
import { allLocations } from "@/utils/getLocations";
import { getEventCitySlug, getEventPath } from "@/utils/eventUrl";
import { buildGoHref } from "@/utils/affiliateGo";
import { buildTicketTracking } from "@/utils/affiliateTracking";

export interface ArtistEventRow {
  id: string;
  date: string; // YYYY-MM-DD
  dateLabel: string; // "Sat, Mar 6, 2027"
  label: string; // "Venue · City, ST" or "Event name · Venue · City, ST"
  href: string | null; // event page, null when no city slug
  ticketsHref: string | null; // /go/{id}?p=artist_page&c={city}
  ticketsAriaLabel: string | null;
  rowAriaLabel: string | null;
  tracking: string | null; // JSON TicketTracking for the click delegate
}

const cityById = new Map(
  allLocations
    .filter((location) => location.city)
    .map((location) => [
      String(location.id),
      { city: location.city as string, stateCode: location.stateCode },
    ])
);

const formatRowDate = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** Trim, ignore case and punctuation, so "Levity!" matches "Levity". */
export const normalizeArtistLabel = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

export const eventNameDiffersFromArtist = (
  eventName: string | undefined,
  artistName: string
): boolean => {
  const eventNorm = normalizeArtistLabel(eventName ?? "");
  if (!eventNorm) return false;
  return eventNorm !== normalizeArtistLabel(artistName);
};

export const buildArtistEventRows = (
  events: Event[],
  artistName: string
): ArtistEventRow[] =>
  [...events]
    .sort((a, b) => a.date.slice(0, 10).localeCompare(b.date.slice(0, 10)))
    .map((event, index) => {
      const metro =
        event.location_id != null
          ? cityById.get(String(event.location_id))
          : undefined;
      const city = event.venue?.city?.trim() || metro?.city || "";
      const state = event.venue?.state?.trim() || metro?.stateCode || "";
      const cityText = [city, state].filter(Boolean).join(", ");
      const venue = event.venue?.name?.trim() || "";
      const eventName = event.name?.trim() || "";
      const showEventName = eventNameDiffersFromArtist(eventName, artistName);
      const label = [showEventName ? eventName : "", venue, cityText]
        .filter(Boolean)
        .join(" · ");
      const dateLabel = formatRowDate(event.date);
      const href = getEventPath(event);
      const rowText = [dateLabel, label].filter(Boolean).join(" · ");

      // Same rule as EventCard: only Ticketmaster events with a ticket link.
      const source = event.source || event.eventSource;
      const hasTicket =
        source === "ticketmaster" && Boolean(event.ticketUrl || event.link);
      const ticketsHref = hasTicket
        ? buildGoHref(event.id, "artist_page", getEventCitySlug(event))
        : null;

      return {
        id: String(event.id),
        date: event.date.slice(0, 10),
        dateLabel,
        label,
        href,
        ticketsHref,
        ticketsAriaLabel: ticketsHref
          ? `Tickets for ${label || artistName} on ${dateLabel} (opens in new tab)`
          : null,
        rowAriaLabel: href ? rowText : null,
        tracking: ticketsHref
          ? JSON.stringify(buildTicketTracking(event, "artist_page", index + 1))
          : null,
      };
    });
