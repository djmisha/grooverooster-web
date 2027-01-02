import type { Event } from "@/types";
import { getEventCitySlug } from "@/utils/eventUrl";
import type { Placement } from "@/utils/affiliateTracking";

/** impact.com tracking prefix used by the Ticketmaster campaign. */
export const IMPACT_LINK_PREFIX = "https://ticketmaster.evyy.net/c/";

/** Footer / site-wide Ticketmaster destination. Never sent to the browser. */
export const FOOTER_IMPACT_URL =
  "https://ticketmaster.evyy.net/c/5926009/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com&subId1=site&subId2=footer&sharedid=grooverooster";

export const GO_SITE_ID = "site";

export const TICKET_REL = "sponsored nofollow noopener";

const GO_PATH_PREFIX = "/go/";

/** Placements accepted as /go ?p= values (GA4 placement and impact subId2). */
export const GO_PLACEMENTS = [
  "dance_carousel",
  "concerts_carousel",
  "main_list",
  "event_page",
  "artist_page",
  "home_near_you",
  "city_weekend",
  "city_festivals",
  "city_big_tours",
  // Legacy: old cached popup HTML links to /go/{id}?p=related_events. Unknown p returns 400, so keep accepting it.
  "related_events",
  "footer",
] as const;

export type GoPlacement = (typeof GO_PLACEMENTS)[number];

const ALLOWED_REDIRECT_HOSTS =
  /(^|\.)(ticketmaster\.evyy\.net|ticketmaster|livenation|ticketsnow|ticketweb|universe|edmtrain|gofevo)\.[a-z.]+$/i;

const EVENT_ID_PATTERN = /^\d+$/;
const CITY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const BLOCKED_QUERY_KEYS = new Set([
  "u",
  "url",
  "dest",
  "destination",
  "redirect",
  "target",
  "next",
  "to",
]);

/** True for impact.com tracking links (the only links that earn commission). */
export const isImpactLink = (href: string | undefined): boolean =>
  Boolean(href && href.startsWith(IMPACT_LINK_PREFIX));

/** True for first-party ticket redirect paths. */
export const isGoHref = (href: string | undefined): boolean =>
  Boolean(href && (href === "/go/site" || href.startsWith(GO_PATH_PREFIX)));

export const isGoPlacement = (value: string | null): value is GoPlacement =>
  Boolean(value && (GO_PLACEMENTS as readonly string[]).includes(value));

export const isEventGoId = (value: string): boolean =>
  EVENT_ID_PATTERN.test(value);

export const isCitySlug = (value: string): boolean =>
  CITY_SLUG_PATTERN.test(value) && value.length <= 100;

/**
 * Builds a first-party ticket URL. City is a lookup hint only; the redirect
 * handler never treats it as a destination.
 */
export const buildGoHref = (
  eventId: string | number,
  placement?: Placement | GoPlacement | "unknown",
  citySlug?: string | null
): string => {
  const params = new URLSearchParams();
  if (placement && placement !== "unknown") params.set("p", placement);
  if (citySlug && isCitySlug(citySlug)) params.set("c", citySlug);
  const query = params.toString();
  return query ? `/go/${eventId}?${query}` : `/go/${eventId}`;
};

export const buildSiteGoHref = (): string => "/go/site";

/**
 * Appends subId2=<placement> to an impact link. Leaves every other link, and
 * links that already carry a subId2, untouched.
 */
export const applyPlacement = (
  href: string,
  placement: string | null
): string => {
  if (!placement || !isImpactLink(href)) return href;
  if (/[?&]subId2=/i.test(href)) return href;
  return href + (href.includes("?") ? "&" : "?") + "subId2=" + placement;
};

/** True when a resolved destination is a known ticket host, never an open redirect. */
export const isAllowedRedirectTarget = (href: string): boolean => {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:") return false;
    if (isImpactLink(href)) return url.hostname === "ticketmaster.evyy.net";
    return ALLOWED_REDIRECT_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
};

const rewriteImpactValue = (
  value: string | undefined,
  eventId: string | number
): string | undefined => {
  if (!value) return value;
  return isImpactLink(value) ? `/go/${eventId}` : value;
};

/**
 * Replaces impact tracking URLs on an event with first-party /go paths so
 * serialized page props, RSC payloads and HTML never contain evyy.net.
 */
export const toPublicEvent = (event: Event): Event => {
  const publicLink = rewriteImpactValue(event.link, event.id);
  const publicTicketUrl = rewriteImpactValue(event.ticketUrl, event.id);
  const rewriteArtists = (artists: Event["artistlist"]) =>
    artists?.map((artist) =>
      artist.link && isImpactLink(artist.link)
        ? { ...artist, link: undefined }
        : artist
    );

  return {
    ...event,
    link: publicLink,
    ticketUrl: publicTicketUrl,
    artistlist: rewriteArtists(event.artistlist),
    artistList: rewriteArtists(event.artistList),
  };
};

export const toPublicEvents = (events: Event[]): Event[] =>
  events.map(toPublicEvent);

/** Ticket button href: always the first-party /go URL when a ticket link exists. */
export const ticketGoHref = (
  event: Event,
  placement?: Placement | "unknown"
): string | undefined => {
  if (!event.link && !event.ticketUrl) return undefined;
  return buildGoHref(event.id, placement, getEventCitySlug(event));
};

export const hasBlockedRedirectQuery = (
  searchParams: URLSearchParams
): boolean =>
  [...searchParams.keys()].some((key) =>
    BLOCKED_QUERY_KEYS.has(key.toLowerCase())
  );

export const BOOKSEATS_GO_PREFIX = "/go/bs/";
export const BOOKSEATS_FESTIVAL_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const buildBookSeatsGoHref = (festivalId: string): string =>
  `${BOOKSEATS_GO_PREFIX}${festivalId}`;

/**
 * impact.com deep-link base for the BookSeats program, without query string.
 * Tracking domain bookseats.pxf.io, partner 5926009, ad 3967327, program 53276.
 */
export const BOOKSEATS_IMPACT_LINK_BASE =
  "https://bookseats.pxf.io/c/5926009/3967327/53276";

/** Only https BookSeats pages may be used as the deep-link destination. */
export const isBookSeatsUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" && /(^|\.)bookseats\.com$/i.test(url.hostname)
    );
  } catch {
    return false;
  }
};

/**
 * Builds the impact deep link, in the format supplied for BookSeats:
 * base?u=<destination>&subId1=<city>&subId2=bookseats&subId3=<festivalId>
 * No sharedid: the supplied BookSeats format omits it, and nothing on the site reads sharedid.
 */
export const buildBookSeatsImpactUrl = (
  destination: string,
  citySlug: string,
  festivalId: string
): string | null => {
  if (!isBookSeatsUrl(destination)) return null;
  const params = new URLSearchParams({
    u: destination,
    subId1: citySlug,
    subId2: "bookseats",
    subId3: festivalId,
  });
  return `${BOOKSEATS_IMPACT_LINK_BASE}?${params.toString()}`;
};

export const GO_RESPONSE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "CDN-Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;
