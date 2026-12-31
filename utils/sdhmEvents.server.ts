import setDates from "@/utils/setDates";
import { Event } from "@/types";
import {
  calculateVenueSimilarity,
  cityWordsOf,
  dropEdmTrainDuplicatesOfTicketmaster,
  normalizeVenue,
} from "@/utils/crossSourceDedupe";

interface SDHMEvent {
  id?: string | number;
  date: string;
  name?: string;
  venue?: { name?: string; city?: string; state?: string };
  artistlist?: Array<{ name: string; id?: string | number }>;
  source?: string;
  eventSource?: string;
  formattedDate?: string | null;
  isVisible?: boolean;
}

// Existing venue test, plus the empty-cleaned-name guard:
// if either cleaned venue name is empty, only an exact name match counts.
const isSameVenue = (e: SDHMEvent, event: SDHMEvent, city: string): boolean => {
  if (!e.venue?.name || !event.venue?.name) return false;
  if (e.venue.name.toLowerCase() === event.venue.name.toLowerCase())
    return true;
  if (
    !normalizeVenue(e.venue.name, city) ||
    !normalizeVenue(event.venue.name, city)
  ) {
    return false;
  }
  return calculateVenueSimilarity(e.venue.name, event.venue.name, city) >= 0.8;
};

/**
 * Remove duplicate events based on date and venue similarity, then drop EDM Train
 * rows that duplicate any Ticketmaster row on the same exact date.
 * @param {Array} events - Array of events
 * @param {string} city - City name for venue normalization
 * @returns {Array} - Array with duplicates removed
 */
const removeDuplicateEvents = (events: SDHMEvent[], city = ""): SDHMEvent[] => {
  // Pass 1: unchanged logic (same-source dedupe and first-match Ticketmaster replacement),
  // except for the empty-venue guard inside isSameVenue.
  const acc = events.reduce((accepted: SDHMEvent[], event: SDHMEvent) => {
    const duplicateIndex = accepted.findIndex(
      (e: SDHMEvent) => e.date === event.date && isSameVenue(e, event, city)
    );
    if (duplicateIndex !== -1) {
      const eventSource = event.source || event.eventSource;
      if (eventSource === "ticketmaster") {
        accepted[duplicateIndex] = event;
      }
    } else {
      accepted.push(event);
    }
    return accepted;
  }, []);

  // Pass 2: cross-source only. Remove EDM Train rows that duplicate any Ticketmaster row.
  const cityWords = cityWordsOf(city);
  return dropEdmTrainDuplicatesOfTicketmaster(acc, events, cityWords, (a, b) =>
    isSameVenue(a as SDHMEvent, b as SDHMEvent, city)
  );
};

/**
 * Sort events by date (earliest first)
 * @param {Array} events - Array of events
 * @returns {Array} - Array sorted by date
 */
const sortEventsByDate = (events: SDHMEvent[]): SDHMEvent[] => {
  return events.sort((a: SDHMEvent, b: SDHMEvent) => {
    // Handle cases where date might be null or undefined
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1; // Put events without dates at the end
    if (!b.date) return -1; // Put events without dates at the end

    // Convert dates to Date objects for comparison
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);

    // Sort in ascending order (earliest first)
    return dateA.getTime() - dateB.getTime();
  });
};

/**
 * Format TicketMaster events with event name as artist if no artists found
 * @param {Array} events - Array of events
 * @returns {Array} - Formatted events array
 */
const formatTicketMasterEventName = (events: SDHMEvent[]): SDHMEvent[] => {
  return events.map((event: SDHMEvent) => {
    if (
      event.source === "ticketmaster" &&
      event.artistlist &&
      event.artistlist.length === 0 &&
      event.name
    ) {
      return {
        ...event,
        artistlist: [{ name: event.name }],
        name: "",
      };
    }

    return event;
  });
};

