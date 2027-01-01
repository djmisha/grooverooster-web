"use client";

import type { MouseEvent } from "react";
import type { BookSeatsFestivalSummary } from "@/utils/bookseatsFestivals.server";
import { buildBookSeatsGoHref } from "@/utils/affiliateGo";
import { trackAffiliateClick } from "@/utils/affiliateTracking";
import HidePastRows from "@/components/HidePastRows/HidePastRows";

// Same classes as components/CityIntro/CityIntro.tsx lines 10-13.
const CARD_CLASS =
  "rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-4";
const HEADING_CLASS =
  "mb-2 text-base font-semibold text-gray-800 dark:text-gray-100";

// Same format as CityIntro fmt (lines 20-25): "Mar 13, 2027".
const fmt = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const formatRange = (start: string, end: string) =>
  start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;

interface FestivalPackagesCardProps {
  city: string;
  festivals: BookSeatsFestivalSummary[];
}

export default function FestivalPackagesCard({
  city,
  festivals,
}: FestivalPackagesCardProps) {
  const report = (
    festival: BookSeatsFestivalSummary,
    index: number,
    href: string
  ) =>
    trackAffiliateClick(
      {
        event_id: festival.id,
        artist: festival.name,
        venue: "",
        city,
        genre: "",
        data_source: "bookseats",
        placement: "city_festival_card",
        list_position: index + 1,
        partner: "bookseats",
      },
      href
    );

  return (
    <section aria-label={`Festival packages in ${city}`} className="px-3 pb-4">
      <div className={CARD_CLASS}>
        <h2 className={HEADING_CLASS}>Festival packages</h2>
        <HidePastRows>
          <ul className="space-y-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            {festivals.map((festival, index) => {
              const href = buildBookSeatsGoHref(festival.id);
              return (
                <li
                  key={festival.id}
                  data-event-date={festival.endDate.slice(0, 10)}
                >
                  <span className="font-medium text-gray-800 dark:text-gray-100">
                    {festival.name}
                  </span>
                  , {formatRange(festival.startDate, festival.endDate)}
                  {" · "}
                  <a
                    href={href}
                    target="_blank"
                    rel="sponsored nofollow noopener noreferrer"
                    className="hover:underline"
                    onClickCapture={() => report(festival, index, href)}
                    onAuxClick={(clickEvent: MouseEvent<HTMLAnchorElement>) => {
                      if (clickEvent.button === 1)
                        report(festival, index, href);
                    }}
                  >
                    VIP and hotel packages on BookSeats
                  </a>
                </li>
              );
            })}
          </ul>
        </HidePastRows>
      </div>
    </section>
  );
}
