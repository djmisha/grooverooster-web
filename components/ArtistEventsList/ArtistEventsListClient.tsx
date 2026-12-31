"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  trackTicketClick,
  type TicketTracking,
} from "@/utils/affiliateTracking";

/**
 * Wraps the server-rendered rows. One delegated listener reports Tickets
 * clicks to GA4 exactly like TicketButton, and one button reveals rows 51+.
 */
const ArtistEventsListClient = ({
  children,
  total,
  hasRest,
}: {
  children: ReactNode;
  total: number;
  hasRest: boolean;
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [showAll, setShowAll] = useState(false);

  const report = (event: MouseEvent<HTMLDivElement>) => {
    const anchor = (event.target as HTMLElement).closest?.(
      "a[data-ticket-tracking]"
    );
    const raw = anchor?.getAttribute("data-ticket-tracking");
    if (!anchor || !raw) return;
    try {
      trackTicketClick(
        JSON.parse(raw) as TicketTracking,
        anchor.getAttribute("href") ?? undefined
      );
    } catch {
      // Bad tracking data must never block the ticket link.
    }
  };

  const reveal = () => {
    rootRef.current
      ?.querySelector<HTMLElement>("[data-artist-rest]")
      ?.removeAttribute("hidden");
    setShowAll(true);
  };

  return (
    <div
      ref={rootRef}
      onClickCapture={(event) => {
        if (event.button === 0) report(event);
      }}
      onAuxClick={(event) => {
        if (event.button === 1) report(event);
      }}
    >
      {children}
      {hasRest && !showAll ? (
        <button
          type="button"
          onClick={reveal}
          className="mt-3 px-3 text-left text-sm text-pink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink sm:px-2.5"
        >
          Show all {total} upcoming events
        </button>
      ) : null}
    </div>
  );
};

export default ArtistEventsListClient;
