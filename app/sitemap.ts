import { MetadataRoute } from "next";
import { getLocations } from "@/utils/getLocations";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";

// The listing follows live event counts; never serve a build-time snapshot.
export const dynamic = "force-dynamic";

/** A location is listed only with at least this many upcoming events. */
export const MIN_SITEMAP_EVENTS = 10;

const SITE = "https://www.grooverooster.com";
const FETCH_BATCH = 8;

/**
 * Upcoming events for one city. Returns Infinity when the fetch fails, so an
 * upstream outage never drops a URL from the sitemap.
 */
const countUpcoming = async (
  id: string | number,
  city: string
): Promise<number> => {
  try {
    const locationId = typeof id === "string" ? parseInt(id) : id;
    const events = await getSDHMEventsCached(locationId, city);
    return filterPastEventsClientSide(events).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
};

/**
 * Sitemap: static hubs plus every location with MIN_SITEMAP_EVENTS or more
 * upcoming events. A state counts the events of its cities; states without
 * cities count 0. No lastmod: no stored timestamp reflects real changes.
 *
 * @returns Sitemap entries
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const locations = getLocations();
  const cities = locations.filter((location) => location.city);

  const cityCounts = new Map<string, number>();
  for (let i = 0; i < cities.length; i += FETCH_BATCH) {
    const batch = cities.slice(i, i + FETCH_BATCH);
    const counts = await Promise.all(
      batch.map((city) => countUpcoming(city.id, city.city as string))
    );
    batch.forEach((city, j) => cityCounts.set(city.slug, counts[j]));
  }

  const stateCounts = new Map<string, number>();
  for (const city of cities) {
    stateCounts.set(
      city.state,
      (stateCounts.get(city.state) ?? 0) + (cityCounts.get(city.slug) ?? 0)
    );
  }

  const routes: MetadataRoute.Sitemap = [
    { url: SITE, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/cities`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/states`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/artists`, changeFrequency: "weekly", priority: 0.8 },
  ];

  const locationRoutes: MetadataRoute.Sitemap = locations
    .filter((location) => {
      const count = location.city
        ? (cityCounts.get(location.slug) ?? 0)
        : (stateCounts.get(location.state) ?? 0);
      return count >= MIN_SITEMAP_EVENTS;
    })
    .map((location) => ({
      url: `${SITE}/events/${location.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  return [...routes, ...locationRoutes];
}
