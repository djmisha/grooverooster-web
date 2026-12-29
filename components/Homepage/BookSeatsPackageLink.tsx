"use client";

import type { MouseEvent } from "react";
import { buildBookSeatsGoHref } from "@/utils/affiliateGo";
import { trackAffiliateClick } from "@/utils/affiliateTracking";

interface Props {
  festivalId: string;
  festivalName: string;
  citySlug: string;
  listPosition: number;
  className?: string;
}

export default function BookSeatsPackageLink({
  festivalId,
  festivalName,
  citySlug,
  listPosition,
  className = "",
}: Props) {
  const href = buildBookSeatsGoHref(festivalId);
  const report = () =>
    trackAffiliateClick(
      {
        event_id: festivalId,
        artist: festivalName,
        venue: "",
        city: citySlug,
        genre: "",
        data_source: "bookseats",
        placement: "homepage_festival_row",
        list_position: listPosition,
        partner: "bookseats",
      },
      href
    );

  return (
    <a
      href={href}
      target="_blank"
      rel="sponsored nofollow noopener noreferrer"
      className={`inline-block rounded-md bg-pink px-3 py-1.5 text-sm text-white hover:opacity-90 ${className}`}
      onClickCapture={report}
      onAuxClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (event.button === 1) report();
      }}
    >
      VIP and hotel packages
    </a>
  );
}
