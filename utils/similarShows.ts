import dayjs from "dayjs";
import { Event } from "@/types";

const LIMIT = 6;
const DAY = "YYYY-MM-DD";

const dayOf = (e: Event) => e.date.slice(0, 10);

/** Similar-shows list only: blank, "Undefined" and "Other" count as missing. */
const usableGenre = (event: Event): string | undefined => {
  const name = event.primary_genre?.name?.trim();
  if (!name) return undefined;
  const lower = name.toLowerCase();
  return lower === "undefined" || lower === "other" ? undefined : name;
};

const byDateThenId = (a: Event, b: Event) =>
  dayOf(a).localeCompare(dayOf(b)) || Number(a.id) - Number(b.id);

/**
 * Up to 6 shows for the "Similar shows" list on a standalone event page.
 * Upcoming/today event: event date -3 .. +3 days, never before today.
 * Past event: today .. today + 7.
 * Genre must match when the event has a usable primary_genre.
 * Missing, blank, "Undefined" and "Other" genres count as missing.
 * Picks the closest dates (ties: earlier date, then lower id), then sorts by date.
 */
export const pickSimilarShows = ({
  event,
  events,
  atVenue,
  today,
}: {
  event: Event;
  events: Event[];
  atVenue: Event[];
  today: string;
}): { title: string; events: Event[] } => {
  const eventDay = dayOf(event);
  const isPast = eventDay < today;
  const start = isPast
    ? today
    : [today, dayjs(eventDay).subtract(3, "day").format(DAY)].sort().pop()!;
  const end = isPast
    ? dayjs(today).add(7, "day").format(DAY)
    : dayjs(eventDay).add(3, "day").format(DAY);
  const genre = usableGenre(event);
  const excluded = new Set(atVenue);

  const candidates = events.filter((e) => {
    const day = dayOf(e);
    return (
      String(e.id) !== String(event.id) &&
      !excluded.has(e) &&
      day >= start &&
      day <= end &&
      (!genre || e.primary_genre?.name?.trim() === genre)
    );
  });

  const distance = (e: Event) =>
    Math.abs(dayjs(dayOf(e)).diff(dayjs(eventDay), "day"));
  const picked = [...candidates]
    .sort((a, b) => distance(a) - distance(b) || byDateThenId(a, b))
    .slice(0, LIMIT)
    .sort(byDateThenId);

  const kind = genre ? "Similar shows" : "More shows";
  const when = isPast
    ? "this week"
    : `around ${dayjs(eventDay).format("MMM D")}`;
  return { title: `${kind} ${when}`, events: picked };
};
