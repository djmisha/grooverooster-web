import type { Metadata } from "next";
import { Event } from "@/types";
import { getEventPath, todayPacific } from "@/utils/eventUrl";
import { allArtists } from "@/utils/getArtists";
import { ToSlugArtist } from "@/utils/utilities";

/** A venue page is indexable with at least this many events in the next 90 days. */
export const MIN_INDEXABLE_VENUE_EVENTS_90D = 3;

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

const MAX_ARTISTS = 8;
const ARTIST_POOL = 50;
const HUB_DASH = "\u2013";

const linkableArtistSlugs = new Set(allArtists.map((artist) => artist.slug));

export interface VenueUpcomingEvent {
  id: string | number;
  title: string;
  date: string;
  href: string;
  label?: string;
}

export interface VenueArtistLink {
  name: string;
  count: number;
  slug: string;
  href: string;
}

export interface VenueNextEvent {
  title: string;
  date: string;
  href: string;
}

export interface CityVenueSummary {
  canonicalId: string;
  slug: string;
  name: string;
  address?: string;
  shortAddress?: string;
  city?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
  n90: number;
  edm90: number;
  n365: number;
  popularityScore: number;
  nextEvent?: VenueNextEvent;
  events: VenueUpcomingEvent[];
  genres: string[];
  topArtists: VenueArtistLink[];
}

export type VenueIndexState = "index" | "noindex" | "redirect";

interface CountGroup {
  canonicalId: string;
  slugs: Map<string, number>;
  names: Map<string, number>;
  canonicalNames: Map<string, number>;
  addresses: Map<string, number>;
  cities: Map<string, number>;
  states: Map<string, number>;
  events: Event[];
}

/**
 * URL slug for a venue name. Matches events-api `slugifyVenue`: NFKD, strip
 * diacritics, lowercase, non-alphanumerics to a single hyphen.
 */
export const slugifyVenue = (name: string): string =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const addIsoDays = (isoDate: string, days: number): string => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const bump = (map: Map<string, number>, value?: string) => {
  const trimmed = value?.trim();
  if (!trimmed) return;
  map.set(trimmed, (map.get(trimmed) ?? 0) + 1);
};

const mostFrequent = (map: Map<string, number>): string | undefined => {
  let best: string | undefined;
  let bestCount = -1;
  for (const [value, count] of map) {
    const wins =
      count > bestCount ||
      (count === bestCount &&
        best !== undefined &&
        value.localeCompare(best) < 0);
    if (wins) {
      best = value;
      bestCount = count;
    }
  }
  return best;
};

const shortStreet = (address?: string): string | undefined => {
  const trimmed = address?.trim();
  if (!trimmed) return undefined;
  const comma = trimmed.indexOf(",");
  if (comma === -1) return trimmed;
  const street = trimmed.slice(0, comma).trim();
  return street || undefined;
};

const finiteCoord = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const coordsOf = (
  event: Event
): { latitude: number; longitude: number } | undefined => {
  const latitude = finiteCoord(event.venue?.latitude);
  const longitude = finiteCoord(event.venue?.longitude);
  if (latitude === undefined || longitude === undefined) return undefined;
  return { latitude, longitude };
};

const titleOf = (event: Event): string => {
  const artist = (event.artistlist ?? event.artistList ?? []).find((item) =>
    item.name?.trim()
  );
  return artist?.name?.trim() || event.name?.trim() || "Live music";
};

const isMissingGenre = (name?: string): boolean => {
  const trimmed = name?.trim();
  return !trimmed || trimmed.toLowerCase() === "undefined";
};

const labelOf = (event: Event): string | undefined => {
  const genre = event.primary_genre?.name?.trim();
  if (genre && !isMissingGenre(genre)) return genre;
  if (event.electronicgenreind) return "EDM";
  return undefined;
};

