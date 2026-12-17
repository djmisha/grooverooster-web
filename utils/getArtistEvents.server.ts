import { cache } from "react";
import { unstable_cache } from "next/cache";
import { parseData } from "./getEvents";
import { getSDHMEventsCached } from "./getEvents.server";
import { getEventCitySlug } from "./eventUrl";
import { getLocationData } from "./getLocations";
import { Event } from "@/types";
import {
  calculateVenueSimilarity,
  cityWordsOf,
  dropEdmTrainDuplicatesOfTicketmaster,
  hasShowSignal,
  isEdmTrain,
  normalizeVenue,
} from "./crossSourceDedupe";

/**
 * Upcoming events for one artist (EDM Train artist id) from events-api / our DB.
 * Cached 6 h like city events (utils/getEvents.server.ts). Throws inside the cache
 * so failures are never cached; callers get [] and the page renders bio-only.
 */
const loadArtistEvents = cache(
  unstable_cache(
    async (id: string | number): Promise<Event[]> => {
      const res = await fetch(`${process.env.API_URL_SDHM}/artist/${id}`, {
        headers: { "x-api-key": process.env.API_KEY_SDHM ?? "" },
      });
      if (!res.ok) throw new Error(`events-api artist ${id}: ${res.status}`);
      const json: { data?: Event[] } = await res.json();
      return parseData(json.data ?? []);
    },
    ["artist-events"],
    { revalidate: 21600 }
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

const sameExactVenueName = (a: Event, b: Event): boolean => {
  const left = a.venue?.name;
  const right = b.venue?.name;
  return Boolean(left && right && left.toLowerCase() === right.toLowerCase());
};

/** Same show on the same date: venue match, plus a show signal or an exact EDM Train venue. */
const representsSameShow = (artistEvent: Event, cityRow: Event): boolean => {
  if (artistEvent.date !== cityRow.date) return false;
  if (!isSameVenue(artistEvent, cityRow)) return false;
  if (hasShowSignal(artistEvent, cityRow)) return true;
  return (
    isEdmTrain(artistEvent) &&
    isEdmTrain(cityRow) &&
    sameExactVenueName(artistEvent, cityRow)
  );
};

/**
 * Align artist-page events with the city list those event URLs are checked
 * against. A null list means that city failed to load or has no location id:
 * its events stay as they are. edmtrain.com links are never rewritten.
 */
export const reconcileArtistEventsWithCityLists = (
  events: Event[],
  cityLists: ReadonlyMap<string, Event[] | null>
): Event[] => {
  const reconciled: Event[] = [];

  for (const event of events) {
    const slug = getEventCitySlug(event);
    if (!slug || !cityLists.has(slug)) {
      reconciled.push(event);
      continue;
    }

    const cityList = cityLists.get(slug);
    if (cityList == null) {
      reconciled.push(event);
      continue;
    }

    if (cityList.some((row) => String(row.id) === String(event.id))) {
      reconciled.push(event);
      continue;
    }

    const replacement = cityList.find((row) => representsSameShow(event, row));
    if (replacement) reconciled.push(replacement);
  }

  const seen = new Set<string>();
  const unique: Event[] = [];
  for (const event of reconciled) {
    const key = String(event.id);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(event);
  }
  return unique;
};

const loadCityLists = async (
  events: Event[]
): Promise<Map<string, Event[] | null>> => {
  const slugs = [
    ...new Set(
      events
        .map((event) => getEventCitySlug(event))
        .filter((slug): slug is string => Boolean(slug))
    ),
  ];

  const entries = await Promise.all(
    slugs.map(async (slug) => {
      const location = getLocationData(slug);
      if (!location?.city || location.id == null) {
        return [slug, null] as const;
      }
      try {
        const list = await getSDHMEventsCached(
          Number(location.id),
          location.city
        );
        return [slug, list] as const;
      } catch (error) {
        console.error(`Error loading city events for ${slug}:`, error);
        return [slug, null] as const;
      }
    })
  );

  return new Map(entries);
};

export const getArtistEvents = async (
  id: string | number
): Promise<Event[]> => {
  let events: Event[];
  try {
    events = await loadArtistEvents(id);
  } catch (error) {
    console.error("Error fetching artist events:", error);
    return [];
  }

  let deduped = events;
  try {
    deduped = dedupeArtistEvents(events);
  } catch (error) {
    console.error("Error deduping artist events:", error);
    deduped = events;
  }

  try {
    return reconcileArtistEventsWithCityLists(
      deduped,
      await loadCityLists(deduped)
    );
  } catch (error) {
    console.error("Error reconciling artist events with city lists:", error);
    return deduped;
  }
};
