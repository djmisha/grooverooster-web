import { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Layout from "@/components/layout";
import Icon from "@/components/Icon/Icon";
import VenueEventsList from "@/components/VenueEventsList/VenueEventsList";
import VenueStructuredData from "@/components/SEO/VenueStructuredData";
import BreadcrumbStructuredData from "@/components/SEO/BreadcrumbStructuredData";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import {
  buildVenuePageSeo,
  buildVenueSummaryLine,
  buildVenueUnavailableSeo,
  isIndexableVenue,
  venueIndexState,
  type CityVenueSummary,
} from "@/utils/venues";
import { loadCityVenues } from "../loadCityVenues";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

interface VenuePageProps {
  params: Promise<{ id: string; venueSlug: string }>;
}

const NOINDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
};

const formatMonthDayYear = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const formatAddress = (addr: string) => {
  const parts = addr.split(",").map((part) => part.trim());
  if (parts.length <= 1) return addr;
  return (
    <>
      {parts[0]}
      <br />
      {parts.slice(1).join(", ")}
    </>
  );
};

const resolveVenue = async (id: string, venueSlug: string) => {
  const loaded = await loadCityVenues(id);
  if (loaded.status === "missing") notFound();
  if (loaded.status === "redirect") permanentRedirect(loaded.href);
  if (loaded.status === "unavailable") return loaded;
  const venue = loaded.venues.find((item) => item.slug === venueSlug);
  if (venueIndexState(venue) === "redirect") {
    permanentRedirect(`/events/${id}`);
  }
  return {
    status: "ready" as const,
    place: loaded.place,
    slug: loaded.slug,
    venue: venue as CityVenueSummary,
    venues: loaded.venues,
  };
};

export async function generateMetadata({
  params,
}: VenuePageProps): Promise<Metadata> {
  const { id, venueSlug } = await params;
  if (id !== id.toLowerCase() || venueSlug !== venueSlug.toLowerCase()) {
    permanentRedirect(
      `/events/${id.toLowerCase()}/venues/${venueSlug.toLowerCase()}`
    );
  }
  const resolved = await resolveVenue(id, venueSlug);
  const canonical = getCanonicalUrl(`/events/${id}/venues/${venueSlug}`);
  if (resolved.status === "unavailable") {
    return buildVenueUnavailableSeo(resolved.place, canonical);
  }
  const seo = buildVenuePageSeo({
    venueName: resolved.venue.name,
    place: resolved.place,
    n365: resolved.venue.n365,
    topArtistNames: resolved.venue.topArtists.map((artist) => artist.name),
    canonical,
  });
  if (venueIndexState(resolved.venue) === "noindex") {
    return { ...seo, robots: NOINDEX_ROBOTS };
  }
  return seo;
}

