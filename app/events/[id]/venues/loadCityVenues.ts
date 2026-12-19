import {
  getLocationData,
  getStateInfo,
  isStateLandingPage,
} from "@/utils/getLocations";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import { groupCityVenues, type CityVenueSummary } from "@/utils/venues";

export type CityVenueLoad =
  | { status: "missing" }
  | { status: "redirect"; href: string }
  | { status: "unavailable"; place: string; slug: string }
  | {
      status: "ready";
      place: string;
      slug: string;
      venues: CityVenueSummary[];
    };

/**
 * Loads canonical venues for a city from the existing 24h events cache.
 * State hubs that list cities redirect. A failed fetch is not a redirect.
 */
export const loadCityVenues = async (id: string): Promise<CityVenueLoad> => {
  if (isStateLandingPage(id) && getStateInfo(id)?.hasCities) {
    return { status: "redirect", href: `/events/${id}` };
  }

  const location = getLocationData(id);
  if (!location?.id) return { status: "missing" };

  const place = location.city || location.state;
  try {
    const locationId =
      typeof location.id === "string" ? parseInt(location.id, 10) : location.id;
    const events = await getSDHMEventsCached(
      locationId,
      location.city || location.state || ""
    );
    return {
      status: "ready",
      place,
      slug: location.slug,
      venues: groupCityVenues(events, location.slug),
    };
  } catch (error) {
    console.error("Error fetching venues:", error);
    return { status: "unavailable", place, slug: location.slug };
  }
};
