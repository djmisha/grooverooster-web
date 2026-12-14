import { Metadata } from "next";
import Layout from "@/components/layout";
import {
  getLocationData,
  isStateLandingPage,
  getStateInfo,
  toSlug,
} from "@/utils/getLocations";
import { makePageTitle, makePageDescription } from "@/utils/utilities";
import EventsModule from "@/components/EventsModule/EventsModule";
import StateLandingPage from "@/components/StateLandingPage/StateLandingPage";
import { getSDHMEventsCached } from "@/utils/getEvents.server";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import { getEventsPageHref } from "@/utils/pagination";
import { headers } from "next/headers";
import BreadcrumbStructuredData from "@/components/SEO/BreadcrumbStructuredData";

interface EventsLocationProps {
  slug: string;
  initialPage: number;
  initialGenre?: string | null;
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
export function buildLocationMetadata(slug: string, page: number): Metadata {
  if (isStateLandingPage(slug)) {
    const stateInfo = getStateInfo(slug);
    if (stateInfo) {
      const title = makePageTitle(undefined, stateInfo.name);
      const description = makePageDescription(undefined, stateInfo.name);
      // State landing pages that list cities are never paginated.
      const canonicalPage = stateInfo.hasCities ? 1 : page;
      const canonicalUrl = getCanonicalUrl(
        getEventsPageHref(stateInfo.slug, canonicalPage)
      );
      return {
        title,
        description,
        alternates: { canonical: canonicalUrl },
        openGraph: {
          title,
          description,
          url: canonicalUrl,
          type: "website",
          images: [
            {
              url: "/images/housemusic.png",
              width: 1200,
              height: 630,
              alt: `EDM & House Music Events in ${stateInfo.name}`,
            },
          ],
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: ["/images/housemusic.png"],
        },
      };
    }
  }

  const locationData = getLocationData(slug);
  if (locationData?.id) {
    const { city, state } = locationData;
    const title = makePageTitle(city ?? undefined, state);
    const description = makePageDescription(city ?? undefined, state);
    const canonicalUrl = getCanonicalUrl(
      getEventsPageHref(locationData.slug, page)
    );
    return {
      title,
      description,
      alternates: { canonical: canonicalUrl },
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        type: "website",
        images: [
          {
            url: "/images/housemusic.png",
            width: 1200,
            height: 630,
            alt: `EDM & House Music Events in ${city ? `${city}, ${state}` : state}`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: ["/images/housemusic.png"],
      },
    };
  }

  return { title: "Location Not Found" };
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
  initialGenre,
}: EventsLocationProps) {
  const headersList = await headers();
  const host = headersList.get("host") || "";

  // Check if this is a state landing page
  if (isStateLandingPage(slug)) {
    const stateInfo = getStateInfo(slug);

    if (!stateInfo) {
      const { notFound } = await import("next/navigation");
      notFound();
      return null; // TypeScript doesn't know notFound() never returns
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

    // If state has no cities, fetch events directly via EDM TRAIN API
    let events: any[] = [];
    try {
      const apiUrl = `http://${host}/api/events/${stateInfo.id}`;
      const response = await fetch(apiUrl, { cache: "no-store" });

      if (response.ok) {
        const data = await response.json();
        events = data.data || [];
      } else {
        console.error(`API response error: ${response.status}`);
        events = [];
      }
    } catch (error) {
      console.error("Error fetching events from local API for state:", error);
      events = [];
    }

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
          events={events}
          initialPage={initialPage}
          initialGenre={initialGenre}
        />
      </Layout>
    );
  }

  // Default behavior for city/regular location pages
  const locationData = getLocationData(slug);

  if (!locationData?.id) {
    const { notFound } = await import("next/navigation");
    notFound();
    return null; // TypeScript doesn't know notFound() never returns
  }

  // Call the SDHM API and process events
  let events: any[] = [];
  try {
    const locationId =
      typeof locationData.id === "string"
        ? parseInt(locationData.id)
        : locationData.id;
    events = await getSDHMEventsCached(locationId, locationData.city || "");
  } catch (error) {
    console.error("Error fetching events from SDHM API:", error);
    events = [];
  }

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
        events={events}
        initialPage={initialPage}
        initialGenre={initialGenre}
      />
    </Layout>
  );
}
