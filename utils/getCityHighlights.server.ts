import { cache } from "react";
import { unstable_cache } from "next/cache";
import supabase from "@/features/Supabase";
import type { Event } from "@/types";
import type { DroppedEventIds } from "@/utils/sdhmEvents.server";
import { getEventCitySlug, getEventPath } from "@/utils/eventUrl";
import { getFirstArtistImageId } from "@/utils/artistImageLookup";
import { getArtistImageUrl, toArtistWebpUrl } from "@/utils/artistImageUrl";
import { buildGoHref } from "@/utils/affiliateGo";
import {
  buildTicketTracking,
  type TicketTracking,
} from "@/utils/affiliateTracking";
import setDates from "@/utils/setDates";

export interface CityHighlights {
  weekendCandidateEventIds: number[];
  eventCount30d: number;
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
}

const queryCityHighlights = async (
  locationId: number
): Promise<CityHighlights | null> => {
  if (!supabase) throw new Error("Supabase not configured");

  const { data, error } = await supabase
    .from("city_highlights")
    .select("weekend_candidate_event_ids, event_count_30d")
    .eq("location_id", locationId)
    .maybeSingle();

  if (error) {
    throw new Error(`city_highlights query failed: ${error.message}`);
  }
  if (!data) return null;

  const row = data as CityHighlightsRow;
  const ids = Array.isArray(row.weekend_candidate_event_ids)
    ? row.weekend_candidate_event_ids
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value))
    : [];

  return {
    weekendCandidateEventIds: ids,
    eventCount30d: Number(row.event_count_30d ?? 0),
  };
};

const loadCityHighlights = cache(
  async (locationId: number): Promise<CityHighlights | null> =>
    unstable_cache(
      () => queryCityHighlights(locationId),
      ["city-highlights-v1", String(locationId)],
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
