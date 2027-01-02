import { cache } from "react";
import { unstable_cache } from "next/cache";
import supabase from "@/features/Supabase";
import type { Event } from "@/types";
import type { DroppedEventIds } from "@/utils/sdhmEvents.server";
import { getEventCitySlug, getEventPath, todayPacific } from "@/utils/eventUrl";
import { getFirstArtistImageId } from "@/utils/artistImageLookup";
import { getArtistImageUrl, toArtistWebpUrl } from "@/utils/artistImageUrl";
import { buildBookSeatsGoHref, buildGoHref } from "@/utils/affiliateGo";
import {
  buildTicketTracking,
  type TicketTracking,
} from "@/utils/affiliateTracking";
import {
  curatedFestivalsForCity,
  festivalMatchesEvent,
  type BookSeatsFestival,
} from "@/utils/bookseatsFestivals.server";
import setDates from "@/utils/setDates";
import { artistPageResolves } from "@/utils/getTopArtists.server";
import { ToSlugArtist } from "@/utils/utilities";

export interface StoredHighlightFestival {
  event_id: number;
  source: string;
  name: string;
  start_date: string;
  end_date: string;
  venue: string;
  headliner: string;
  headliner_artist_id: number | null;
  image: string | null;
}

export interface StoredHighlightBigTour {
  rank: number;
  artist_id: number | null;
  name: string;
  event_id: number;
  date: string;
  venue: string;
}

export interface StoredHighlightTopArtist {
  name: string;
  artist_id: number | null;
  rank: number | null;
  city_count: number;
  date: string;
}

export interface StoredHighlightTrendingVenue {
  name: string;
  slug: string;
  show_count: number;
}

export interface CityHighlights {
  weekendCandidateEventIds: number[];
  eventCount30d: number;
  festivals: StoredHighlightFestival[];
  bigTours: StoredHighlightBigTour[];
  topArtistsComing: StoredHighlightTopArtist[];
  trendingVenues: StoredHighlightTrendingVenue[];
}

export interface CityTopArtistComing {
  name: string;
  artistId: number | null;
  date: string;
  dateLabel: string;
  href: string;
}

export interface CityTrendingVenue {
  name: string;
  slug: string;
  showCount: number;
  href: string;
}

export interface CityFestivalItem {
  key: string;
  name: string;
  startDate: string;
  endDate: string;
  dateLabel: string;
  venueName: string;
  imageUrl: string;
  /** /events/... when backed by an event; otherwise an artist page or /go/bs/{id}. */
  mainHref: string;
  mainIsExternal: boolean;
  /** True when no event page or safe fallback exists; render the card without a link. */
  mainUnlinked?: boolean;
  /** Optional Ticketmaster /go link when matched event is Ticketmaster-ticketed. */
  ticketHref: string | null;
  ticketTracking: TicketTracking | null;
  /** Subtle secondary BookSeats /go/bs/{id} link for curated entries that also have an internal event page. */
  bookseatsFestivalId: string | null;
  bookseatsHref: string | null;
}

export interface CityBigTourItem {
  key: string;
  rank: number;
  artistId: number | null;
  artistName: string;
  date: string;
  dateLabel: string;
  venueName: string;
  ticketHref: string | null;
  ticketTracking: TicketTracking | null;
}

export interface WeekendCandidateEvent {
  id: string;
  date: string;
  dateLabel: string;
  title: string;
  venueName: string;
  eventPath: string;
  imageUrl: string;
  ticketHref: string | null;
  tracking: TicketTracking | null;
}

interface CityHighlightsRow {
  weekend_candidate_event_ids: number[] | null;
  event_count_30d: number | null;
  festivals?: unknown;
  big_tours?: unknown;
  top_artists_coming?: unknown;
  trending_venues?: unknown;
}

const PHASE1_SELECT = "weekend_candidate_event_ids, event_count_30d";
const PHASE2_SELECT = `${PHASE1_SELECT}, festivals, big_tours`;
const PHASE3_SELECT = `${PHASE2_SELECT}, top_artists_coming, trending_venues`;

const isStoredFestival = (v: unknown): v is StoredHighlightFestival =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as StoredHighlightFestival).event_id === "number" &&
  typeof (v as StoredHighlightFestival).name === "string" &&
  typeof (v as StoredHighlightFestival).start_date === "string" &&
  typeof (v as StoredHighlightFestival).end_date === "string";

