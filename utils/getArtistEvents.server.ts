import { cache } from "react";
import { unstable_cache } from "next/cache";
import { parseData } from "./getEvents";
import { Event } from "@/types";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";
import { toPublicEvents } from "./affiliateGo";
import { rememberAffiliateTargets } from "./affiliateLookup.server";
import { withBookSeatsFestivalIds } from "./bookseatsFestivals.server";
import {
  calculateVenueSimilarity,
  cityWordsOf,
  dropEdmTrainDuplicatesOfTicketmaster,
  normalizeVenue,
} from "./crossSourceDedupe";

/**
 * Upcoming events for one artist (EDM Train artist id) from events-api / our DB.
 * Cached 24 h like city events (utils/getEvents.server.ts). Throws inside the cache
 * so failures are never cached.
 *
 * events-api returns canonical rows (same dedupe + city-list reconciliation the
 * city pages use), so this module does not fan out to per-city event lists.
 */
const loadArtistEvents = cache(
  unstable_cache(
    async (id: string | number): Promise<Event[]> => {
      const res = await fetch(`${process.env.API_URL_SDHM}/artist/${id}`, {
        headers: { "x-api-key": process.env.API_KEY_SDHM ?? "" },
        cache: "force-cache",
      });
      if (!res.ok) throw new Error(`events-api artist ${id}: ${res.status}`);
      const json: { data?: Event[] } = await res.json();
      if (!Array.isArray(json.data))
        throw new Error(`events-api artist ${id}: malformed data`);
      const events = parseData(json.data);
      rememberAffiliateTargets(events);
      return events;
    },
    ["artist-events"],
    { revalidate: 86400 }
  )
);

// Same venue test as the city route, including the empty-cleaned-name guard.
// Artist events span many cities, so use each venue's own city for normalization.
const isSameVenue = (a: Event, b: Event): boolean => {
  if (!a.venue?.name || !b.venue?.name) return false;
  if (a.venue.name.toLowerCase() === b.venue.name.toLowerCase()) return true;
  const city = a.venue.city || b.venue.city || "";
  if (
    !normalizeVenue(a.venue.name, city) ||
    !normalizeVenue(b.venue.name, city)
  ) {
    return false;
  }
  return calculateVenueSimilarity(a.venue.name, b.venue.name, city) >= 0.8;
};

export const dedupeArtistEvents = (events: Event[]): Event[] =>
  dropEdmTrainDuplicatesOfTicketmaster(events, events, cityWordsOf(), (a, b) =>
    isSameVenue(a as Event, b as Event)
  );

export type ArtistEventsResult = { ok: true; events: Event[] } | { ok: false };

export const getArtistEventsResult = cache(
  async (id: string | number): Promise<ArtistEventsResult> => {
    try {
      const events = withBookSeatsFestivalIds(
        toPublicEvents(await loadArtistEvents(id))
      );
      // Filter after the 24 h data cache, with the same cutoff as city pages.
      return { ok: true, events: filterPastEventsClientSide(events) };
    } catch (error) {
      console.error("Error fetching artist events:", error);
      return { ok: false };
    }
  }
);

export const getArtistEvents = async (
  id: string | number
): Promise<Event[]> => {
  const result = await getArtistEventsResult(id);
  return result.ok ? result.events : [];
};
