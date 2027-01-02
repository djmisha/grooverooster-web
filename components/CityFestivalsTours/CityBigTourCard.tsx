"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import ArtistCardPhoto from "@/components/TopTouringArtists/ArtistCardPhoto";
import { ToSlugArtist } from "@/utils/utilities";
import { TICKET_REL } from "@/utils/affiliateGo";
import { trackTicketClick } from "@/utils/affiliateTracking";
import type { CityBigTourItem } from "@/utils/getCityHighlights.server";

interface CityBigTourCardProps {
  tour: CityBigTourItem;
}

export default function CityBigTourCard({ tour }: CityBigTourCardProps) {
  const reportTicket = () => {
    if (tour.ticketTracking && tour.ticketHref) {
      trackTicketClick(tour.ticketTracking, tour.ticketHref);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm transition-transform duration-150 md:hover:-translate-y-0.5 md:hover:shadow-md">
      <Link
        href={`/artist/${ToSlugArtist(tour.artistName)}`}
        className="group flex flex-col flex-1 no-underline"
      >
        <ArtistCardPhoto artistId={tour.artistId} name={tour.artistName} />
        <div className="flex flex-col flex-1 p-2.5 gap-1">
          <span className="text-sm font-semibold text-pink dark:text-pink-400 line-clamp-2 group-hover:underline">
            {tour.artistName}
          </span>
          <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
            {tour.dateLabel}
          </span>
          {tour.venueName && (
            <span className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1">
              {tour.venueName}
            </span>
          )}
        </div>
      </Link>
      {tour.ticketHref && (
        <div className="px-2.5 pb-2.5 pt-0">
          {/* eslint-disable-next-line react/jsx-no-target-blank */}
          <a
            href={tour.ticketHref}
            target="_blank"
            rel={TICKET_REL}
            className="text-xs font-semibold text-blue dark:text-blue-300 hover:underline"
            onClickCapture={reportTicket}
            onAuxClick={(e: MouseEvent<HTMLAnchorElement>) => {
              if (e.button === 1) reportTicket();
            }}
          >
            Tickets
          </a>
        </div>
      )}
    </div>
  );
}
