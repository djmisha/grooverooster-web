import { cache } from "react";
import { unstable_cache } from "next/cache";
import { parseData } from "./getEvents";
import { Event } from "@/types";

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

export const getArtistEvents = async (
  id: string | number
): Promise<Event[]> => {
  try {
    return await loadArtistEvents(id);
  } catch (error) {
    console.error("Error fetching artist events:", error);
    return [];
  }
};
