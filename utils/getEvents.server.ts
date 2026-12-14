import { unstable_cache } from "next/cache";
import { getSDHMEvents } from "./getEvents";

/**
 * Cross-request cached SDHM events fetcher.
 *
 * Paginated event pages for the same location share the cached result instead
 * of re-fetching the events API on every navigation. Successful results are
 * cached for 6 hours (matching the app's existing API cache window). Errors
 * are thrown on a cache miss and are therefore never cached.
 */
export const getSDHMEventsCached = unstable_cache(
  (locationId: number, city: string) => getSDHMEvents(locationId, city),
  ["sdhm-events"],
  { revalidate: 21600 }
);
