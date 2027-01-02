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
  | "city_weekend"
  | "city_festivals"
  | "city_big_tours";

/** Everything GA4 needs about one ticket button. Plain JSON, safe to pass from a server component to a client component. */
export interface TicketTracking {
  event_id: string;
  artist: string;
  venue: string;
  city: string;
  genre: string;
  data_source: string;
  placement:
    | Placement
    | "event_page_bookseats"
    | "event_card_bookseats"
    | "city_festival_card"
    | "city_festivals_bookseats"
    | "homepage_festival_row"
    | "unknown";
  list_position: number;
  partner?: "bookseats";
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

/** True for first-party /go ticket redirects. */
export const isGoLink = (href: string | undefined): boolean =>
  Boolean(href && (href === "/go/site" || href.startsWith("/go/")));

/**
 * Appends subId2=<placement> to an impact link. Leaves every other link, and
 * links that already carry a subId2, untouched.
 */
export const withPlacement = (
  href: string | undefined,
  placement: Placement | "unknown"
): string | undefined => {
  if (!href || placement === "unknown" || isGoLink(href) || !isImpactLink(href))
    return href;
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
  if (!isImpactLink(href) && !isGoLink(href)) return;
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
  if (
    isImpactLink(href) ||
    (isGoLink(href) && tracking.data_source !== "edmtrain")
  ) {
    trackAffiliateClick(tracking, href);
  } else if (isGoLink(href)) {
    trackOutboundClick(tracking, "https://edmtrain.com/");
  } else {
    trackOutboundClick(tracking, href);
  }
};

/** Where the event details were shown: in a modal, or on the event detail page. */
export type EventViewPageType = "modal" | "event_page";

type QueuedEvent = [name: string, params: Record<string, unknown>];

const queuedEvents: QueuedEvent[] = [];
let queueTimer: ReturnType<typeof setInterval> | null = null;
let queueStartedAt = 0;
const QUEUE_RETRY_MS = 250;
const QUEUE_MAX_WAIT_MS = 10000;

/**
 * Sends a GA4 event through the existing gtag helper pattern. On a direct page
 * load, React effects can run before the GA script in app/layout.tsx defines
 * window.gtag, so the event waits in a queue and is sent once gtag exists
 * (checked every 250 ms, dropped after 10 s). Does nothing on the server.
 */
export const sendGaEvent = (
  name: string,
  params: Record<string, unknown>
): void => {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    window.gtag("event", name, params);
    return;
  }
  queuedEvents.push([name, params]);
  if (queueTimer) return;
  queueStartedAt = Date.now();
  queueTimer = setInterval(() => {
    if (typeof window.gtag === "function") {
      while (queuedEvents.length > 0) {
        const [queuedName, queuedParams] = queuedEvents.shift() as QueuedEvent;
        window.gtag("event", queuedName, queuedParams);
      }
    } else if (Date.now() - queueStartedAt < QUEUE_MAX_WAIT_MS) {
      return;
    } else {
      queuedEvents.length = 0;
    }
    if (queueTimer) clearInterval(queueTimer);
    queueTimer = null;
  }, QUEUE_RETRY_MS);
};

const shownEventViews = new Set<string>();
const pendingViewReleases = new Map<string, ReturnType<typeof setTimeout>>();
const VIEW_RELEASE_MS = 1000;

/**
 * Marks one showing of event details as reported. Returns false when the same
 * showing was already reported (remount while open, StrictMode), true the
 * first time. Call releaseEventView from the effect cleanup.
 */
export const claimEventView = (key: string): boolean => {
  const pending = pendingViewReleases.get(key);
  if (pending) {
    clearTimeout(pending);
    pendingViewReleases.delete(key);
  }
  if (shownEventViews.has(key)) return false;
  shownEventViews.add(key);
  return true;
};

/** Releases a showing 1 s after it unmounts, so a later reopen counts again. */
export const releaseEventView = (key: string): void => {
  const pending = pendingViewReleases.get(key);
  if (pending) clearTimeout(pending);
  pendingViewReleases.set(
    key,
    setTimeout(() => {
      shownEventViews.delete(key);
      pendingViewReleases.delete(key);
    }, VIEW_RELEASE_MS)
  );
};

/** Sends the GA4 event_view event with city, event_id, placement and page_type. */
export const trackEventView = (
  event: Event,
  placement: Placement | undefined,
  pageType: EventViewPageType
): void => {
  const tracking = buildTicketTracking(event, placement);
  sendGaEvent("event_view", {
    city: tracking.city,
    event_id: tracking.event_id,
    placement: tracking.placement,
    page_type: pageType,
    transport_type: "beacon",
  });
};

/** The six approved list interactions, sent as the GA4 "action" parameter. */
export type ListInteractionAction =
  | "genre_filter"
  | "date_filter"
  | "search"
  | "pagination"
  | "see_all"
  | "homepage_city_pick";

export interface ListInteraction {
  action: ListInteractionAction;
  city?: string;
  genre?: string;
  list_position?: number;
  search_type?: string;
  placement?: Placement;
}

/** Sends the GA4 list_interaction event. Optional fields are sent only when set. */
export const trackListInteraction = ({
  action,
  city,
  genre,
  list_position,
  search_type,
  placement,
}: ListInteraction): void => {
  sendGaEvent("list_interaction", {
    action,
    city: city ?? "",
    ...(genre !== undefined ? { genre } : {}),
    ...(list_position !== undefined ? { list_position } : {}),
    ...(search_type !== undefined ? { search_type } : {}),
    ...(placement !== undefined ? { placement } : {}),
    transport_type: "beacon",
  });
};
