"use server";

import { Event } from "@/types";
import { getLocationData } from "@/utils/getLocations";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";

/** Full upcoming list for a city, loaded lazily by the client for search, filters, dates and modals. */
export async function loadLocationEvents(slug: string): Promise<Event[]> {
  const location = getLocationData(slug);
  if (!location?.id || !location.city) return [];
  const id =
    typeof location.id === "string" ? parseInt(location.id, 10) : location.id;
  return filterPastEventsClientSide(
    await getSDHMEventsCached(id, location.city)
  );
}
