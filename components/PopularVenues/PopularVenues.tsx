import Link from "next/link";

export interface PopularVenueLink {
  name: string;
  slug: string;
  n90: number;
}

interface PopularVenuesProps {
  city: string;
  locationSlug: string;
  venues: PopularVenueLink[];
}

/**
 * Lightweight city-page links to indexable venues. Hidden below 3 venues.
 * Plain text links only, no images or cards.
 */
const PopularVenues = ({ city, locationSlug, venues }: PopularVenuesProps) => {
  if (venues.length < 3) return null;
  const shown = venues.slice(0, 6);

  return (
    <section aria-label={`Popular venues in ${city}`} className="px-3 pb-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
          Popular venues in {city}
        </h2>
        <Link
          href={`/events/${locationSlug}/venues`}
          className="text-sm hover:underline"
        >
          See all {city} venues →
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {shown.map((venue) => (
          <Link
            key={venue.slug}
            href={`/events/${locationSlug}/venues/${venue.slug}`}
            className="rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm hover:underline"
          >
            {venue.name} · {venue.n90} events
          </Link>
        ))}
      </div>
    </section>
  );
};

export default PopularVenues;
