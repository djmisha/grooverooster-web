import { Metadata } from "next";
import Layout from "@/components/layout";
import {
  getLocationData,
  isStateLandingPage,
  getStateInfo,
  toSlug,
} from "@/utils/getLocations";
import { buildEventsSeo } from "@/utils/utilities";
import { filterPastEventsClientSide } from "@/utils/dateFilterHelpers";
import { countEventGenres } from "@/utils/eventSections";
import { buildCityIntro } from "@/utils/cityIntro";
import { getCityContent } from "@/utils/getCityContent";
import { groupCityVenues, isIndexableVenue } from "@/utils/venues";
import { buildListPayload } from "@/utils/listPayload";
import type { GenreCount } from "@/utils/utilities";
import EventsModule from "@/components/EventsModule/EventsModule";
import CityEditorialBlock from "@/components/CityEditorialBlock/CityEditorialBlock";
import NearbyCitiesBlock from "@/components/NearbyCitiesBlock/NearbyCitiesBlock";
import StateLandingPage from "@/components/StateLandingPage/StateLandingPage";
import {
  getSDHMCityPayloadCached,
  getSDHMEventsCached,
} from "@/utils/getEvents.server";
import {
  getCityHighlights,
  resolveCityBigTours,
  resolveCityFestivals,
  resolveWeekendCandidates,
} from "@/utils/getCityHighlights.server";
import type { DroppedEventIds } from "@/utils/sdhmEvents.server";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import { getEventsPageHref, getTotalPages } from "@/utils/pagination";
import { stateRobots } from "@/utils/stateRobots";
import { notFound } from "next/navigation";
import BreadcrumbStructuredData from "@/components/SEO/BreadcrumbStructuredData";
import { BRAND_SHARE_IMAGE } from "@/utils/brandImages";

interface EventsLocationProps {
  slug: string;
  initialPage: number;
}

/**
 * Counts upcoming events and genres for metadata copy.
 *
 * Reuses the same cached fetch as the page body, so this costs no extra
 * upstream request. Returns undefined when the fetch fails so the metadata
 * falls back to copy without a count or genres.
 *
 * @param locationId - Location id from `locations.json`
 * @param city - City name used by the SDHM API
 * @returns Upcoming event count and per-genre counts, or undefined when unavailable
 */
async function getUpcomingEventStats(
  locationId: string | number,
  city?: string
): Promise<{ eventCount: number; genres: GenreCount[] } | undefined> {
  try {
    const id =
      typeof locationId === "string" ? parseInt(locationId) : locationId;
    const events = filterPastEventsClientSide(
      await getSDHMEventsCached(id, city || "")
    );
    return { eventCount: events.length, genres: countEventGenres(events) };
  } catch {
    return undefined;
  }
}

/**
 * Builds the metadata for a location events page.
 *
 * Paginated pages are self-canonicalized so crawlers can index every page
 * without treating them as duplicates of the first page.
 *
 * @param slug - The location slug
 * @param page - The one-based page number
 * @returns Metadata for the requested location page
 */
