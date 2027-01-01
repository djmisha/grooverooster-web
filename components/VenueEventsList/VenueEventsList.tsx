"use client";

import { useState } from "react";
import Link from "next/link";
import HidePastRows from "@/components/HidePastRows/HidePastRows";
import type { VenueUpcomingEvent } from "@/utils/venues";
import { INITIAL_EVENTS, DETAILS_EVENTS } from "@/utils/eventListSplit";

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

const EventRow = ({
  event,
  plain,
}: {
  event: VenueUpcomingEvent;
  plain?: boolean;
}) => (
  <li
    className="text-sm text-gray-700 dark:text-gray-300"
    data-event-date={event.date?.slice(0, 10)}
  >
    <span>{formatRowDate(event.date)}</span>
    {" · "}
    {event.href ? (
      plain ? (
        <a href={event.href} className="hover:underline">
          {event.title}
        </a>
      ) : (
        <Link href={event.href} className="hover:underline">
          {event.title}
        </Link>
      )
    ) : (
      event.title
    )}
    {event.label && event.label.trim().toLowerCase() !== "undefined" ? (
      <span className="text-gray-500 dark:text-gray-400"> · {event.label}</span>
    ) : null}
  </li>
);

/**
 * Compact upcoming-show rows. The first 15 render as links; rows 16–50 sit
 * in a closed native details so they stay in the server HTML; rows 51+ stay
 * behind one button.
 */
const VenueEventsList = ({ events }: VenueEventsListProps) => {
  const [showAll, setShowAll] = useState(false);
  const total = events.length;
  const first = events.slice(0, INITIAL_EVENTS);
  const middle = events.slice(INITIAL_EVENTS, DETAILS_EVENTS);
  const rest = showAll ? events.slice(DETAILS_EVENTS) : [];

  return (
    <HidePastRows>
      <section
        aria-label="Upcoming events"
        className="border-t border-gray-200 dark:border-gray-700 px-4 py-6"
      >
        <h2 className="mb-3 text-lg font-normal text-pink">Upcoming events</h2>
        <ul className="flex flex-col gap-2">
          {first.map((event) => (
            <EventRow key={event.id + "-" + event.date} event={event} />
          ))}
        </ul>
        {middle.length > 0 ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-pink hover:underline">
              Show {middle.length} more upcoming events
            </summary>
            <ul className="mt-2 flex flex-col gap-2">
              {middle.map((event) => (
                <EventRow
                  key={event.id + "-" + event.date}
                  event={event}
                  plain
                />
              ))}
            </ul>
          </details>
        ) : null}
        {rest.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-2">
            {rest.map((event) => (
              <EventRow key={event.id + "-" + event.date} event={event} />
            ))}
          </ul>
        ) : null}
        {!showAll && total > DETAILS_EVENTS ? (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="mt-3 text-left text-sm text-pink hover:underline"
          >
            Show all {total} upcoming events
          </button>
        ) : null}
      </section>
    </HidePastRows>
  );
};

export default VenueEventsList;