const genresOf = (events: VenueUpcomingEvent[]): string[] => {
  const counts = new Map<string, number>();
  for (const event of events) {
    const label = event.label?.trim();
    if (!label || label.toLowerCase() === "other") continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
};

const artistsOf = (event: Event) =>
  (event.artistlist ?? event.artistList ?? []).filter(
    (artist) => artist.id != null && artist.name?.trim()
  );

const topArtistsFor = (events: Event[]): VenueArtistLink[] => {
  const counts = new Map<string, number>();
  for (const event of events) {
    for (const artist of artistsOf(event)) {
      const name = artist.name?.trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, ARTIST_POOL)
    .map((artist) => ({ ...artist, slug: ToSlugArtist(artist.name) }))
    .filter((artist) => linkableArtistSlugs.has(artist.slug))
    .slice(0, MAX_ARTISTS)
    .map(({ name, count, slug }) => ({
      name,
      count,
      slug,
      href: `/artist/${slug}`,
    }));
};

const toSummary = (
  group: CountGroup,
  locationSlug: string,
  citySlug: string,
  end90: string
): CityVenueSummary | null => {
  const name =
    mostFrequent(group.canonicalNames) ||
    mostFrequent(group.names) ||
    "Live music venue";
  const slug = (mostFrequent(group.slugs) || slugifyVenue(name)).toLowerCase();
  if (!slug || slug === citySlug) return null;

  const sorted = [...group.events].sort((a, b) => {
    const byDate = a.date.slice(0, 10).localeCompare(b.date.slice(0, 10));
    if (byDate !== 0) return byDate;
    return String(a.id).localeCompare(String(b.id));
  });

  const events: VenueUpcomingEvent[] = sorted.map((event) => {
    const label = labelOf(event);
    return {
      id: event.id,
      title: titleOf(event),
      date: event.date.slice(0, 10),
      href: getEventPath(event, locationSlug) ?? "",
      ...(label ? { label } : {}),
    };
  });

  const in90 = sorted.filter((event) => event.date.slice(0, 10) <= end90);
  const n90 = in90.length;
  const edm90 = in90.filter((event) => event.electronicgenreind).length;
  const n365 = sorted.length;
  const address = mostFrequent(group.addresses);
  const city = mostFrequent(group.cities);
  const state = mostFrequent(group.states);
  const isCoords = (
    value: { latitude: number; longitude: number } | undefined
  ): value is { latitude: number; longitude: number } => Boolean(value);
  const matchedCoords =
    (address
      ? sorted
          .filter((event) => event.venue?.address?.trim() === address)
          .map(coordsOf)
          .find(isCoords)
      : undefined) ?? sorted.map(coordsOf).find(isCoords);

  const first = events[0];

  return {
    canonicalId: group.canonicalId,
    slug,
    name,
    ...(address ? { address, shortAddress: shortStreet(address) } : {}),
    ...(city ? { city } : {}),
    ...(state ? { state } : {}),
    ...(matchedCoords ? matchedCoords : {}),
    n90,
    edm90,
    n365,
    popularityScore: n90 + edm90,
    ...(first
      ? {
          nextEvent: { title: first.title, date: first.date, href: first.href },
        }
      : {}),
    events,
    genres: genresOf(events),
    topArtists: topArtistsFor(sorted),
  };
};

/**
 * Groups a city's upcoming events into canonical venues for the next 365
 * Pacific days. Placeholder venues and slugs that collide with the city slug
 * are dropped. When canonical fields are missing, venues group by slugify(name).
 */
export const groupCityVenues = (
  events: Event[],
  locationSlug: string
): CityVenueSummary[] => {
  const today = todayPacific();
  const end90 = addIsoDays(today, 90);
  const end365 = addIsoDays(today, 365);
  const citySlug = locationSlug.trim().toLowerCase();
  const groups = new Map<string, CountGroup>();

  for (const event of events) {
    const venue = event.venue;
    if (!venue || venue.is_placeholder === true) continue;
    const fallbackSlug = (
      venue.slug?.trim() || slugifyVenue(venue.name ?? "")
    ).toLowerCase();
    if (!fallbackSlug || fallbackSlug === citySlug) continue;
    const day = event.date?.slice(0, 10) ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < today || day > end365) {
      continue;
    }

    const key = venue.canonical_id?.trim() || fallbackSlug;
    let group = groups.get(key);
    if (!group) {
      group = {
        canonicalId: key,
        slugs: new Map(),
        names: new Map(),
        canonicalNames: new Map(),
        addresses: new Map(),
        cities: new Map(),
        states: new Map(),
        events: [],
      };
      groups.set(key, group);
    }
    bump(group.slugs, fallbackSlug);
    bump(group.names, venue.name);
    bump(group.canonicalNames, venue.canonical_name);
    bump(group.addresses, venue.address);
    bump(group.cities, venue.city);
    bump(group.states, venue.state);
    group.events.push(event);
  }

  const summaries: CityVenueSummary[] = [];
  for (const group of groups.values()) {
    const summary = toSummary(group, locationSlug, citySlug, end90);
    if (summary) summaries.push(summary);
  }

  summaries.sort(
    (a, b) =>
      b.popularityScore - a.popularityScore ||
      b.edm90 - a.edm90 ||
      a.name.localeCompare(b.name)
  );
  return summaries;
};

export const isIndexableVenue = (venue: CityVenueSummary): boolean =>
  venue.n90 >= MIN_INDEXABLE_VENUE_EVENTS_90D;

/**
 * Index, noindex, or redirect a venue page from its 90-day and 365-day counts.
 * Missing venues and venues with nothing in the next year redirect.
 */
export const venueIndexState = (
  venue: CityVenueSummary | undefined
): VenueIndexState => {
  if (!venue || venue.n365 === 0) return "redirect";
  if (isIndexableVenue(venue)) return "index";
  return "noindex";
};

const clip = (text: string, max: number): string => {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}\u2026`;
};

const joinList = (items: string[]): string => {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
};

/** "12 upcoming events through Aug 21, 2027 across Rock, Pop and Jazz" */
export const buildVenueSummaryLine = (
  n365: number,
  through: string | null,
  genres: string[]
): string => {
  const noun = n365 === 1 ? "event" : "events";
  const top = genres.slice(0, 3);
  return (
    `${n365} upcoming ${noun}` +
    (through ? ` through ${through}` : "") +
    (top.length ? ` across ${joinList(top)}` : "")
  );
};

const includesPlace = (venueName: string, place: string): boolean => {
  const needle = place.trim().toLowerCase();
  return needle.length > 0 && venueName.toLowerCase().includes(needle);
};

const firstWithin = (candidates: string[], max: number): string =>
  candidates.find((candidate) => candidate.length <= max) ??
  clip(candidates[candidates.length - 1] ?? "", max);

const seoMetadata = (
  title: string,
  description: string,
  canonical: string,
  siteName: string
): Metadata => ({
  title: { absolute: title },
  description,
  alternates: { canonical },
  openGraph: {
    title,
    description,
    url: canonical,
    type: "website",
    siteName,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
});

const fitDescription = (
  build: (picked: string[]) => string,
  names: string[]
) => {
  let picked = names.filter(Boolean).slice(0, 3);
  let text = build(picked);
  while (text.length > DESCRIPTION_MAX && picked.length > 0) {
    picked = picked.slice(0, -1);
    text = build(picked);
  }
  return clip(text, DESCRIPTION_MAX);
};

export interface VenueHubSeoInput {
  place: string;
  venueCount: number;
  totalEvents: number;
  topVenueNames: string[];
  canonical: string;
}

export interface VenuePageSeoInput {
  venueName: string;
  place: string;
  n365: number;
  topArtistNames: string[];
  canonical: string;
}

/** SERP title and description for a city venue hub. Never includes the brand. */
export const buildVenueHubSeo = ({
  place,
  venueCount,
  totalEvents,
  topVenueNames,
  canonical,
}: VenueHubSeoInput): Metadata => {
  const title = firstWithin(
    [
      `${venueCount} Music Venues in ${place} ${HUB_DASH} Upcoming Shows & Tickets`,
      `${venueCount} Music Venues in ${place} ${HUB_DASH} Shows & Tickets`,
      `Music Venues in ${place} ${HUB_DASH} Upcoming Shows & Tickets`,
    ],
    TITLE_MAX
  );
  const lead = `Browse ${venueCount} live music venues in ${place} with ${totalEvents} upcoming shows`;
  const tail = "Compare schedules, addresses, and tickets.";
  const description = fitDescription(
    (names) =>
      names.length
        ? `${lead}, including ${joinList(names)}. ${tail}`
        : `${lead}. ${tail}`,
    topVenueNames
  );
  return seoMetadata(title, description, canonical, place);
};

/** SERP title and description for one venue. Never includes the brand. */
export const buildVenuePageSeo = ({
  venueName,
  place,
  n365,
  topArtistNames,
  canonical,
}: VenuePageSeoInput): Metadata => {
  const withCount = `Schedule & Tickets (${n365} Shows)`;
  const plain = "Schedule & Tickets";
  const clipped = `${clip(venueName, 41)} ${plain}`;
  const title = includesPlace(venueName, place)
    ? firstWithin(
        [`${venueName} ${withCount}`, `${venueName} ${plain}`, clipped],
        TITLE_MAX
      )
    : firstWithin(
        [
          `${venueName} ${place} ${withCount}`,
          `${venueName} ${place} ${plain}`,
          `${venueName} ${withCount}`,
          clipped,
        ],
        TITLE_MAX
      );
  const year = todayPacific().slice(0, 4);
  const tail = `Browse ${year} dates, lineups, address, and tickets.`;
  const description = fitDescription((artists) => {
    const suffix = artists.length ? ` featuring ${joinList(artists)}` : "";
    return `See ${n365} upcoming concerts and events at ${venueName} in ${place}${suffix}. ${tail}`;
  }, topArtistNames);
  return seoMetadata(title, description, canonical, place);
};

/** Stable absolute metadata used when the events fetch fails. No robots tag. */
export const buildVenueUnavailableSeo = (
  place: string,
  canonical: string
): Metadata => {
  const title = clip(`Music Venues in ${place}`, TITLE_MAX);
  const description = clip(
    `Live music venues in ${place} with upcoming shows, schedules, addresses, and tickets.`,
    DESCRIPTION_MAX
  );
  return seoMetadata(title, description, canonical, place);
};