// Function to handle EDM Train events with no artists
const formatEDMTrainEvents = (events: SDHMEvent[]): SDHMEvent[] => {
  return events.map((event: SDHMEvent) => {
    if (
      event.source === "edmtrain" &&
      event.name &&
      event.artistlist &&
      event.artistlist.length === 0
    ) {
      // Puts the event name as the artist if no match found
      return {
        ...event,
        artistlist: [{ name: event.name }],
        name: "",
      };
    }
    return event;
  });
};

/**
 * Convert a date to YYYY-MM-DD string format, handling timezone issues
 * @param {Date|string} date - Date object or date string
 * @returns {string} - Date in YYYY-MM-DD format
 */
const toDateString = (date: Date | string): string => {
  if (typeof date === "string") {
    return date.split("T")[0]; // Extract date part from ISO string
  }

  // For Date objects, use local date to avoid timezone issues
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

/**
 * Filter out events that are definitively old (more than 1 day in the past)
 * Conservative filter to reduce payload size while letting client handle "today"
 * in the user's local timezone
 * @param {Array} events - Array of events
 * @returns {Array} - Array with very old events removed
 */
const filterPastEvents = (events: SDHMEvent[]): SDHMEvent[] => {
  // Get yesterday's date in UTC (conservative approach)
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayString = toDateString(yesterday);

  return events.filter((event) => {
    if (!event.date) return false;
    // Keep events from yesterday onwards (client will filter "today" properly)
    return toDateString(event.date) >= yesterdayString;
  });
};

/**
 * Add formatted date and visibility flag to events
 * @param {Array} events - Array of events
 * @returns {Array} - Array with formattedDate and isVisible fields added
 */
const addFormattedFields = (events: SDHMEvent[]): SDHMEvent[] => {
  return events.map(
    (event: SDHMEvent): SDHMEvent => ({
      ...event,
      isVisible: true,
      formattedDate: event.date ? setDates(event.date).dayMonthYear : null,
    })
  );
};

/**
 * Process SDHM events through the complete pipeline
 * @param {Array} rawEvents - Raw events data from SDHM API
 * @param {string} city - City name for venue normalization
 * @returns {Array} - Processed and filtered events array
 */
export const processSDHMEvents = (
  rawEvents: SDHMEvent[],
  city = ""
): SDHMEvent[] => {
  if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
    return [];
  }

  try {
    // Step 1: Sort events by date
    const sorted = sortEventsByDate(rawEvents);

    // Step 2: Remove duplicate events
    const deduped = removeDuplicateEvents(sorted, city);

    // Step 3: Format with local artists data and add IDs
    const withArtistsEvents = formatTicketMasterEventName(deduped);

    // Step 4: Format EDM Train events
    const withEDMTrainEvents = formatEDMTrainEvents(withArtistsEvents);

    // Step 5: Filter out past events
    const filteredEvents = filterPastEvents(withEDMTrainEvents);

    // Step 6: Add formatted date and visibility flag
    const finalEvents = addFormattedFields(filteredEvents);

    return finalEvents;
  } catch (error) {
    console.error("Error processing SDHM events:", error);
    throw error;
  }
};

/**
 * Fetch and process city events directly from events-api.
 * Throws on failure so callers (and the Next data cache) never cache errors.
 */
export async function fetchCityEventsRaw(
  locationId: number,
  city: string
): Promise<Event[]> {
  const res = await fetch(
    `${process.env.API_URL_SDHM}/${locationId}/${encodeURIComponent(city.toLowerCase())}`,
    {
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.API_KEY_SDHM ?? "",
      },
    }
  );
  if (!res.ok)
    throw new Error(`events-api ${locationId}/${city}: ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json.data)) throw new Error("events-api: malformed data");
  return json.data as Event[];
}

export async function fetchCityEvents(
  locationId: number,
  city: string
): Promise<Event[]> {
  return processSDHMEvents(
    await fetchCityEventsRaw(locationId, city),
    city
  ) as Event[];
}
