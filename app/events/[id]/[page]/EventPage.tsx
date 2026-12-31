import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import dayjs from "dayjs";
import Layout from "@/components/layout";
import EventDetails from "@/components/EventDetails/EventDetails";
import EventStructuredData from "@/components/SEO/EventStructuredData";
import BreadcrumbStructuredData from "@/components/SEO/BreadcrumbStructuredData";
import { getLocationData } from "@/utils/getLocations";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import { fetchCityEventsRaw } from "@/utils/sdhmEvents.server";
import { findSurvivingCityEvent } from "@/utils/survivingCityEvent";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import { Event } from "@/types";
import {
  getEventPath,
  isIndexableEvent,
  isPastEvent,
  todayPacific,
} from "@/utils/eventUrl";
import { groupCityVenues, slugifyVenue } from "@/utils/venues";
import { toArtistWebpUrl } from "@/utils/artistImageUrl";
import { pickSimilarShows } from "@/utils/similarShows";
import { BRAND_SHARE_IMAGE } from "@/utils/brandImages";

const TITLE_MAX = 60; // no brand suffix: title is emitted with { absolute }
const DESCRIPTION_MAX = 155;

/** Finds the event in the same cached list the city page renders. */
const loadEvent = async (citySlug: string, eventId: string) => {
  const location = getLocationData(citySlug);
  if (!location?.city) return null;
  const events: Event[] = await getSDHMEventsCached(
    Number(location.id),
    location.city
  );
  return {
    location,
    events,
    event: events.find((e) => String(e.id) === eventId),
  };
};

const headlineOf = (event: Event): string =>
  (event.artistlist ?? event.artistList ?? [])[0]?.name ||
  event.name?.trim() ||
  "Live music";

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

const buildTitle = (event: Event): string => {
  const date = dayjs(event.date.slice(0, 10)).format("MMM D, YYYY");
  const full = `${headlineOf(event)} at ${event.venue?.name?.trim()} – ${date}`;
  if (full.length <= TITLE_MAX) return full;
  return `${clip(headlineOf(event), TITLE_MAX - date.length - 3)} – ${date}`;
};

const buildDescription = (event: Event, city: string): string => {
  const date = dayjs(event.date.slice(0, 10)).format("dddd, MMMM D, YYYY");
  const lineup = (event.artistlist ?? event.artistList ?? [])
    .slice(0, 4)
    .map((a) => a.name)
    .join(", ");
  return clip(
    `${headlineOf(event)} at ${event.venue?.name?.trim()} in ${city} on ${date}.${
      lineup ? ` Lineup: ${lineup}.` : ""
    } Find dates, lineup and tickets.`,
    DESCRIPTION_MAX
  );
};

export async function buildEventMetadata(
  citySlug: string,
  eventId: string
): Promise<Metadata> {
  const found = await loadEvent(citySlug, eventId);
  if (!found?.event) return {};
  const { event, location } = found;
  const title = buildTitle(event);
  const description = buildDescription(event, location.city as string);
  const canonical = getCanonicalUrl(getEventPath(event, citySlug) as string);
  const indexable = isIndexableEvent(event) && !isPastEvent(event);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: indexable
      ? undefined
      : {
          index: false,
          follow: true,
          googleBot: { index: false, follow: true },
        },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      ...(event.image
        ? { images: [{ url: toArtistWebpUrl(event.image) }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        event.image != null ? toArtistWebpUrl(event.image) : BRAND_SHARE_IMAGE,
      ],
    },
  };
}

const EventLinkList = ({
  title,
  events,
  citySlug,
  moreHref,
  moreLabel,
}: {
  title: string;
  events: Event[];
  citySlug: string;
  moreHref?: string;
  moreLabel?: string;
}) => {
  if (events.length === 0 && !moreHref) return null;
  return (
    <section className="border-t border-gray-200 dark:border-gray-700 px-4 py-6">
      <h2 className="mb-3 text-lg font-normal text-pink">{title}</h2>
      {events.length > 0 && (
        <ul className="flex flex-col gap-2">
          {events.map((e) => (
            <li key={e.id}>
              <a
                href={getEventPath(e, citySlug) as string}
                className="text-sm text-gray-700 dark:text-gray-300 hover:underline"
              >
                {dayjs(e.date.slice(0, 10)).format("ddd, MMM D")} ·{" "}
                {headlineOf(e)} at {e.venue?.name}
              </a>
            </li>
          ))}
        </ul>
      )}
      {moreHref && moreLabel ? (
        <a
          href={moreHref}
          className="mt-3 inline-block text-sm text-gray-700 dark:text-gray-300 hover:underline"
        >
          {moreLabel}
        </a>
      ) : null}
    </section>
  );
};