const isStoredBigTour = (v: unknown): v is StoredHighlightBigTour =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as StoredHighlightBigTour).rank === "number" &&
  typeof (v as StoredHighlightBigTour).name === "string" &&
  typeof (v as StoredHighlightBigTour).event_id === "number" &&
  typeof (v as StoredHighlightBigTour).date === "string";

const isStoredTopArtist = (v: unknown): v is StoredHighlightTopArtist =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as StoredHighlightTopArtist).name === "string" &&
  typeof (v as StoredHighlightTopArtist).date === "string";

const isStoredTrendingVenue = (v: unknown): v is StoredHighlightTrendingVenue =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as StoredHighlightTrendingVenue).name === "string" &&
  typeof (v as StoredHighlightTrendingVenue).slug === "string" &&
  typeof (v as StoredHighlightTrendingVenue).show_count === "number";

const isMissingColumnError = (message: string, columns: RegExp): boolean =>
  columns.test(message) &&
  /(does not exist|could not find|schema cache)/i.test(message);

const isMissingPhase3ColumnError = (message: string): boolean =>
  isMissingColumnError(message, /top_artists_coming|trending_venues/i);

const isMissingPhase2ColumnError = (message: string): boolean =>
  isMissingColumnError(message, /festivals|big_tours/i);

const mapCityHighlightsRow = (row: CityHighlightsRow): CityHighlights => {
  const ids = Array.isArray(row.weekend_candidate_event_ids)
    ? row.weekend_candidate_event_ids
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value))
    : [];
  const festivals = Array.isArray(row.festivals)
    ? row.festivals.filter(isStoredFestival)
    : [];
  const bigTours = Array.isArray(row.big_tours)
    ? row.big_tours.filter(isStoredBigTour)
    : [];
  const topArtistsComing = Array.isArray(row.top_artists_coming)
    ? row.top_artists_coming.filter(isStoredTopArtist)
    : [];
  const trendingVenues = Array.isArray(row.trending_venues)
    ? row.trending_venues.filter(isStoredTrendingVenue)
    : [];

  return {
    weekendCandidateEventIds: ids,
    eventCount30d: Number(row.event_count_30d ?? 0),
    festivals,
    bigTours,
    topArtistsComing,
    trendingVenues,
  };
};

const queryCityHighlights = async (
  locationId: number
): Promise<CityHighlights | null> => {
  if (!supabase) throw new Error("Supabase not configured");
  const client = supabase;

  const phase3 = await client
    .from("city_highlights")
    .select(PHASE3_SELECT)
    .eq("location_id", locationId)
    .maybeSingle();

  if (phase3.error && isMissingPhase3ColumnError(phase3.error.message)) {
    const phase2 = await client
      .from("city_highlights")
      .select(PHASE2_SELECT)
      .eq("location_id", locationId)
      .maybeSingle();
    if (phase2.error && isMissingPhase2ColumnError(phase2.error.message)) {
      const phase1 = await client
        .from("city_highlights")
        .select(PHASE1_SELECT)
        .eq("location_id", locationId)
        .maybeSingle();
      if (phase1.error) {
        throw new Error(
          `city_highlights query failed: ${phase1.error.message}`
        );
      }
      if (!phase1.data) return null;
      return mapCityHighlightsRow(phase1.data as CityHighlightsRow);
    }
    if (phase2.error) {
      throw new Error(`city_highlights query failed: ${phase2.error.message}`);
    }
    if (!phase2.data) return null;
    return mapCityHighlightsRow(phase2.data as CityHighlightsRow);
  }

  if (phase3.error && isMissingPhase2ColumnError(phase3.error.message)) {
    const phase1 = await client
      .from("city_highlights")
      .select(PHASE1_SELECT)
      .eq("location_id", locationId)
      .maybeSingle();
    if (phase1.error) {
      throw new Error(`city_highlights query failed: ${phase1.error.message}`);
    }
    if (!phase1.data) return null;
    return mapCityHighlightsRow(phase1.data as CityHighlightsRow);
  }

  if (phase3.error) {
    throw new Error(`city_highlights query failed: ${phase3.error.message}`);
  }
  if (!phase3.data) return null;

  return mapCityHighlightsRow(phase3.data as CityHighlightsRow);
};

const loadCityHighlights = cache(
  async (locationId: number): Promise<CityHighlights | null> =>
    unstable_cache(
      () => queryCityHighlights(locationId),
      ["city-highlights-v3", String(locationId)],
      { revalidate: 86400, tags: [`city-highlights-${locationId}`] }
    )()
);

