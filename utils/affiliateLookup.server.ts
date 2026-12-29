import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Event } from "@/types";
import { fetchCityEvents } from "@/utils/sdhmEvents.server";
import { getLocationData } from "@/utils/getLocations";
import { getEventCitySlug } from "@/utils/eventUrl";
import {
  FOOTER_IMPACT_URL,
  GO_SITE_ID,
  isAllowedRedirectTarget,
  isCitySlug,
  isEventGoId,
} from "@/utils/affiliateGo";

interface AffiliateTarget {
  link: string;
  citySlug: string | null;
}

const memoryIndex = new Map<string, AffiliateTarget>();

/** Remembers raw ticket URLs after a city or artist fetch. Server-only. */
export const rememberAffiliateTargets = (events: Event[]): void => {
  events.forEach((event) => {
    const link = event.ticketUrl || event.link;
    if (!link) return;
    memoryIndex.set(String(event.id), {
      link,
      citySlug: getEventCitySlug(event),
    });
  });
};

const getRawCityEventsCached = cache(
  unstable_cache(
    async (locationId: number, city: string) => {
      const events = await fetchCityEvents(locationId, city);
      rememberAffiliateTargets(events);
      return events;
    },
    ["sdhm-events-raw"],
    { revalidate: 86400 }
  )
);

const findEventLink = (events: Event[], eventId: string): string | null => {
  const event = events.find((row) => String(row.id) === eventId);
  const link = event?.ticketUrl || event?.link;
  return link ?? null;
};

/**
 * Resolves the outbound ticket URL for a /go id.
 * Uses one city fetch when a city slug is known. Never fans out across cities.
 */
export const resolveAffiliateTarget = async (
  eventId: string,
  citySlug: string | null
): Promise<string | null> => {
  if (eventId === GO_SITE_ID) return FOOTER_IMPACT_URL;
  if (!isEventGoId(eventId)) return null;

  const remembered = memoryIndex.get(eventId);
  if (remembered?.link && isAllowedRedirectTarget(remembered.link)) {
    if (!citySlug || remembered.citySlug === citySlug) {
      return remembered.link;
    }
  }

  const slug =
    citySlug && isCitySlug(citySlug) ? citySlug : remembered?.citySlug;
  if (!slug) return null;

  const location = getLocationData(slug);
  if (!location?.id) return null;

  const locationId =
    typeof location.id === "string" ? parseInt(location.id, 10) : location.id;
  const cityName = location.city || location.state;
  if (!cityName) return null;

  try {
    const events = await getRawCityEventsCached(locationId, cityName);
    const link = findEventLink(events, eventId);
    if (!link || !isAllowedRedirectTarget(link)) return null;
    return link;
  } catch (error) {
    console.error("Affiliate lookup failed:", error);
    return null;
  }
};
