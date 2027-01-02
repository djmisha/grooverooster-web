"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import Icon from "@/components/Icon/Icon";
import { TICKET_REL } from "@/utils/affiliateGo";
import {
  trackAffiliateClick,
  trackTicketClick,
} from "@/utils/affiliateTracking";
import type { CityFestivalItem } from "@/utils/getCityHighlights.server";

interface CityFestivalCardProps {
  festival: CityFestivalItem;
  city: string;
  index: number;
}

export default function CityFestivalCard({
  festival,
  city,
  index,
}: CityFestivalCardProps) {
  const [broken, setBroken] = useState(false);

  const reportBookSeats = (href: string) => {
    if (!festival.bookseatsFestivalId) return;
    trackAffiliateClick(
      {
        event_id: festival.bookseatsFestivalId,
        artist: festival.name,
        venue: festival.venueName,
        city,
        genre: "",
        data_source: "bookseats",
        placement: "city_festivals_bookseats",
        list_position: index + 1,
        partner: "bookseats",
      },
      href
    );
  };

  const reportTicket = () => {
    if (festival.ticketTracking && festival.ticketHref) {
      trackTicketClick(festival.ticketTracking, festival.ticketHref);
    }
  };

  const body = (
    <>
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
        {festival.imageUrl && !broken && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={festival.imageUrl}
            alt={festival.name}
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>
      <div className="flex flex-col flex-1 p-2.5 gap-1">
        <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
          {festival.dateLabel}
        </span>
        <span className="text-sm font-semibold text-pink dark:text-pink-400 line-clamp-2 group-hover:underline">
          {festival.name}
        </span>
        {festival.venueName && (
          <span className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1">
            {festival.venueName}
          </span>
        )}
      </div>
    </>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm transition-transform duration-150 md:hover:-translate-y-0.5 md:hover:shadow-md">
      {festival.mainUnlinked ? (
        <div className="flex flex-col flex-1">{body}</div>
      ) : festival.mainIsExternal ? (
        <a
          href={festival.mainHref}
          target="_blank"
          rel="sponsored nofollow noopener noreferrer"
          className="group flex flex-col flex-1 no-underline"
          onClickCapture={() => reportBookSeats(festival.mainHref)}
          onAuxClick={(e: MouseEvent<HTMLAnchorElement>) => {
            if (e.button === 1) reportBookSeats(festival.mainHref);
          }}
        >
          {body}
        </a>
      ) : (
        <Link
          href={festival.mainHref}
          className="group flex flex-col flex-1 no-underline"
        >
          {body}
        </Link>
      )}
      {(festival.ticketHref ||
        (festival.bookseatsHref && !festival.mainIsExternal)) && (
        <div className="px-2.5 pb-2.5 pt-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {festival.ticketHref && (
            // eslint-disable-next-line react/jsx-no-target-blank
            <a
              href={festival.ticketHref}
              target="_blank"
              rel={TICKET_REL}
              className="font-semibold text-blue dark:text-blue-300 hover:underline"
              onClickCapture={reportTicket}
              onAuxClick={(e: MouseEvent<HTMLAnchorElement>) => {
                if (e.button === 1) reportTicket();
              }}
            >
              Tickets
            </a>
          )}
          {festival.bookseatsHref && !festival.mainIsExternal && (
            <a
              href={festival.bookseatsHref}
              target="_blank"
              rel="sponsored nofollow noopener noreferrer"
              className="text-gray-600 dark:text-gray-300 hover:underline"
              onClickCapture={() =>
                reportBookSeats(festival.bookseatsHref as string)
              }
              onAuxClick={(e: MouseEvent<HTMLAnchorElement>) => {
                if (e.button === 1)
                  reportBookSeats(festival.bookseatsHref as string);
              }}
            >
              VIP and hotel packages
            </a>
          )}
        </div>
      )}
      {festival.mainIsExternal && (
        <div className="px-2.5 pb-2.5 pt-0 text-xs text-gray-600 dark:text-gray-300">
          VIP and hotel packages
        </div>
      )}
    </div>
  );
}