/**
 * Fetch precomputed highlights for one city (24h cached, per-location tag).
 * Never throws: returns null on missing config, pre-migration table, or error
 * so city pages degrade gracefully.
 */
export async function getCityHighlights(
  locationId: number
): Promise<CityHighlights | null> {
  try {
    return await loadCityHighlights(locationId);
  } catch (err) {
    console.error("[getCityHighlights] failed:", err);
    return null;
  }
}

const resolveImageUrl = (event: Event): string => {
  if (event.image) return toArtistWebpUrl(event.image);
  const artistList = event.artistlist || event.artistList || [];
  const artistId = getFirstArtistImageId(artistList);
  return artistId ? getArtistImageUrl(artistId) : "";
};

const resolveTitle = (event: Event): string => {
  const artistList = (event.artistlist || event.artistList || [])
    .map((artist) => artist.name?.trim())
    .filter((name): name is string => Boolean(name));
  if (artistList.length > 0) {
    return artistList.slice(0, 2).join(", ");
  }
  return event.name?.trim() || "";
};

/**
 * Resolves ranked candidate IDs against the already-cached city payload.
 * Maps cross-source deduped IDs through droppedIds, skips missing/unlinked rows,
 * and deduplicates surviving IDs in rank order.
 */
export function resolveWeekendCandidates(
  candidateIds: number[],
  events: Event[],
  droppedIds: DroppedEventIds,
  citySlug: string
): WeekendCandidateEvent[] {
  if (candidateIds.length === 0 || events.length === 0) return [];

  const byId = new Map<string, Event>();
  for (const event of events) {
    if (event.id != null) byId.set(String(event.id), event);
  }

  const seen = new Set<string>();
  const resolved: WeekendCandidateEvent[] = [];

  for (const rawId of candidateIds) {
    const key = String(rawId);
    const survivorId = droppedIds[key] ?? key;
    if (seen.has(survivorId)) continue;

    const event = byId.get(survivorId);
    if (!event || !event.date) continue;

    const eventPath = getEventPath(event, citySlug);
    if (!eventPath) continue;

    const title = resolveTitle(event);
    if (!title) continue;

    seen.add(survivorId);
    const { dayOfWeek, dayMonth } = setDates(event.date);
    const source = event.source || event.eventSource;
    const rawTicketHref = event.ticketUrl || event.link;
    const hasTicket = source === "ticketmaster" && Boolean(rawTicketHref);
    const ticketHref = hasTicket
      ? buildGoHref(
          event.id,
          "city_weekend",
          getEventCitySlug(event) ?? citySlug
        )
      : null;

    resolved.push({
      id: survivorId,
      date: event.date.slice(0, 10),
      dateLabel: `${dayOfWeek}, ${dayMonth}`,
      title,
      venueName: event.venue?.name?.trim() ?? "",
      eventPath,
      imageUrl: resolveImageUrl(event),
      ticketHref,
      tracking: hasTicket
        ? buildTicketTracking(event, "city_weekend", resolved.length + 1)
        : null,
    });
  }

  return resolved;
}

const MAX_CITY_FESTIVALS = 10;
const MAX_CITY_BIG_TOURS = 10;

const fmtShortDate = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const fmtFestivalRange = (start: string, end: string): string =>
  start.slice(0, 10) === end.slice(0, 10)
    ? fmtShortDate(start)
    : `${fmtShortDate(start)} – ${fmtShortDate(end)}`;

const syntheticFestivalEvent = (
  f: StoredHighlightFestival,
  locationId: number
): Event =>
  ({
    id: f.event_id,
    location_id: locationId,
    name: f.name,
    date: f.start_date,
    source: f.source,
    venue: { name: f.venue || "" },
    artistlist: f.headliner ? [{ name: f.headliner }] : [],
  }) as unknown as Event;

/**
 * Merges DB highlight festivals (EDM Train, 180d) with curated BookSeats festivals
 * from data/bookseatsFestivals.json using the existing alias matcher (#225/#226).
 */
