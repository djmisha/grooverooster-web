"use client";

import type { MouseEvent, ReactNode } from "react";
import Button from "@/components/Button/Button";
import {
  trackAffiliateClick,
  withPlacement,
  type TicketTracking,
} from "@/utils/affiliateTracking";

interface TicketButtonProps {
  href: string | undefined;
  tracking: TicketTracking;
  rel: string;
  ariaLabel?: string;
  children: ReactNode;
}

/**
 * Ticket / details button that adds subId2 (placement) to impact links and
 * reports clicks to GA4. Client component because EventDetails also renders
 * inside a server component (the event page) and cannot hold click handlers.
 */
const TicketButton = ({
  href,
  tracking,
  rel,
  ariaLabel,
  children,
}: TicketButtonProps) => {
  const report = () => trackAffiliateClick(tracking, href);

  return (
    <Button
      href={withPlacement(href, tracking.placement)}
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
