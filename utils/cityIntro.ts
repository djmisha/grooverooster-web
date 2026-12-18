import { Event } from "@/types";
import { countEventGenres } from "@/utils/eventSections";
import { rankSeoGenres, ToSlugArtist } from "@/utils/utilities";
import { getEventPath, isIndexableEvent } from "@/utils/eventUrl";
import { allLocations, toSlug } from "@/utils/getLocations";
import { allArtists } from "@/utils/getArtists";
import { getTodayInLocalTimezone } from "@/utils/dateFilterHelpers";
import { groupCityVenues, isIndexableVenue } from "@/utils/venues";

const MAX_NEARBY = 4;
export const MAX_NEARBY_MILES = 300;
const MAX_VENUES = 3;
const MAX_ARTISTS = 8;
const MAX_BIG_DATES = 3;
// Intro date range ignores events further out than this (placeholder /
// far-future upstream dates). The events themselves are still listed.
const RANGE_MAX_DAYS = 365;

export interface NamedCount {
  name: string;
  count: number;
}

export interface LinkedCount extends NamedCount {
  href: string;
}

export interface BigDate {
  title: string;
  date: string;
  venue: string;
  href: string;
}

export interface NearbyCity {
  name: string;
  href: string;
  miles: number;
}

export interface CityIntro {
  eventCount: number;
  firstDate: string | null;
  lastDate: string | null;
  genres: string[];
  topVenues: Array<NamedCount & { href?: string }>;
  topArtists: LinkedCount[];
  nextBigDates: BigDate[];
  nearbyCities: NearbyCity[];
}

const linkableArtistSlugs = new Set(allArtists.map((a) => a.slug));

const topCounts = (names: string[], limit: number): NamedCount[] => {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
};

const toRad = (deg: number) => (deg * Math.PI) / 180;
const milesBetween = (
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
) => {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
};

export const getNearbyCities = (citySlug: string): NearbyCity[] => {
  const cities = allLocations.filter(
    (l) => l.city && l.latitude != null && l.longitude != null
  );
  const self = cities.find((l) => toSlug(l.city!) === citySlug);
  if (!self) return [];
  return cities
    .filter((l) => l !== self)
    .map((l) => ({
      name: l.city!,
      href: `/events/${toSlug(l.city!)}`,
      miles: Math.round(
        milesBetween(
          { latitude: self.latitude!, longitude: self.longitude! },
          { latitude: l.latitude!, longitude: l.longitude! }
        )
      ),
    }))
    .filter((c) => c.miles <= MAX_NEARBY_MILES)
    .sort((a, b) => a.miles - b.miles || a.name.localeCompare(b.name))
    .slice(0, MAX_NEARBY);
};

const artistsOf = (e: Event) =>
  (e.artistlist ?? e.artistList ?? []).filter(
    (a) => a.id != null && a.name?.trim()
  );

/** Facts about a city's upcoming events. Input must already exclude past events. */
export const buildCityIntro = (
  events: Event[],
  citySlug: string
): CityIntro => {
  const dates = events
    .map((e) => e.date?.slice(0, 10))
    .filter((d): d is string => Boolean(d))
    .sort();
  const rangeEnd = new Date(`${getTodayInLocalTimezone()}T12:00:00Z`);
  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + RANGE_MAX_DAYS);
  const rangeCap = rangeEnd.toISOString().slice(0, 10);
  const rangeDates = dates.filter((d) => d <= rangeCap);
  const venues = groupCityVenues(events, citySlug)
    .filter((venue) => venue.n365 >= 2)
    .slice(0, MAX_VENUES)
    .map((venue) => ({
      name: venue.name,
      count: venue.n365,
      ...(isIndexableVenue(venue)
        ? { href: `/events/${citySlug}/venues/${venue.slug}` }
        : {}),
    }));
  const topArtists = topCounts(
    events.flatMap((e) => artistsOf(e).map((a) => a.name!.trim())),
    50
  )
    .map((a) => ({ ...a, slug: ToSlugArtist(a.name) }))
    .filter((a) => linkableArtistSlugs.has(a.slug))
    .slice(0, MAX_ARTISTS)
    .map(({ slug, ...a }) => ({ ...a, href: `/artist/${slug}` }));
  const nextBigDates = events
    .filter(isIndexableEvent)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .flatMap((e) => {
      const href = getEventPath(e);
      if (!href) return [];
      return [
        {
          title: artistsOf(e)[0]?.name?.trim() || e.name || "",
          date: e.date.slice(0, 10),
          venue: e.venue?.name?.trim() ?? "",
          href,
        },
      ];
    })
    .slice(0, MAX_BIG_DATES);

  return {
    eventCount: events.length,
    firstDate: dates[0] ?? null,
    // No event within the cap: lastDate = firstDate hides the range text.
    lastDate: rangeDates[rangeDates.length - 1] ?? dates[0] ?? null,
    genres: rankSeoGenres(countEventGenres(events)),
    topVenues: venues,
    topArtists,
    nextBigDates,
    nearbyCities: getNearbyCities(citySlug),
  };
};
