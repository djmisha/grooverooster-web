import { getLocations, toSlug } from "@/utils/getLocations";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";
import { groupCityVenues, isIndexableVenue } from "@/utils/venues";

/** A location is listed only with at least this many upcoming events. */
export const MIN_SITEMAP_EVENTS = 10;

const SITE = "https://www.grooverooster.com";
const FETCH_BATCH = 1; // one city at a time so rebuilds stay gentle on events-api

/** Sitemap-only timeout. City pages keep using getSDHMEventsCached with no extra timeout. */
export const CITY_FETCH_TIMEOUT_MS = 20_000;

const withCityTimeout = async <T>(
  promise: Promise<T>,
  city: string
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `sitemap city fetch timed out after ${CITY_FETCH_TIMEOUT_MS}ms: ${city}`
            )
          );
        }, CITY_FETCH_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export interface CitySitemapData {
  upcomingCount: number;
  indexableVenueSlugs: string[];
}

interface SitemapEntry {
  url: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
}

/** Throws if the city fetch fails. Never hides a failure as an empty city. */
export const fetchCitySitemapData = async (
  id: string | number,
  city: string,
  locationSlug: string = toSlug(city)
): Promise<CitySitemapData> => {
  const locationId = typeof id === "string" ? parseInt(id, 10) : id;
  const events = await withCityTimeout(
    getSDHMEventsCached(locationId, city),
    city
  );
  return {
    upcomingCount: filterPastEventsClientSide(events).length,
    indexableVenueSlugs: groupCityVenues(events, locationSlug)
      .filter(isIndexableVenue)
      .map((venue) => venue.slug),
  };
};

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function renderSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries
    .map(
      (entry) =>
        "<url>\n<loc>" +
        escapeXml(entry.url) +
        "</loc>\n<changefreq>" +
        entry.changeFrequency +
        "</changefreq>\n<priority>" +
        entry.priority +
        "</priority>\n</url>"
    )
    .join("\n");
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls +
    "\n</urlset>\n"
  );
}

/**
 * Sitemap: static hubs plus every location with MIN_SITEMAP_EVENTS or more
 * upcoming events. A state counts the events of its cities; states without
 * cities count 0. Cities with at least one indexable venue also list the hub
 * and those venue URLs. No lastmod: no stored timestamp reflects real changes.
 * Throws if any city fails. Never returns a partial sitemap.
 */
export async function buildSitemapXml(): Promise<string> {
  const locations = getLocations();
  const cities = locations.filter((location) => location.city);

  const cityData = new Map<string, CitySitemapData>();
  for (let i = 0; i < cities.length; i += FETCH_BATCH) {
    const batch = cities.slice(i, i + FETCH_BATCH);
    // A rejected city rejects the whole build.
    const results = await Promise.all(
      batch.map((city) =>
        fetchCitySitemapData(city.id, city.city as string, city.slug)
      )
    );
    batch.forEach((city, index) => {
      cityData.set(city.slug, results[index]);
    });
  }

  const stateCounts = new Map<string, number>();
  for (const city of cities) {
    stateCounts.set(
      city.state,
      (stateCounts.get(city.state) ?? 0) +
        (cityData.get(city.slug)?.upcomingCount ?? 0)
    );
  }

  const routes: SitemapEntry[] = [
    { url: SITE, changeFrequency: "daily", priority: 1 },
    { url: SITE + "/cities", changeFrequency: "monthly", priority: 0.9 },
    { url: SITE + "/states", changeFrequency: "monthly", priority: 0.6 },
    { url: SITE + "/artists", changeFrequency: "weekly", priority: 0.8 },
  ];

  const locationRoutes: SitemapEntry[] = locations
    .filter((location) => {
      const count = location.city
        ? (cityData.get(location.slug)?.upcomingCount ?? 0)
        : (stateCounts.get(location.state) ?? 0);
      return count >= MIN_SITEMAP_EVENTS;
    })
    .map((location) => ({
      url: SITE + "/events/" + location.slug,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  const venueRoutes: SitemapEntry[] = [];
  for (const city of cities) {
    const slugs = cityData.get(city.slug)?.indexableVenueSlugs ?? [];
    if (slugs.length < 1) continue;
    venueRoutes.push({
      url: SITE + "/events/" + city.slug + "/venues",
      changeFrequency: "weekly",
      priority: 0.7,
    });
    for (const slug of slugs) {
      venueRoutes.push({
        url: SITE + "/events/" + city.slug + "/venues/" + slug,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  return renderSitemapXml([...routes, ...locationRoutes, ...venueRoutes]);
}
