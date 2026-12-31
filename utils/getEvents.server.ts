import { cache } from "react";
import { unstable_cache } from "next/cache";
import {
  fetchCityEventsPayload,
  type DroppedEventIds,
} from "./sdhmEvents.server";
import { toPublicEvents } from "./affiliateGo";
import { rememberAffiliateTargets } from "./affiliateLookup.server";
import { withBookSeatsFestivalIds } from "./bookseatsFestivals.server";
import type { Event } from "@/types";

export interface CityEventsPayload {
  events: Event[];
  droppedIds: DroppedEventIds;
}

/**
 * Cross-request cached SDHM events fetcher.
 *
 * Paginated event pages for the same location share the cached result instead
 * of re-fetching the events API on every navigation. Successful results are
 * cached for 24 hours. Errors
 * are thrown on a cache miss and are therefore never cached.
 *
 * The React cache wrapper dedupes calls made by `generateMetadata` and the
 * page render in the same request, so a cold data cache only fetches once.
 *
 * Cached rows keep the raw ticket URL on the server. Callers that serialize
 * events to the browser must use getSDHMEventsCached, which strips impact URLs.
 */
const getSDHMEventsRawCached = cache(
  unstable_cache(
    async (locationId: number, city: string) => {
      const payload = await fetchCityEventsPayload(locationId, city);
      rememberAffiliateTargets(payload.events);
      return payload;
    },
    // Payload is now { events, droppedIds }. Bump so old Event[] entries are ignored.
    ["sdhm-events-v2"],
    { revalidate: 86400 }
  )
);

/** Cached city events plus the dropped-id map built while that list was deduped. */
export const getSDHMCityPayloadCached = cache(
  async (locationId: number, city: string): Promise<CityEventsPayload> => {
    const payload = await getSDHMEventsRawCached(locationId, city);
    return {
      events: withBookSeatsFestivalIds(toPublicEvents(payload.events)),
      droppedIds: payload.droppedIds ?? {},
    };
  }
);

/** City events with impact tracking URLs replaced by first-party /go paths. */
export const getSDHMEventsCached = cache(
  async (locationId: number, city: string): Promise<Event[]> =>
    (await getSDHMCityPayloadCached(locationId, city)).events
);
