"use client";

import type { MouseEvent, ReactNode } from "react";
import Button from "@/components/Button/Button";
import {
  trackTicketClick,
  type Placement,
  type TicketTracking,
} from "@/utils/affiliateTracking";
import { buildGoHref } from "@/utils/affiliateGo";

const TICKET_PLACEMENTS: ReadonlySet<string> = new Set([
  "dance_carousel",
  "concerts_carousel",
  "main_list",
  "event_page",
  "artist_page",
  "home_near_you",
  "city_weekend",
  "city_festivals",
  "city_big_tours",
  "unknown",
]);

interface TicketButtonProps {
  href: string | undefined;
  tracking: TicketTracking;
  rel: string;
  ariaLabel?: string;
  children: ReactNode;
}

/**
 * Ticket / details button that sends the browser through the first-party /go
 * redirect and reports clicks to GA4. Client component because EventDetails
 * also renders inside a server component (the event page) and cannot hold
 * click handlers.
 */
const TicketButton = ({
  href,
  tracking,
  rel,
  ariaLabel,
  children,
}: TicketButtonProps) => {
  const ticketPlacement: Placement | "unknown" = TICKET_PLACEMENTS.has(
    tracking.placement
  )
    ? (tracking.placement as Placement | "unknown")
    : "unknown";
  const resolvedHref =
    href && tracking.event_id
      ? buildGoHref(tracking.event_id, ticketPlacement, tracking.city)
      : href;
  const report = () => trackTicketClick(tracking, resolvedHref);

  return (
    <Button
      href={resolvedHref}
      variant="primary"
      target="_blank"
      rel={rel}
      aria-label={ariaLabel}
      onClickCapture={report}
      onAuxClick={(clickEvent: MouseEvent<HTMLElement>) => {
        if (clickEvent.button === 1) report();
      }}
    >
      {children}
    </Button>
  );
};

export default TicketButton;
