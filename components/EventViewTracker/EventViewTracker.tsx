"use client";

import { useEffect } from "react";
import { Event } from "@/types";
import {
  claimEventView,
  releaseEventView,
  trackEventView,
  type EventViewPageType,
  type Placement,
} from "@/utils/affiliateTracking";

interface EventViewTrackerProps {
  event: Event;
  placement?: Placement;
  pageType: EventViewPageType;
}

/**
 * Sends one GA4 event_view when event details are shown. Renders nothing.
 * The guard lives in utils/affiliateTracking.ts because the modal remounts
 * its content whenever the parent re-renders.
 */
const EventViewTracker = ({
  event,
  placement,
  pageType,
}: EventViewTrackerProps) => {
  const eventId = String(event.id);

  useEffect(() => {
    const key = `${pageType}:${placement ?? "unknown"}:${eventId}`;
    if (claimEventView(key)) {
      trackEventView(event, placement, pageType);
    }
    return () => releaseEventView(key);
    // Only a different event, placement or page type starts a new showing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, placement, pageType]);

  return null;
};

export default EventViewTracker;