export function resolveCityFestivals(
  stored: StoredHighlightFestival[],
  citySlug: string,
  locationId: number,
  events: Event[],
  droppedIds: DroppedEventIds,
  today: string = todayPacific(),
  curatedOverride?: BookSeatsFestival[]
): CityFestivalItem[] {
  const byId = new Map<string, Event>(
    events.map((event) => [String(event.id), event])
  );
  const curated = curatedOverride ?? curatedFestivalsForCity(citySlug, today);
  const matchedCuratedIds = new Set<string>();
  const seenEventIds = new Set<string>();
  const merged: CityFestivalItem[] = [];

  for (const item of stored) {
    if (item.end_date < today) continue;
    const rawId = String(item.event_id);
    const resolvedId = droppedIds[rawId] ?? rawId;
    if (seenEventIds.has(resolvedId)) continue;
    seenEventIds.add(resolvedId);

    const liveEvent = byId.get(resolvedId);
    const matchTarget = liveEvent ?? syntheticFestivalEvent(item, locationId);

    const matchedCurated = curated.find(
      (c) =>
        !matchedCuratedIds.has(c.id) && festivalMatchesEvent(c, matchTarget)
    );
    if (matchedCurated) matchedCuratedIds.add(matchedCurated.id);

    const eventPath = getEventPath(matchTarget, citySlug);
    if (!eventPath) continue;

    const startDate = matchedCurated
      ? matchedCurated.startDate < item.start_date
        ? matchedCurated.startDate
        : item.start_date
      : item.start_date;
    const endDate = matchedCurated
      ? matchedCurated.endDate > item.end_date
        ? matchedCurated.endDate
        : item.end_date
      : item.end_date;

    const source = liveEvent?.source ?? liveEvent?.eventSource ?? item.source;
    const hasTicketmasterLink =
      source === "ticketmaster" &&
      Boolean(liveEvent?.ticketUrl || liveEvent?.link);
    const ticketHref =
      hasTicketmasterLink && liveEvent
        ? buildGoHref(liveEvent.id, "city_festivals", citySlug)
        : null;
    const ticketTracking =
      ticketHref && liveEvent
        ? buildTicketTracking(liveEvent, "city_festivals", merged.length + 1)
        : null;

    const rawImg =
      liveEvent?.image ||
      item.image ||
      (item.headliner_artist_id
        ? getArtistImageUrl(item.headliner_artist_id)
        : "");
    const imageUrl = rawImg ? toArtistWebpUrl(rawImg) : "";

    merged.push({
      key: `fest-${resolvedId}`,
      name: matchedCurated?.name ?? item.name,
      startDate,
      endDate,
      dateLabel: fmtFestivalRange(startDate, endDate),
      venueName: liveEvent?.venue?.name?.trim() || item.venue || "",
      imageUrl,
      ...(liveEvent
        ? { mainHref: eventPath, mainIsExternal: false }
        : matchedCurated
          ? {
              mainHref: buildBookSeatsGoHref(matchedCurated.id),
              mainIsExternal: true,
            }
          : item.headliner && artistPageResolves(item.headliner)
            ? {
                mainHref: `/artist/${ToSlugArtist(item.headliner)}`,
                mainIsExternal: false,
              }
            : { mainHref: "", mainIsExternal: false, mainUnlinked: true }),
      ticketHref,
      ticketTracking,
      bookseatsFestivalId: matchedCurated?.id ?? null,
      bookseatsHref: matchedCurated
        ? buildBookSeatsGoHref(matchedCurated.id)
        : null,
    });
  }

  for (const c of curated) {
    if (matchedCuratedIds.has(c.id)) continue;
    if (c.endDate < today) continue;
    // Also check live upcoming events in case an event matched outside festivalind
    const liveMatch = events.find((e) => festivalMatchesEvent(c, e));
    if (liveMatch) {
      const eventPath = getEventPath(liveMatch, citySlug);
      if (eventPath && !seenEventIds.has(String(liveMatch.id))) {
        seenEventIds.add(String(liveMatch.id));
        const source = liveMatch.source ?? liveMatch.eventSource ?? "";
        const hasTm =
          source === "ticketmaster" &&
          Boolean(liveMatch.ticketUrl || liveMatch.link);
        const ticketHref = hasTm
          ? buildGoHref(liveMatch.id, "city_festivals", citySlug)
          : null;
        merged.push({
          key: `fest-curated-${c.id}`,
          name: c.name,
          startDate: c.startDate,
          endDate: c.endDate,
          dateLabel: fmtFestivalRange(c.startDate, c.endDate),
          venueName: liveMatch.venue?.name?.trim() || "",
          imageUrl: liveMatch.image ? toArtistWebpUrl(liveMatch.image) : "",
          mainHref: eventPath,
          mainIsExternal: false,
          ticketHref,
          ticketTracking: ticketHref
            ? buildTicketTracking(
                liveMatch,
                "city_festivals",
                merged.length + 1
              )
            : null,
          bookseatsFestivalId: c.id,
          bookseatsHref: buildBookSeatsGoHref(c.id),
        });
        continue;
      }
    }

    const bsHref = buildBookSeatsGoHref(c.id);
    merged.push({
      key: `fest-bs-${c.id}`,
      name: c.name,
      startDate: c.startDate,
      endDate: c.endDate,
      dateLabel: fmtFestivalRange(c.startDate, c.endDate),
      venueName: "",
      imageUrl: "",
      mainHref: bsHref,
      mainIsExternal: true,
      ticketHref: null,
      ticketTracking: null,
      bookseatsFestivalId: c.id,
      bookseatsHref: bsHref,
    });
  }

  return merged
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.key.localeCompare(b.key)
    )
    .slice(0, MAX_CITY_FESTIVALS);
}

