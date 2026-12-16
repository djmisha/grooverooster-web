import type { Event } from "@/types";
import { getEventCitySlug } from "@/utils/eventUrl";

/** Where on the site a ticket button is rendered. Sent as GA4 "placement" and as impact subId2. */
export type Placement =
  | "dance_carousel"
  | "concerts_carousel"
  | "main_list"
  | "event_page"
  | "artist_page"
  | "home_near_you"
  | "related_events";

/** Everything GA4 needs about one ticket button. Plain JSON, safe to pass from a server component to a client component. */
export interface TicketTracking {
  event_id: string;
  artist: string;
  venue: string;
  city: string;
  genre: string;
  data_source: string;
  placement: Placement | "unknown";
  list_position: number;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const IMPACT_LINK_PREFIX = "https://ticketmaster.evyy.net/c/";

/** True for impact.com tracking links (the only links that earn commission). */
export const isImpactLink = (href: string | undefined): boolean =>
  Boolean(href && href.startsWith(IMPACT_LINK_PREFIX));

/**
 * Appends subId2=<placement> to an impact link. Leaves every other link, and
 * links that already carry a subId2, untouched.
 */
export const withPlacement = (
  href: string | undefined,
  placement: Placement | "unknown"
): string | undefined => {
  if (!href || placement === "unknown" || !isImpactLink(href)) return href;
  if (/[?&]subId2=/i.test(href)) return href;
  return href + (href.includes("?") ? "&" : "?") + "subId2=" + placement;
};

/** Builds the GA4 parameters for one ticket button. */
export const buildTicketTracking = (
  event: Event,
  placement?: Placement,
  listPosition?: number
): TicketTracking => {
  const artists = (event.artistlist ?? event.artistList ?? [])
    .map((artist) => artist.name)
    .filter((name): name is string => typeof name === "string" && name !== "");

  return {
    event_id: String(event.id),
    artist: artists.join(", ") || event.name || "",
    venue: event.venue?.name ?? "",
    city: getEventCitySlug(event) ?? event.venue?.city ?? "",
    genre: event.primary_genre?.name ?? "",
    data_source: event.source ?? event.eventSource ?? "",
    placement: placement ?? "unknown",
    list_position: listPosition ?? 0,
  };
};

/**
 * Sends the GA4 affiliate_click event. Does nothing for links that are not
 * impact tracking links, when gtag has not loaded (localhost, preview
 * deployments, before hydration) or on the server.
 */
export const trackAffiliateClick = (
  tracking: TicketTracking,
  href: string | undefined
): void => {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  if (!isImpactLink(href)) return;
  window.gtag("event", "affiliate_click", {
    ...tracking,
    transport_type: "beacon",
  });
};

/**
 * Sends the GA4 outbound_click event for links that are not impact tracking
 * links: EDM Train, an unwrapped gofevo.com link, any other direct URL. These
 * never earn commission and must not be counted as affiliate_click.
 */
export const trackOutboundClick = (
  tracking: TicketTracking,
  href: string | undefined
): void => {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  if (!href) return;
  let outboundDomain: string;
  try {
    outboundDomain = new URL(href).hostname;
  } catch {
    return;
  }
  window.gtag("event", "outbound_click", {
    ...tracking,
    outbound_domain: outboundDomain,
    transport_type: "beacon",
  });
};

/** Impact links report affiliate_click; every other link reports outbound_click. */
export const trackTicketClick = (
  tracking: TicketTracking,
  href: string | undefined
): void => {
  if (isImpactLink(href)) {
    trackAffiliateClick(tracking, href);
  } else {
    trackOutboundClick(tracking, href);
  }
};