interface EventPageProps {
  citySlug: string;
  segment: string;
  eventId: string;
}

export default async function EventPage({
  citySlug,
  segment,
  eventId,
}: EventPageProps) {
  const found = await loadEvent(citySlug, eventId);
  if (!found) notFound();
  const { location, events, event } = found;

  // City processing can drop a duplicate id while keeping the same show.
  // Send that URL to the surviving event page when one exists.
  if (!event) {
    const locationId = Number(location.id);
    let survivorPath: string | null = null;
    try {
      const rawEvents = await fetchCityEventsRaw(
        locationId,
        location.city || ""
      );
      const survivor = findSurvivingCityEvent(
        rawEvents,
        events,
        eventId,
        location.city || ""
      );
      survivorPath = survivor ? getEventPath(survivor, citySlug) : null;
    } catch (error) {
      console.error("Error resolving surviving city event:", error);
    }
    // permanentRedirect throws NEXT_REDIRECT, so it must run outside the catch.
    if (survivorPath) permanentRedirect(survivorPath);
    // Not in the city list any more (past the API date window, deduped with no
    // surviving show, or cancelled).
    permanentRedirect(`/events/${citySlug}`);
  }

  const path = getEventPath(event, citySlug) as string;
  if (segment !== path.split("/").pop()) permanentRedirect(path);

  const city = location.city as string;
  const today = todayPacific();
  const venueName = event.venue?.name?.trim().toLowerCase();
  const displayVenueName =
    event.venue?.canonical_name?.trim() ||
    event.venue?.name?.trim() ||
    "this venue";
  const upcoming = events.filter(
    (e) => String(e.id) !== eventId && e.date.slice(0, 10) >= today
  );
  const sharesVenue = (e: Event): boolean => {
    if (e.venue?.canonical_id && event.venue?.canonical_id) {
      return e.venue.canonical_id === event.venue.canonical_id;
    }
    return e.venue?.name?.trim().toLowerCase() === venueName;
  };
  const atVenue = upcoming.filter(sharesVenue).slice(0, 6);
  const eventVenueSlug =
    event.venue?.slug?.trim().toLowerCase() ||
    slugifyVenue(event.venue?.name ?? "");
  const matchedVenue = event.venue?.is_placeholder
    ? undefined
    : groupCityVenues(events, citySlug).find((venue) =>
        event.venue?.canonical_id
          ? venue.canonicalId === event.venue.canonical_id
          : venue.slug === eventVenueSlug
      );
  const moreHref =
    matchedVenue && matchedVenue.n365 >= 1
      ? `/events/${citySlug}/venues/${matchedVenue.slug}`
      : undefined;
  const moreLabel = moreHref
    ? `See all upcoming shows at ${displayVenueName} →`
    : undefined;
  const similar = pickSimilarShows({ event, events, atVenue, today });
  const canonicalUrl = getCanonicalUrl(path);

  return (
    <Layout home={false} canonicalUrl={canonicalUrl}>
      <BreadcrumbStructuredData
        items={[
          { name: "Home", url: "https://www.grooverooster.com" },
          {
            name: `Events in ${city}, ${location.state}`,
            url: getCanonicalUrl(`/events/${citySlug}`),
          },
          { name: buildTitle(event), url: canonicalUrl },
        ]}
      />
      <EventStructuredData event={event} url={canonicalUrl} />
      <div className="flex justify-center p-0 md:p-4">
        <article className="bg-white dark:bg-gray-800 rounded-none md:rounded-lg max-w-lg w-full md:p-6">
          <a
            href={`/events/${citySlug}`}
            className="block px-4 pt-4 text-sm text-gray-600 dark:text-gray-400 hover:underline"
          >
            ← All events in {city}
          </a>
          <h1 className="px-4 pt-4 text-xl font-semibold text-gray-800 dark:text-gray-100">
            {headlineOf(event)} at {event.venue?.name}
          </h1>
          {isPastEvent(event) && (
            <p className="mx-4 mt-4 rounded-md bg-gray-100 dark:bg-gray-700 p-3 text-sm text-gray-700 dark:text-gray-200">
              This event has already happened.
            </p>
          )}
          <EventDetails
            event={event}
            placement="event_page"
            listPosition={1}
            pageType="event_page"
          />
          <EventLinkList
            title={`More at ${displayVenueName}`}
            events={atVenue}
            citySlug={citySlug}
            moreHref={moreHref}
            moreLabel={moreLabel}
          />
          <EventLinkList
            title={`${similar.title} in ${city}`}
            events={similar.events}
            citySlug={citySlug}
          />
        </article>
      </div>
    </Layout>
  );
}