/**
 * Resolves stored Big Tours (topartists rank 1..100) for a city, preserving
 * topartists rank order and enriching with Ticketmaster /go links when the
 * event is present in the cached city payload.
 */
export function resolveCityBigTours(
  stored: StoredHighlightBigTour[],
  citySlug: string,
  events: Event[],
  droppedIds: DroppedEventIds,
  today: string = todayPacific()
): CityBigTourItem[] {
  const byId = new Map<string, Event>(
    events.map((event) => [String(event.id), event])
  );
  const sorted = [...stored]
    .filter((t) => t.date >= today)
    .sort((a, b) => a.rank - b.rank);

  const items: CityBigTourItem[] = [];
  for (const tour of sorted) {
    if (items.length >= MAX_CITY_BIG_TOURS) break;
    const rawId = String(tour.event_id);
    const resolvedId = droppedIds[rawId] ?? rawId;
    const liveEvent = byId.get(resolvedId);

    const source = liveEvent?.source ?? liveEvent?.eventSource ?? "";
    const hasTm =
      source === "ticketmaster" &&
      Boolean(liveEvent?.ticketUrl || liveEvent?.link);
    const ticketHref =
      hasTm && liveEvent
        ? buildGoHref(liveEvent.id, "city_big_tours", citySlug)
        : null;

    items.push({
      key: `tour-${tour.rank}-${resolvedId}`,
      rank: tour.rank,
      artistId: tour.artist_id,
      artistName: tour.name,
      date: tour.date.slice(0, 10),
      dateLabel: fmtShortDate(tour.date),
      venueName: liveEvent?.venue?.name?.trim() || tour.venue || "",
      ticketHref,
      ticketTracking:
        ticketHref && liveEvent
          ? buildTicketTracking(liveEvent, "city_big_tours", items.length + 1)
          : null,
    });
  }

  return items;
}

const MAX_CITY_TOP_ARTISTS_COMING = 10;
const MAX_CITY_TRENDING_VENUES = 6;

/**
 * Resolves stored Top Artists Coming rows: keep stored order, skip artists
 * whose /artist page does not resolve, drop past next dates, and cap at 10.
 */
export function resolveCityTopArtistsComing(
  stored: StoredHighlightTopArtist[] | null | undefined,
  today: string = todayPacific()
): CityTopArtistComing[] {
  if (!Array.isArray(stored) || stored.length === 0) return [];

  const items: CityTopArtistComing[] = [];
  for (const artist of stored) {
    if (items.length >= MAX_CITY_TOP_ARTISTS_COMING) break;
    const name = artist?.name?.trim();
    const date = artist?.date?.slice(0, 10);
    if (!name || !date) continue;
    if (!artistPageResolves(name)) continue;
    if (date < today) continue;

    items.push({
      name,
      artistId: typeof artist.artist_id === "number" ? artist.artist_id : null,
      date,
      dateLabel: fmtShortDate(date),
      href: `/artist/${ToSlugArtist(name)}`,
    });
  }

  return items;
}

/**
 * Resolves stored Trending Venues: keep stored order, drop empty slugs and
 * slugs equal to the city slug, and cap at 6.
 */
export function resolveCityTrendingVenues(
  stored: StoredHighlightTrendingVenue[] | null | undefined,
  citySlug: string
): CityTrendingVenue[] {
  if (!Array.isArray(stored) || stored.length === 0) return [];

  const items: CityTrendingVenue[] = [];
  for (const venue of stored) {
    if (items.length >= MAX_CITY_TRENDING_VENUES) break;
    const slug = venue?.slug?.trim() ?? "";
    const name = venue?.name?.trim() ?? "";
    if (!slug || slug === citySlug || !name) continue;

    items.push({
      name,
      slug,
      showCount: Number(venue.show_count) || 0,
      href: `/events/${citySlug}/venues/${slug}`,
    });
  }

  return items;
}
