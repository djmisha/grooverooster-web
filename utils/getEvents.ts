import setDates from "./setDates";
import { Event } from "@/types";

/**
 * Parse and format events data for display
 * Used by getArtists.ts which parses EDMTrain API responses
 * Adds isVisible flag and formattedDate field to each event
 */
export const parseData = (data: any[]): Event[] => {
  if (!Array.isArray(data)) return [];

  return data.map((item) => {
    // sets all to be visible
    item.isVisible = true;
    // add a formatted date for Search
    item.formattedDate = setDates(item.date).dayMonthYear;

    return item;
  });
};
