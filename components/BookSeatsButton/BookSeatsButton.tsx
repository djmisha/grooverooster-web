"use client";

import type { MouseEvent } from "react";
import Button from "@/components/Button/Button";
import Icon from "@/components/Icon/Icon";
import type { Event } from "@/types";
import { buildBookSeatsGoHref } from "@/utils/affiliateGo";
import {
  buildTicketTracking,
  trackAffiliateClick,
} from "@/utils/affiliateTracking";

export type BookSeatsPlacement =
  | "event_page_bookseats"
  | "event_card_bookseats";

interface BookSeatsButtonProps {
  event: Event;
  festivalId: string;
  placement: BookSeatsPlacement;
  listPosition?: number;
}

/** Second ticket-area button for festival events. Never replaces the Ticketmaster button. */
const BookSeatsButton = ({
  event,
  festivalId,
  placement,
  listPosition,
}: BookSeatsButtonProps) => {
  const href = buildBookSeatsGoHref(festivalId);
  const report = () =>
    trackAffiliateClick(
      {
        ...buildTicketTracking(event, undefined, listPosition),
        placement,
        partner: "bookseats",
      },
      href
    );

  return (
    <Button
      href={href}
      variant="secondary"
      target="_blank"
      rel="sponsored nofollow noopener"
      onClickCapture={report}
      onAuxClick={(clickEvent: MouseEvent<HTMLElement>) => {
        if (clickEvent.button === 1) report();
      }}
    >
      <span className="flex items-center gap-2">
        VIP and hotel packages on BookSeats
        <Icon
          lib="fa"
          name="fa-external-link-alt"
          aria-hidden
          className="text-sm"
        />
      </span>
    </Button>
  );
};

export default BookSeatsButton;
