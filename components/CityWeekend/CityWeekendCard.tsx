"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import Icon from "@/components/Icon/Icon";
import { TICKET_REL } from "@/utils/affiliateGo";
import { trackTicketClick } from "@/utils/affiliateTracking";
import type { WeekendCandidateEvent } from "@/utils/getCityHighlights.server";

interface CityWeekendCardProps {
  event: WeekendCandidateEvent;
}

export default function CityWeekendCard({ event }: CityWeekendCardProps) {
  const [broken, setBroken] = useState(false);

  const reportTicketClick = () => {
    if (event.tracking && event.ticketHref) {
      trackTicketClick(event.tracking, event.ticketHref);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm transition-transform duration-150 md:hover:-translate-y-0.5 md:hover:shadow-md">
      <Link
        href={event.eventPath}
        className="group flex flex-col flex-1 no-underline"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <div
            className="relative flex items-center justify-center w-16 h-10"
            aria-hidden="true"
          >
            <Icon
              lib="fa"
              name="fa-ticket-alt"
              className="text-gray-300 dark:text-gray-600 w-full h-full"
            />
            <Icon
              lib="fa"
              name="hi-musical-note"
              className="absolute w-3.5 h-3.5 text-gray-100 dark:text-gray-700"
            />
          </div>
          {event.imageUrl && !broken && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={event.imageUrl}
              alt={event.title}
              loading="lazy"
              decoding="async"
              onError={() => setBroken(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>
        <div className="flex flex-col flex-1 p-2.5 gap-1">
          <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
            {event.dateLabel}
          </span>
          <span className="text-sm font-semibold text-pink dark:text-pink-400 line-clamp-2 group-hover:underline">
            {event.title}
          </span>
          {event.venueName && (
            <span className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1">
              {event.venueName}
            </span>
          )}
        </div>
      </Link>
      {event.ticketHref && (
        <div className="px-2.5 pb-2.5 pt-0.5">
          {/* eslint-disable-next-line react/jsx-no-target-blank */}
          <a
            href={event.ticketHref}
            target="_blank"
            rel={TICKET_REL}
            aria-label={`Tickets for ${event.title} on ${event.dateLabel} (opens in new tab)`}
            onClickCapture={reportTicketClick}
            onAuxClick={(clickEvent: MouseEvent<HTMLAnchorElement>) => {
              if (clickEvent.button === 1) reportTicketClick();
            }}
            className="inline-flex items-center justify-center rounded-md bg-pink px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 no-underline"
          >
            Tickets
          </a>
        </div>
      )}
    </div>
  );
}
