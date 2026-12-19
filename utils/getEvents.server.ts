import { cache } from "react";
import { unstable_cache } from "next/cache";
import { fetchCityEvents } from "./sdhmEvents.server";

/**
 * Cross-request cached SDHM events fetcher.
 *
 * Paginated event pages for the same location share the cached result instead
 * of re-fetching the events API on every navigation. Successful results are
 * cached for 6 hours (matching the app's existing API cache window). Errors
 * are thrown on a cache miss and are therefore never cached.
 *
 * The React cache wrapper dedupes calls made by `generateMetadata` and the
 * page render in the same request, so a cold data cache only fetches once.
 */
export const getSDHMEventsCached = cache(
  unstable_cache(
    (locationId: number, city: string) => fetchCityEvents(locationId, city),
    ["sdhm-events"],
    { revalidate: 21600 }
  )
);
