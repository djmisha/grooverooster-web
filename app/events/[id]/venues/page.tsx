import { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Layout from "@/components/layout";
import VenueCard from "@/components/VenueCard/VenueCard";
import BreadcrumbStructuredData from "@/components/SEO/BreadcrumbStructuredData";
import { getCanonicalUrl } from "@/utils/canonicalUrl";
import {
  buildVenueHubSeo,
  buildVenueUnavailableSeo,
  isIndexableVenue,
} from "@/utils/venues";
import { loadCityVenues } from "./loadCityVenues";

export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

interface VenuesHubPageProps {
  params: Promise<{ id: string }>;
}

const resolveHub = async (id: string) => {
  const loaded = await loadCityVenues(id);
  if (loaded.status === "missing") notFound();
  if (loaded.status === "redirect") permanentRedirect(loaded.href);
  if (loaded.status === "unavailable") return loaded;
  const indexable = loaded.venues.filter(isIndexableVenue);
  if (indexable.length === 0) permanentRedirect(`/events/${id}`);
  return { ...loaded, indexable };
};

export async function generateMetadata({
  params,
}: VenuesHubPageProps): Promise<Metadata> {
  const { id } = await params;
  if (id !== id.toLowerCase())
    permanentRedirect(`/events/${id.toLowerCase()}/venues`);
  const resolved = await resolveHub(id);
  const canonical = getCanonicalUrl(`/events/${id}/venues`);
  if (resolved.status === "unavailable") {
    return buildVenueUnavailableSeo(resolved.place, canonical);
  }
  const totalEvents = resolved.indexable.reduce(
    (sum, venue) => sum + venue.n365,
    0
  );
  return buildVenueHubSeo({
    place: resolved.place,
    venueCount: resolved.indexable.length,
    totalEvents,
    topVenueNames: resolved.indexable.slice(0, 3).map((venue) => venue.name),
    canonical,
  });
}

export default async function VenuesHubPage({ params }: VenuesHubPageProps) {
  const { id } = await params;
  if (id !== id.toLowerCase())
    permanentRedirect(`/events/${id.toLowerCase()}/venues`);
  const resolved = await resolveHub(id);
  const canonicalUrl = getCanonicalUrl(`/events/${id}/venues`);
  const place = resolved.place;

  return (
    <Layout home={false} canonicalUrl={canonicalUrl}>
      <BreadcrumbStructuredData
        items={[
          { name: "Home", url: "https://www.grooverooster.com" },
          {
            name: `Events in ${place}`,
            url: getCanonicalUrl(`/events/${resolved.slug}`),
          },
          { name: `Venues in ${place}`, url: canonicalUrl },
        ]}
      />
      <div className="max-w-[1440] m-auto px-2.5 md:p-5">
        <Link
          href={`/events/${resolved.slug}`}
          className="inline-block pt-4 text-sm text-gray-600 dark:text-gray-400 hover:underline"
        >
          ← All events in {place}
        </Link>
        <h1 className="mt-4 text-xl font-semibold text-gray-800 dark:text-gray-100 md:text-2xl">
          Music Venues in {place}
        </h1>
        {resolved.status === "unavailable" ? (
          <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-300">
            Venue listings are temporarily unavailable. Please try again soon.
          </p>
        ) : (
          <>
            <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-300">
              {resolved.indexable.length} live music venues in {place} with{" "}
              {resolved.indexable.reduce((sum, venue) => sum + venue.n365, 0)}{" "}
              upcoming shows.
            </p>
            <div className="grid grid-cols-1 gap-4 p-0 pb-10 pt-4 md:pt-8 md:grid-cols-2 md:gap-8 xl:grid-cols-3">
              {resolved.indexable.map((venue) => (
                <VenueCard
                  key={venue.slug}
                  locationSlug={resolved.slug}
                  venue={venue}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
