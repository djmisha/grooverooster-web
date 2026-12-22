"use client";

import { useState } from "react";
import Link from "next/link";
import type { VenueUpcomingEvent } from "@/utils/venues";

const INITIAL_EVENTS = 15;

const formatRowDate = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

interface VenueEventsListProps {
  events: VenueUpcomingEvent[];
  n365: number;
}

/**
 * Compact upcoming-show rows. The first 15 render on the server; the rest
 * stay behind one button so long venue calendars stay scannable.
 */
const VenueEventsList = ({ events, n365 }: VenueEventsListProps) => {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? events : events.slice(0, INITIAL_EVENTS);
  const hiddenCount = events.length - INITIAL_EVENTS;

  return (
    <section
      aria-label="Upcoming events"
      className="border-t border-gray-200 dark:border-gray-700 px-4 py-6"
    >
      <h2 className="mb-3 text-lg font-normal text-pink">Upcoming events</h2>
      <ul className="flex flex-col gap-2">
        {visible.map((event) => (
          <li
            key={`${event.id}-${event.date}`}
            className="text-sm text-gray-700 dark:text-gray-300"
          >
            <span>{formatRowDate(event.date)}</span>
            {" · "}
            {event.href ? (
              <Link href={event.href} className="hover:underline">
                {event.title}
              </Link>
            ) : (
              event.title
            )}
            {event.label && event.label.trim().toLowerCase() !== "undefined" ? (
              <span className="text-gray-500 dark:text-gray-400">
                {" "}
                · {event.label}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {!showAll && hiddenCount > 0 ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 text-left text-sm text-pink hover:underline"
        >
          Show all {n365} upcoming events
        </button>
      ) : null}
    </section>
  );
};

export default VenueEventsList;