export async function buildLocationMetadata(
  slug: string,
  page: number
): Promise<Metadata> {
  if (isStateLandingPage(slug)) {
    const stateInfo = getStateInfo(slug);
    if (stateInfo) {
      // State landing pages that list cities are never paginated.
      const canonicalPage = stateInfo.hasCities ? 1 : page;
      // State landing pages that list cities are not fetched here.
      const { title, description } = buildEventsSeo({
        state: stateInfo.name,
        page: canonicalPage,
      });
      const canonicalUrl = getCanonicalUrl(
        getEventsPageHref(stateInfo.slug, canonicalPage)
      );
      // No-city states: noindex when the state's own upcoming list is empty.
      // Same cached call and arguments as the page body below, so React cache
      // and the 24 h data cache make this free within the request.
      // undefined = fetch failed: leave robots unset rather than noindex on an outage.
      let robots: Metadata["robots"];
      if (!stateInfo.hasCities) {
        const stats = await getUpcomingEventStats(stateInfo.id, stateInfo.name);
        robots = stateRobots(stateInfo.hasCities, stats?.eventCount);
      }
      return {
        title: { absolute: title },
        description,
        alternates: { canonical: canonicalUrl },
        ...(robots ? { robots } : {}),
        openGraph: {
          title,
          description,
          url: canonicalUrl,
          type: "website",
          images: [
            {
              ...BRAND_SHARE_IMAGE,
              alt: `EDM & House Music Events in ${stateInfo.name}`,
            },
          ],
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: [BRAND_SHARE_IMAGE],
        },
      };
    }
  }

  const locationData = getLocationData(slug);
  if (locationData?.id) {
    const { city, state } = locationData;
    const stats = await getUpcomingEventStats(
      locationData.id,
      city ?? undefined
    );
    const { title, description } = buildEventsSeo({
      city: city ?? undefined,
      state,
      eventCount: stats?.eventCount,
      genres: stats?.genres,
      page,
    });
    const canonicalUrl = getCanonicalUrl(
      getEventsPageHref(locationData.slug, page)
    );
    return {
      title: { absolute: title },
      description,
      alternates: { canonical: canonicalUrl },
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        type: "website",
        images: [
          {
            ...BRAND_SHARE_IMAGE,
            alt: `EDM & House Music Events in ${city ? `${city}, ${state}` : state}`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [BRAND_SHARE_IMAGE],
      },
    };
  }

  notFound();
}

/**
 * Shared server-rendered events page for a location.
 *
 * Both `/events/[id]` and `/events/[id]/page-[page]` render this component so
 * the same data fetching, SEO markup, and filtering behavior is used for every
 * page of a location.
 */
export default async function EventsLocation({
  slug,
  initialPage,
}: EventsLocationProps) {
  // Check if this is a state landing page
  if (isStateLandingPage(slug)) {
    const stateInfo = getStateInfo(slug);

    if (!stateInfo) {
      notFound();
    }

    const canonicalUrl = getCanonicalUrl(
      getEventsPageHref(stateInfo.slug, stateInfo.hasCities ? 1 : initialPage)
    );

    // If state has cities, show city links
    if (stateInfo.hasCities) {
      return (
        <Layout home={false} canonicalUrl={canonicalUrl}>
          <BreadcrumbStructuredData
            items={[
              { name: "Home", url: "https://www.grooverooster.com" },
              {
                name: `Events in ${stateInfo.name}`,
                url: `https://www.grooverooster.com/events/${stateInfo.slug}`,
              },
            ]}
          />
          <StateLandingPage
            stateName={stateInfo.name}
            cities={stateInfo.cities}
            locationData={[
              {
                id: stateInfo.id,
                city: undefined,
                state: stateInfo.name,
                slug: stateInfo.slug,
              },
            ]}
          />
        </Layout>
      );
    }

    // If state has no cities, use the same cached server-side fetch as city pages.
    let events: any[] = [];
    let eventsLoaded = false;
    try {
      const stateId =
        typeof stateInfo.id === "string"
          ? parseInt(stateInfo.id)
          : stateInfo.id;
      events = await getSDHMEventsCached(stateId, stateInfo.name);
      eventsLoaded = true;
    } catch (error) {
      console.error("Error fetching events for state:", error);
      events = [];
    }

    const upcomingStateEvents = filterPastEventsClientSide(events);

    // Out-of-range page-N is a real 404, but only when the list actually loaded
    // (an upstream outage must not turn valid pages into 404s).
    if (
      eventsLoaded &&
      initialPage > getTotalPages(upcomingStateEvents.length)
    ) {
      notFound();
    }

    const statePayload = buildListPayload(
      upcomingStateEvents,
      initialPage,
      null
    );

    return (
      <Layout home={false} canonicalUrl={canonicalUrl}>
        <BreadcrumbStructuredData
          items={[
            { name: "Home", url: "https://www.grooverooster.com" },
            {
              name: `Events in ${stateInfo.name}`,
              url: `https://www.grooverooster.com/events/${stateInfo.slug}`,
            },
          ]}
        />
        <EventsModule
          isHome={false}
          key={stateInfo.id}
          locationData={{
            id: stateInfo.id,
            city: undefined,
            state: stateInfo.name,
            slug: stateInfo.slug,
          }}
          payload={statePayload}
          initialPage={initialPage}
          intro={null}
        />
      </Layout>
    );
  }

  // Default behavior for city/regular location pages
  const locationData = getLocationData(slug);

  if (!locationData?.id) {
    notFound();
  }

  const locationId =
    typeof locationData.id === "string"
      ? parseInt(locationData.id)
      : locationData.id;

  // Call the SDHM API and process events; on page 1 also read cached city_highlights.
  let events: any[] = [];
  let droppedIds: DroppedEventIds = {};
  let eventsLoaded = false;
  const [cityPayloadResult, highlights] = await Promise.all([
    getSDHMCityPayloadCached(locationId, locationData.city || "").catch(
      (error) => {
        console.error("Error fetching events from SDHM API:", error);
        return null;
      }
    ),
    initialPage === 1 ? getCityHighlights(locationId) : Promise.resolve(null),
  ]);
  if (cityPayloadResult) {
    events = cityPayloadResult.events;
    droppedIds = cityPayloadResult.droppedIds;
    eventsLoaded = true;
  }

  const upcomingEvents = filterPastEventsClientSide(events);

  // Out-of-range page-N is a real 404 (page 1 always renders).
  if (eventsLoaded && initialPage > getTotalPages(upcomingEvents.length)) {
    notFound();
  }

  const payload = buildListPayload(upcomingEvents, initialPage, null);
  const intro =
    initialPage === 1
      ? buildCityIntro(upcomingEvents, locationData.slug)
      : null;
  const weekendCandidates =
    initialPage === 1 && highlights
      ? resolveWeekendCandidates(
          highlights.weekendCandidateEventIds,
          upcomingEvents,
          droppedIds,
          locationData.slug
        )
      : [];
  const eventCount30d =
    initialPage === 1 ? (highlights?.eventCount30d ?? null) : null;
  const cityFestivals =
    initialPage === 1
      ? resolveCityFestivals(
          highlights?.festivals ?? [],
          locationData.slug,
          locationId,
          upcomingEvents,
          droppedIds
        )
      : [];
  const cityBigTours =
    initialPage === 1
      ? resolveCityBigTours(
          highlights?.bigTours ?? [],
          locationData.slug,
          upcomingEvents,
          droppedIds
        )
      : [];
  const popularVenueLinks =
    initialPage === 1
      ? groupCityVenues(upcomingEvents, locationData.slug)
          .filter(isIndexableVenue)
          .slice(0, 6)
          .map((venue) => ({
            name: venue.name,
            slug: venue.slug,
            n90: venue.n90,
          }))
      : [];
  const cityContent =
    initialPage === 1 ? getCityContent(locationData.slug) : null;

  const canonicalUrl = getCanonicalUrl(
    getEventsPageHref(locationData.slug, initialPage)
  );

  return (
    <Layout home={false} canonicalUrl={canonicalUrl}>
      <BreadcrumbStructuredData
        items={[
          { name: "Home", url: "https://www.grooverooster.com" },
          ...(locationData.state
            ? [
                {
                  name: `Events in ${locationData.state}`,
                  url: `https://www.grooverooster.com/events/${toSlug(locationData.state)}`,
                },
              ]
            : []),
          {
            name: `Events in ${locationData.city ? `${locationData.city}, ${locationData.state}` : locationData.state}`,
            url: `https://www.grooverooster.com/events/${locationData.slug}`,
          },
        ]}
      />
      <EventsModule
        isHome={false}
        key={locationData.id}
        locationData={locationData}
        payload={payload}
        initialPage={initialPage}
        intro={intro}
        popularVenues={
          popularVenueLinks.length >= 3 ? popularVenueLinks : undefined
        }
        weekendCandidates={weekendCandidates}
        cityFestivals={cityFestivals}
        cityBigTours={cityBigTours}
        eventCount30d={eventCount30d}
      />
      {initialPage === 1 && intro && intro.eventCount > 0 && (
        <NearbyCitiesBlock
          city={locationData.city ?? ""}
          cities={intro.nearbyCities}
        />
      )}
      {cityContent && <CityEditorialBlock content={cityContent} />}
    </Layout>
  );
}