export default async function VenuePage({ params }: VenuePageProps) {
  const { id, venueSlug } = await params;
  if (id !== id.toLowerCase() || venueSlug !== venueSlug.toLowerCase()) {
    permanentRedirect(
      `/events/${id.toLowerCase()}/venues/${venueSlug.toLowerCase()}`
    );
  }
  const resolved = await resolveVenue(id, venueSlug);
  const canonicalUrl = getCanonicalUrl(`/events/${id}/venues/${venueSlug}`);
  const place = resolved.place;

  if (resolved.status === "unavailable") {
    return (
      <Layout home={false} canonicalUrl={canonicalUrl}>
        <BreadcrumbStructuredData
          items={[
            { name: "Home", url: "https://www.grooverooster.com" },
            {
              name: `Events in ${place}`,
              url: getCanonicalUrl(`/events/${resolved.slug}`),
            },
            {
              name: "Venues",
              url: getCanonicalUrl(`/events/${resolved.slug}/venues`),
            },
          ]}
        />
        <div className="flex justify-center p-0 md:p-4">
          <article className="bg-white dark:bg-gray-800 rounded-none md:rounded-lg max-w-lg w-full md:p-6">
            <Link
              href={`/events/${resolved.slug}`}
              className="block px-4 pt-4 text-sm text-gray-600 dark:text-gray-400 hover:underline"
            >
              ← All events in {place}
            </Link>
            <h1 className="px-4 pt-4 text-xl font-semibold text-gray-800 dark:text-gray-100">
              Music venues in {place}
            </h1>
            <p className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
              This venue listing is temporarily unavailable. Please try again
              soon.
            </p>
          </article>
        </div>
      </Layout>
    );
  }

  const { venue, venues, slug } = resolved;
  const lastDate = venue.events[venue.events.length - 1]?.date;
  const related = venues
    .filter(isIndexableVenue)
    .filter((item) => item.slug !== venue.slug)
    .slice(0, 6);

  return (
    <Layout home={false} canonicalUrl={canonicalUrl}>
      <BreadcrumbStructuredData
        items={[
          { name: "Home", url: "https://www.grooverooster.com" },
          {
            name: `Events in ${place}`,
            url: getCanonicalUrl(`/events/${slug}`),
          },
          {
            name: "Venues",
            url: getCanonicalUrl(`/events/${slug}/venues`),
          },
          { name: venue.name, url: canonicalUrl },
        ]}
      />
      <VenueStructuredData venue={venue} url={canonicalUrl} />
      <div className="flex justify-center p-0 md:p-4">
        <article className="bg-white dark:bg-gray-800 rounded-none md:rounded-lg max-w-lg w-full md:p-6">
          <Link
            href={`/events/${slug}/venues`}
            className="block px-4 pt-4 text-sm text-gray-600 dark:text-gray-400 hover:underline"
          >
            ← All {place} venues
          </Link>
          <h1 className="px-4 pt-4 text-xl font-semibold text-gray-800 dark:text-gray-100">
            {venue.name}
          </h1>
          {venue.address ? (
            <a
              rel="noreferrer"
              href={`https://www.google.com/maps/search/${venue.name} ${venue.address}`}
              target="_blank"
              className="mx-4 mt-3 text-gray-600 dark:text-gray-400 flex items-center gap-2 no-underline hover:underline text-sm"
            >
              <Icon
                lib="fa"
                name="fa-map-marker-alt"
                className="text-gray-600 dark:text-gray-400"
              />
              <span className="block leading-5">
                {formatAddress(venue.address)}
              </span>
              <Icon lib="fa" name="fa-external-link-alt" className="text-xs" />
            </a>
          ) : null}
          <p className="px-4 pt-3 text-sm text-gray-600 dark:text-gray-400">
            {buildVenueSummaryLine(
              venue.n365,
              lastDate ? formatMonthDayYear(lastDate) : null,
              venue.genres
            )}
          </p>
          <VenueEventsList events={venue.events} n365={venue.n365} />
          {venue.topArtists.length > 0 ? (
            <section className="border-t border-gray-200 dark:border-gray-700 px-4 py-6">
              <h2 className="mb-3 text-lg font-normal text-pink">
                Top artists at {venue.name}
              </h2>
              <ul className="flex flex-col gap-2">
                {venue.topArtists.map((artist) => (
                  <li key={artist.slug}>
                    <Link
                      href={artist.href}
                      className="text-sm text-gray-700 dark:text-gray-300 hover:underline"
                    >
                      {artist.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {related.length > 0 ? (
            <section className="border-t border-gray-200 dark:border-gray-700 px-4 py-6">
              <h2 className="mb-3 text-lg font-normal text-pink">
                Popular venues in {place}
              </h2>
              <ul className="flex flex-col gap-2">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/events/${slug}/venues/${item.slug}`}
                      className="text-sm text-gray-700 dark:text-gray-300 hover:underline"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <nav
            aria-label={`${place} venue links`}
            className="border-t border-gray-200 dark:border-gray-700 px-4 py-6 flex flex-col gap-2"
          >
            <Link
              href={`/events/${slug}/venues`}
              className="text-sm text-gray-700 dark:text-gray-300 hover:underline"
            >
              All {place} venues
            </Link>
            <Link
              href={`/events/${slug}`}
              className="text-sm text-gray-700 dark:text-gray-300 hover:underline"
            >
              All events in {place}
            </Link>
          </nav>
        </article>
      </div>
    </Layout>
  );
}
